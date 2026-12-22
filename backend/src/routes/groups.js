import { Router } from 'express';
import { pool } from '../db/pool.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { groupSchema } from '../validators/schemas.js';

const router = Router();
router.use(authenticate);

router.post('/', requireRole('student'), async (req, res, next) => {
  const client = await pool.connect();
  try {
    const input = groupSchema.parse(req.body);
    await client.query('BEGIN');
    const { rows } = await client.query(
      'INSERT INTO groups (name, description, created_by) VALUES ($1, $2, $3) RETURNING id, name, description, created_by, created_at',
      [input.name, input.description, req.user.id]
    );
    await client.query(
      `INSERT INTO group_members (group_id, user_id, member_role) VALUES ($1, $2, 'leader')`,
      [rows[0].id, req.user.id]
    );
    await client.query('COMMIT');
    res.status(201).json({ group: { ...rows[0], members: [{ id: req.user.id, member_role: 'leader' }] } });
  } catch (error) {
    await client.query('ROLLBACK');
    next(error);
  } finally { client.release(); }
});

router.get('/my', requireRole('student'), async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT g.id, g.name, g.description, g.created_by, gm.member_role AS my_role,
        COALESCE((SELECT json_agg(json_build_object(
          'id', u.id, 'full_name', u.full_name, 'email', u.email, 'student_id', u.student_id,
          'member_role', roster.member_role
        ) ORDER BY roster.member_role DESC, u.full_name)
          FROM group_members roster JOIN users u ON u.id = roster.user_id
          WHERE roster.group_id = g.id), '[]'::json) AS members,
        (SELECT COUNT(*)::int FROM assignments a
          WHERE a.target_type = 'all' OR EXISTS (
            SELECT 1 FROM assignment_groups ag WHERE ag.assignment_id = a.id AND ag.group_id = g.id
          )) * (SELECT COUNT(*)::int FROM group_members members WHERE members.group_id = g.id) AS assigned_group_work,
        (SELECT COUNT(*)::int FROM assignments a
          JOIN group_members members ON members.group_id = g.id
          JOIN submissions s ON s.assignment_id = a.id AND s.student_id = members.user_id AND s.status = 'confirmed'
          WHERE a.target_type = 'all' OR EXISTS (
            SELECT 1 FROM assignment_groups ag WHERE ag.assignment_id = a.id AND ag.group_id = g.id
          )) AS confirmed_group_work
       FROM groups g JOIN group_members gm ON gm.group_id = g.id
       WHERE gm.user_id = $1 ORDER BY g.name`,
      [req.user.id]
    );
    res.json({ groups: rows });
  } catch (error) { next(error); }
});

router.get('/', requireRole('admin'), async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT g.id, g.name, g.description, g.created_at,
        (SELECT COUNT(*)::int FROM group_members gm WHERE gm.group_id = g.id) AS member_count,
        (SELECT u.full_name FROM group_members gm JOIN users u ON u.id = gm.user_id
          WHERE gm.group_id = g.id AND gm.member_role = 'leader' ORDER BY gm.joined_at LIMIT 1) AS leader_name,
        (SELECT COUNT(*)::int FROM assignments a
          JOIN group_members gm ON gm.group_id = g.id
          JOIN submissions s ON s.assignment_id = a.id AND s.student_id = gm.user_id AND s.status = 'confirmed'
          WHERE a.target_type = 'all' OR EXISTS (
            SELECT 1 FROM assignment_groups ag WHERE ag.assignment_id = a.id AND ag.group_id = g.id
          )) AS confirmed_work,
        (SELECT COUNT(*)::int FROM assignments a
          WHERE a.target_type = 'all' OR EXISTS (
            SELECT 1 FROM assignment_groups ag WHERE ag.assignment_id = a.id AND ag.group_id = g.id
          )) * (SELECT COUNT(*)::int FROM group_members gm WHERE gm.group_id = g.id) AS assigned_work
       FROM groups g ORDER BY g.name`
    );
    res.json({ groups: rows.map((g) => ({ ...g, completion_percentage: Number(g.assigned_work) ? Math.round((g.confirmed_work / Number(g.assigned_work)) * 100) : 0 })) });
  } catch (error) { next(error); }
});

