import { Router } from 'express';
import { pool } from '../db/pool.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { studentTargetSql } from '../services/progress.js';

const router = Router();
router.use(authenticate, requireRole('admin'));

router.get('/tracking/assignments/:assignmentId', async (req, res, next) => {
  try {
    const assignmentId = Number(req.params.assignmentId);
    if (!Number.isInteger(assignmentId) || assignmentId < 1) return res.status(400).json({ error: 'Invalid assignment ID.' });
    const assignmentResult = await pool.query(
      `SELECT a.*,
        (SELECT COUNT(*) FROM users u WHERE u.role = 'student' AND ${studentTargetSql})::int AS total_students,
        (SELECT COUNT(*) FROM submissions s JOIN users u ON u.id = s.student_id
         WHERE s.assignment_id = a.id AND s.status = 'confirmed' AND ${studentTargetSql})::int AS confirmed_students
       FROM assignments a WHERE a.id = $1`,
      [assignmentId]
    );
    if (!assignmentResult.rows[0]) return res.status(404).json({ error: 'Assignment not found.' });
    const assignment = assignmentResult.rows[0];
    const groups = await pool.query(
      `SELECT g.id, g.name,
        (SELECT u.full_name FROM group_members gm JOIN users u ON u.id = gm.user_id
         WHERE gm.group_id = g.id AND gm.member_role = 'leader' ORDER BY gm.joined_at LIMIT 1) AS leader,
        COUNT(DISTINCT gm.user_id)::int AS total_members,
        COUNT(DISTINCT gm.user_id) FILTER (WHERE s.status = 'confirmed')::int AS confirmed_members,
        COALESCE(json_agg(json_build_object(
          'student_id', u.student_id, 'full_name', u.full_name, 'email', u.email,
          'status', CASE WHEN s.status = 'confirmed' THEN 'confirmed'
            WHEN a.due_date < NOW() THEN 'overdue' ELSE 'pending' END,
          'confirmed_at', s.confirmed_at, 'notes', COALESCE(s.notes, '')
        ) ORDER BY u.full_name) FILTER (WHERE u.id IS NOT NULL), '[]'::json) AS members
       FROM assignments a
       JOIN groups g ON (a.target_type = 'all' OR EXISTS (
         SELECT 1 FROM assignment_groups ag WHERE ag.assignment_id = a.id AND ag.group_id = g.id
       ))
       LEFT JOIN group_members gm ON gm.group_id = g.id
       LEFT JOIN users u ON u.id = gm.user_id AND u.role = 'student'
       LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = u.id
       WHERE a.id = $1 GROUP BY g.id ORDER BY g.name`,
      [assignmentId]
    );
    const students = await pool.query(
      `SELECT u.id, u.student_id, u.full_name, u.email,
        COALESCE(s.status, 'pending') AS raw_status, s.confirmed_at, COALESCE(s.notes, '') AS notes,
        CASE WHEN s.status = 'confirmed' THEN 'confirmed'
             WHEN a.due_date < NOW() THEN 'overdue' ELSE 'pending' END AS status,
        COALESCE((SELECT json_agg(json_build_object('id', g.id, 'name', g.name) ORDER BY g.name)
          FROM group_members gm JOIN groups g ON g.id = gm.group_id
          WHERE gm.user_id = u.id AND (a.target_type = 'all' OR EXISTS (
            SELECT 1 FROM assignment_groups ag WHERE ag.assignment_id = a.id AND ag.group_id = g.id
          ))), '[]'::json) AS groups
       FROM assignments a JOIN users u ON u.role = 'student' AND ${studentTargetSql}
       LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = u.id
       WHERE a.id = $1 ORDER BY u.full_name`,
      [assignmentId]
    );
    const status = ['confirmed', 'pending', 'overdue'].includes(req.query.status) ? req.query.status : '';
    const search = String(req.query.search || '').trim().toLowerCase();
    const filter = (row) => (!status || row.status === status)
      && (!search || `${row.student_id} ${row.full_name} ${row.email} ${row.groups.map((g) => g.name).join(' ')}`.toLowerCase().includes(search));
    const studentWise = students.rows.filter(filter);
    const groupWise = groups.rows.map((group) => {
      const members = group.members.filter(filter);
      return { ...group, members, total_members: group.total_members, confirmed_members: group.confirmed_members };
    }).filter((group) => !status && !search || group.members.length > 0);
    res.json({
      assignment,
      counts: {
        total: Number(assignment.total_students),
        confirmed: Number(assignment.confirmed_students),
        pending: students.rows.filter((row) => row.status === 'pending').length,
        overdue: students.rows.filter((row) => row.status === 'overdue').length
      },
      group_wise: groupWise,
      student_wise: studentWise
    });
  } catch (error) { next(error); }
});

