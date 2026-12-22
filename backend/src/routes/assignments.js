import { Router } from 'express';
import { pool } from '../db/pool.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { assignmentSchema } from '../validators/schemas.js';
import { studentTargetSql } from '../services/progress.js';

const router = Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT a.*,
        (SELECT COUNT(*) FROM users u WHERE u.role = 'student' AND ${studentTargetSql})::int AS expected_count,
        (SELECT COUNT(*) FROM submissions s JOIN users u ON u.id = s.student_id
         WHERE s.assignment_id = a.id AND s.status = 'confirmed' AND ${studentTargetSql})::int AS confirmed_count,
        COALESCE((SELECT json_agg(json_build_object('id', g.id, 'name', g.name) ORDER BY g.name)
          FROM assignment_groups ag JOIN groups g ON g.id = ag.group_id
          WHERE ag.assignment_id = a.id), '[]'::json) AS target_groups,
        CASE WHEN $1 = 'student' THEN (SELECT s.status FROM submissions s
          WHERE s.assignment_id = a.id AND s.student_id = $2) ELSE NULL END AS status,
        CASE WHEN $1 = 'student' THEN (SELECT s.confirmed_at FROM submissions s
          WHERE s.assignment_id = a.id AND s.student_id = $2) ELSE NULL END AS confirmed_at,
        CASE WHEN $1 = 'student' THEN (SELECT s.notes FROM submissions s
          WHERE s.assignment_id = a.id AND s.student_id = $2) ELSE NULL END AS notes,
        CASE WHEN $1 = 'student' THEN COALESCE((SELECT json_agg(json_build_object(
          'id', g.id, 'name', g.name,
          'confirmed_members', (SELECT COUNT(*) FROM group_members gm2 JOIN submissions s2
             ON s2.student_id = gm2.user_id AND s2.assignment_id = a.id AND s2.status = 'confirmed'
             WHERE gm2.group_id = g.id),
          'total_members', (SELECT COUNT(*) FROM group_members gm3 WHERE gm3.group_id = g.id)
        ) ORDER BY g.name) FROM group_members mine JOIN groups g ON g.id = mine.group_id
          WHERE mine.user_id = $2 AND (a.target_type = 'all' OR EXISTS (
            SELECT 1 FROM assignment_groups ag WHERE ag.assignment_id = a.id AND ag.group_id = g.id
          ))), '[]'::json) ELSE '[]'::json END AS group_progress,
        a.due_date < NOW() AS overdue
       FROM assignments a
       WHERE $1 = 'admin' OR (a.target_type = 'all' OR EXISTS (
         SELECT 1 FROM assignment_groups ag JOIN group_members gm ON gm.group_id = ag.group_id
         WHERE ag.assignment_id = a.id AND gm.user_id = $2
       ))
       ORDER BY a.due_date ASC`,
      [req.user.role, req.user.id]
    );
    res.json({ assignments: rows });
  } catch (error) { next(error); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid assignment ID.' });
    const { rows } = await pool.query(
      `SELECT a.*,
        COALESCE((SELECT json_agg(json_build_object('id', g.id, 'name', g.name) ORDER BY g.name)
          FROM assignment_groups ag JOIN groups g ON g.id = ag.group_id WHERE ag.assignment_id = a.id), '[]'::json) AS target_groups,
        CASE WHEN $2 = 'student' THEN (SELECT s.status FROM submissions s
          WHERE s.assignment_id = a.id AND s.student_id = $3) ELSE NULL END AS status,
        CASE WHEN $2 = 'student' THEN (SELECT s.confirmed_at FROM submissions s
          WHERE s.assignment_id = a.id AND s.student_id = $3) ELSE NULL END AS confirmed_at,
        CASE WHEN $2 = 'student' THEN (SELECT s.notes FROM submissions s
          WHERE s.assignment_id = a.id AND s.student_id = $3) ELSE NULL END AS notes
       FROM assignments a WHERE a.id = $1 AND ($2 = 'admin' OR a.target_type = 'all' OR EXISTS (
         SELECT 1 FROM assignment_groups ag JOIN group_members gm ON gm.group_id = ag.group_id
         WHERE ag.assignment_id = a.id AND gm.user_id = $3
       ))`,
      [id, req.user.role, req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Assignment not found or not available to this account.' });
    const groups = await pool.query(
      `SELECT g.id, g.name, COALESCE(json_agg(json_build_object(
        'id', u.id, 'full_name', u.full_name, 'student_id', u.student_id,
        'status', COALESCE(s.status, 'pending'), 'confirmed_at', s.confirmed_at
      ) ORDER BY u.full_name) FILTER (WHERE u.id IS NOT NULL), '[]'::json) AS members
       FROM groups g JOIN group_members gm ON gm.group_id = g.id JOIN users u ON u.id = gm.user_id
       LEFT JOIN submissions s ON s.assignment_id = $1 AND s.student_id = u.id
       WHERE ($2 = 'admin' OR gm.user_id = $3)
         AND ($2 = 'admin' OR $4 = 'all' OR EXISTS (
           SELECT 1 FROM assignment_groups ag WHERE ag.assignment_id = $1 AND ag.group_id = g.id
         ))
       GROUP BY g.id ORDER BY g.name`,
      [id, req.user.role, req.user.id, rows[0].target_type]
    );
    res.json({ assignment: rows[0], groups: groups.rows });
  } catch (error) { next(error); }
});

router.post('/', requireRole('admin'), async (req, res, next) => {
  const client = await pool.connect();
  try {
    const input = assignmentSchema.parse(req.body);
    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO assignments (title, description, due_date, onedrive_link, target_type, created_by)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [input.title, input.description, input.due_date, input.onedrive_link, input.target_type, req.user.id]
    );
    for (const groupId of input.target_type === 'all' ? [] : [...new Set(input.group_ids)]) {
      await client.query('INSERT INTO assignment_groups (assignment_id, group_id) VALUES ($1, $2)', [rows[0].id, groupId]);
    }
    await client.query('COMMIT');
    res.status(201).json({ assignment: rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    next(error);
  } finally { client.release(); }
});

router.put('/:id', requireRole('admin'), async (req, res, next) => {
  const client = await pool.connect();
  try {
    const id = Number(req.params.id);
    const input = assignmentSchema.parse(req.body);
    await client.query('BEGIN');
    const { rows } = await client.query(
      `UPDATE assignments SET title = $1, description = $2, due_date = $3, onedrive_link = $4,
       target_type = $5, updated_at = NOW() WHERE id = $6 RETURNING *`,
      [input.title, input.description, input.due_date, input.onedrive_link, input.target_type, id]
    );
    if (!rows[0]) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Assignment not found.' });
    }
    await client.query('DELETE FROM assignment_groups WHERE assignment_id = $1', [id]);
    for (const groupId of input.target_type === 'all' ? [] : [...new Set(input.group_ids)]) {
      await client.query('INSERT INTO assignment_groups (assignment_id, group_id) VALUES ($1, $2)', [id, groupId]);
    }
    await client.query('COMMIT');
    res.json({ assignment: rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    next(error);
  } finally { client.release(); }
});

router.delete('/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const { rowCount } = await pool.query('DELETE FROM assignments WHERE id = $1', [Number(req.params.id)]);
    if (!rowCount) return res.status(404).json({ error: 'Assignment not found.' });
    res.json({ message: 'Assignment deleted.' });
  } catch (error) { next(error); }
});

export default router;
