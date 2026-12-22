import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/auth.js';
import { pool } from '../db/pool.js';

const router = Router();
router.use(authenticate, requireRole('student'));

router.get('/search', async (req, res, next) => {
  try {
    const query = String(req.query.q || '').trim();
    if (!query) return res.status(400).json({ error: 'Search query is required.' });
    const { rows } = await pool.query(
      `SELECT id, full_name, email, student_id FROM users
       WHERE role = 'student' AND id <> $1 AND (email ILIKE $2 OR student_id ILIKE $2)
       ORDER BY full_name LIMIT 10`,
      [req.user.id, `%${query}%`]
    );
    res.json({ students: rows });
  } catch (error) { next(error); }
});

export default router;