router.get('/analytics/overview', async (req, res, next) => {
  try {
    const totals = await pool.query(
      `WITH targets AS (
        SELECT a.id AS assignment_id, u.id AS student_id, a.due_date
        FROM assignments a JOIN users u ON u.role = 'student' AND ${studentTargetSql}
      ), summary AS (
        SELECT COUNT(*)::int AS expected,
          COUNT(*) FILTER (WHERE s.status = 'confirmed')::int AS confirmed,
          COUNT(*) FILTER (WHERE s.status IS DISTINCT FROM 'confirmed' AND t.due_date < NOW())::int AS overdue
        FROM targets t LEFT JOIN submissions s ON s.assignment_id = t.assignment_id AND s.student_id = t.student_id
      )
       SELECT (SELECT COUNT(*)::int FROM users WHERE role = 'student') AS total_students,
        (SELECT COUNT(*)::int FROM groups) AS total_groups,
        (SELECT COUNT(*)::int FROM assignments) AS total_assignments,
        summary.expected AS total_expected_submissions,
        summary.confirmed AS total_confirmed_submissions,
        summary.overdue AS overdue_submissions,
        CASE WHEN summary.expected = 0 THEN 0
          ELSE ROUND(summary.confirmed::numeric * 100 / summary.expected)::int END AS overall_completion_rate
       FROM summary`
    );
    const assignments = await pool.query(
      `SELECT a.id, a.title, COUNT(t.student_id)::int AS expected,
        COUNT(t.student_id) FILTER (WHERE s.status = 'confirmed')::int AS confirmed
       FROM assignments a LEFT JOIN LATERAL (
         SELECT u.id AS student_id FROM users u WHERE u.role = 'student' AND ${studentTargetSql}
       ) t ON TRUE
       LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = t.student_id
       GROUP BY a.id ORDER BY a.due_date`
    );
    const groups = await pool.query(
      `SELECT g.id, g.name, COUNT(t.assignment_id)::int AS expected,
        COUNT(t.assignment_id) FILTER (WHERE t.status = 'confirmed')::int AS confirmed
       FROM groups g
       LEFT JOIN LATERAL (
         SELECT a.id AS assignment_id, s.status FROM assignments a
         JOIN group_members members ON members.group_id = g.id
         LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = members.user_id
         WHERE (a.target_type = 'all' OR EXISTS (
           SELECT 1 FROM assignment_groups ag WHERE ag.assignment_id = a.id AND ag.group_id = g.id
         ))
       ) t ON TRUE
       GROUP BY g.id ORDER BY g.name`
    );
    const recent = await pool.query(
      `SELECT u.full_name AS student, a.title AS assignment, g.name AS group_name, s.confirmed_at
       FROM submissions s JOIN users u ON u.id = s.student_id JOIN assignments a ON a.id = s.assignment_id
       LEFT JOIN groups g ON g.id = s.group_id WHERE s.status = 'confirmed'
       ORDER BY s.confirmed_at DESC LIMIT 8`
    );
    const status = totals.rows[0];
    const confirmed = Number(status.total_confirmed_submissions);
    const overdue = Number(status.overdue_submissions);
    res.json({
      ...status,
      assignment_completion: assignments.rows,
      group_performance: groups.rows.map((group) => ({
        ...group, completion_percentage: Number(group.expected) ? Math.round((Number(group.confirmed) / Number(group.expected)) * 100) : 0
      })),
      status_breakdown: {
        confirmed,
        overdue,
        pending: Number(status.total_expected_submissions) - confirmed - overdue
      },
      recent_confirmations: recent.rows
    });
  } catch (error) { next(error); }
});

export default router;
