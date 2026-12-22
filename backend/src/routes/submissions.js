import { Router } from 'express';
import { pool } from '../db/pool.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { confirmationSchema } from '../validators/schemas.js';
import { badgeList, studentTargetSql } from '../services/progress.js';

const router = Router();
router.use(authenticate);

router.post('/:assignmentId/confirm', requireRole('student'), async (req, res, next) => {
  const client = await pool.connect();
  try {
    const assignmentId = Number(req.params.assignmentId);
    if (!Number.isInteger(assignmentId) || assignmentId < 1) return res.status(400).json({ error: 'Invalid assignment ID.' });
    const input = confirmationSchema.parse(req.body);
    const allowed = await client.query(
      `SELECT a.id, a.target_type FROM assignments a
       WHERE a.id = $1 AND (a.target_type = 'all' OR EXISTS (
         SELECT 1 FROM assignment_groups ag JOIN group_members gm ON gm.group_id = ag.group_id
         WHERE ag.assignment_id = a.id AND gm.user_id = $2
       ))`,
      [assignmentId, req.user.id]
    );
    if (!allowed.rowCount) return res.status(404).json({ error: 'Assignment not found or not assigned to you.' });

    let groupId = input.group_id;
    if (groupId) {
      const membership = await client.query(
        `SELECT 1 FROM group_members gm WHERE gm.group_id = $1 AND gm.user_id = $2
         AND ($3 = 'all' OR EXISTS (
           SELECT 1 FROM assignment_groups ag WHERE ag.group_id = gm.group_id AND ag.assignment_id = $4
         ))`,
        [groupId, req.user.id, allowed.rows[0].target_type, assignmentId]
      );
      if (!membership.rowCount) return res.status(400).json({ error: 'Selected group is not eligible for this assignment.' });
    } else {
      const membership = await client.query(
        `SELECT gm.group_id FROM group_members gm
         WHERE gm.user_id = $1 AND ($2 = 'all' OR EXISTS (
           SELECT 1 FROM assignment_groups ag WHERE ag.group_id = gm.group_id AND ag.assignment_id = $3
         )) ORDER BY gm.joined_at LIMIT 1`,
        [req.user.id, allowed.rows[0].target_type, assignmentId]
      );
      groupId = membership.rows[0]?.group_id ?? null;
    }

    const { rows } = await client.query(
      `INSERT INTO submissions (assignment_id, student_id, group_id, status, confirmed_at, notes)
       VALUES ($1, $2, $3, 'confirmed', NOW(), $4)
       ON CONFLICT (assignment_id, student_id) DO UPDATE SET
         group_id = EXCLUDED.group_id, status = 'confirmed',
         confirmed_at = COALESCE(submissions.confirmed_at, NOW()),
         notes = EXCLUDED.notes, updated_at = NOW()
       RETURNING id, assignment_id, student_id, group_id, status, confirmed_at, notes, updated_at`,
      [assignmentId, req.user.id, groupId, input.notes]
    );
    res.json({ submission: rows[0] });
  } catch (error) { next(error); }
  finally { client.release(); }
});

router.get('/my', requireRole('student'), async (req, res, next) => {
  try {
    const assignments = await pool.query(
      `SELECT a.id AS assignment_id, a.title, a.description, a.due_date, a.onedrive_link, a.target_type,
        s.status, s.confirmed_at, s.notes, s.group_id, g.name AS group_name,
        (s.status IS DISTINCT FROM 'confirmed' AND a.due_date < NOW()) AS overdue
       FROM assignments a JOIN users u ON u.id = $1 AND u.role = 'student'
       LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = u.id
       LEFT JOIN groups g ON g.id = s.group_id
       WHERE ${studentTargetSql} ORDER BY a.due_date`,
      [req.user.id]
    );
    const history = assignments.rows.map((row) => ({ ...row, status: row.status || 'pending' }));
    const confirmedCount = history.filter((row) => row.status === 'confirmed').length;
    const overdueCount = history.filter((row) => row.overdue && row.status !== 'confirmed').length;
    const pendingCount = history.length - confirmedCount;
    const onTimeCount = history.filter((row) => row.status === 'confirmed' && row.confirmed_at && new Date(row.confirmed_at) <= new Date(row.due_date)).length;
    const groupResult = await pool.query(
      `SELECT g.id, g.name,
        COUNT(members.user_id) FILTER (WHERE a.id IS NOT NULL)::int AS total_count,
        COUNT(members.user_id) FILTER (WHERE a.id IS NOT NULL AND s.status = 'confirmed')::int AS confirmed_count
       FROM groups g JOIN group_members mine ON mine.group_id = g.id AND mine.user_id = $1
       LEFT JOIN assignments a ON a.target_type = 'all' OR EXISTS (
         SELECT 1 FROM assignment_groups ag WHERE ag.assignment_id = a.id AND ag.group_id = g.id
       )
       LEFT JOIN group_members members ON members.group_id = g.id
       LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = members.user_id
       GROUP BY g.id ORDER BY g.name`,
      [req.user.id]
    );
    const groups = groupResult.rows;
    const upcoming = history.filter((row) => row.status !== 'confirmed' && new Date(row.due_date) >= new Date()).slice(0, 8);
    res.json({
      summary: {
        total_assigned: history.length, confirmed_count: confirmedCount, pending_count: pendingCount,
        overdue_count: overdueCount, completion_percentage: history.length ? Math.round((confirmedCount / history.length) * 100) : 0
      },
      groups,
      badges: badgeList({ confirmedCount, onTimeCount, groups, pendingCount }),
      upcoming_deadlines: upcoming,
      history
    });
  } catch (error) { next(error); }
});

export default router;