router.get('/:groupId', async (req, res, next) => {
  try {
    const groupId = Number(req.params.groupId);
    if (!Number.isInteger(groupId) || groupId < 1) return res.status(400).json({ error: 'Invalid group ID.' });
    if (req.user.role !== 'admin') {
      const membership = await pool.query('SELECT 1 FROM group_members WHERE group_id = $1 AND user_id = $2', [groupId, req.user.id]);
      if (!membership.rowCount) return res.status(403).json({ error: 'Group membership required.' });
    }
    const { rows } = await pool.query(
      `SELECT g.id, g.name, g.description, g.created_by, g.created_at,
        COALESCE(json_agg(json_build_object('id', u.id, 'full_name', u.full_name, 'email', u.email,
          'student_id', u.student_id, 'member_role', gm.member_role)
          ORDER BY gm.member_role DESC, u.full_name) FILTER (WHERE u.id IS NOT NULL), '[]'::json) AS members
       FROM groups g LEFT JOIN group_members gm ON gm.group_id = g.id
       LEFT JOIN users u ON u.id = gm.user_id WHERE g.id = $1 GROUP BY g.id`,
      [groupId]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Group not found.' });
    res.json({ group: rows[0] });
  } catch (error) { next(error); }
});

router.post('/:groupId/members', async (req, res, next) => {
  try {
    const groupId = Number(req.params.groupId);
    const identifier = String(req.body.identifier || '').trim();
    if (!identifier) return res.status(400).json({ error: 'Student email or ID is required.' });
    if (req.user.role !== 'admin') {
      const membership = await pool.query('SELECT 1 FROM group_members WHERE group_id = $1 AND user_id = $2', [groupId, req.user.id]);
      if (!membership.rowCount) return res.status(403).json({ error: 'Only group members can invite students.' });
    }
    const found = await pool.query(
      `SELECT id, full_name, email, student_id, role FROM users
       WHERE lower(email) = lower($1) OR upper(student_id) = upper($1)`,
      [identifier]
    );
    if (!found.rows[0]) return res.status(404).json({ error: 'No student found with that email or student ID.' });
    if (found.rows[0].role !== 'student') return res.status(400).json({ error: 'Only student accounts can join a group.' });
    const added = await pool.query(
      `INSERT INTO group_members (group_id, user_id, member_role) VALUES ($1, $2, 'member')
       RETURNING id, group_id, user_id, member_role, joined_at`,
      [groupId, found.rows[0].id]
    );
    res.status(201).json({ member: { ...added.rows[0], ...found.rows[0] } });
  } catch (error) { next(error); }
});

router.delete('/:groupId/members/:userId', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const groupId = Number(req.params.groupId);
    const userId = Number(req.params.userId);
    await client.query('BEGIN');
    const actor = await client.query('SELECT member_role FROM group_members WHERE group_id = $1 AND user_id = $2 FOR UPDATE', [groupId, req.user.id]);
    if (req.user.role !== 'admin' && actor.rows[0]?.member_role !== 'leader') {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Only a group leader or administrator can remove members.' });
    }
    const target = await client.query('SELECT member_role FROM group_members WHERE group_id = $1 AND user_id = $2 FOR UPDATE', [groupId, userId]);
    if (!target.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Group member not found.' });
    }
    if (target.rows[0].member_role === 'leader') {
      const leaders = await client.query("SELECT COUNT(*) FROM group_members WHERE group_id = $1 AND member_role = 'leader'", [groupId]);
      if (Number(leaders.rows[0].count) <= 1) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'The group must retain at least one leader.' });
      }
    }
    await client.query('DELETE FROM group_members WHERE group_id = $1 AND user_id = $2', [groupId, userId]);
    await client.query('COMMIT');
    res.json({ message: 'Member removed.' });
  } catch (error) {
    await client.query('ROLLBACK');
    next(error);
  } finally { client.release(); }
});

export default router;
