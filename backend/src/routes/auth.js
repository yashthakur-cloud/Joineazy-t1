import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { pool } from '../db/pool.js';
import { env } from '../config/env.js';
import { authenticate } from '../middleware/auth.js';
import { loginSchema, registerSchema } from '../validators/schemas.js';

const router = Router();
const authLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false });
const safeUser = ({ id, full_name, email, student_id, role }) => ({ id, full_name, email, student_id, role });
function issueToken(user) {
  return jwt.sign({ id: user.id, role: user.role, email: user.email }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });
}

router.post('/register', authLimit, async (req, res, next) => {
  try {
    const input = registerSchema.parse(req.body);
    const role = input.role || 'student';
    if (role === 'admin' && (!env.ADMIN_INVITE_CODE || input.admin_invite_code !== env.ADMIN_INVITE_CODE)) {
      return res.status(403).json({ error: 'A valid administrator invite code is required.' });
    }
    if (role === 'student' && !input.student_id) return res.status(400).json({ error: 'Student ID is required.' });
    const hash = await bcrypt.hash(input.password, 10);
    const { rows } = await pool.query(
      `INSERT INTO users (full_name, email, student_id, password_hash, role)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, full_name, email, student_id, role`,
      [input.full_name, input.email.toLowerCase(), role === 'student' ? input.student_id : null, hash, role]
    );
    const user = safeUser(rows[0]);
    res.status(201).json({ token: issueToken(user), user });
  } catch (error) { next(error); }
});

router.post('/login', authLimit, async (req, res, next) => {
  try {
    const input = loginSchema.parse(req.body);
    const { rows } = await pool.query(
      'SELECT id, full_name, email, student_id, password_hash, role FROM users WHERE lower(email) = lower($1)',
      [input.email]
    );
    if (!rows[0] || (input.role && rows[0].role !== input.role) || !(await bcrypt.compare(input.password, rows[0].password_hash))) {
      return res.status(401).json({ error: 'Email or password is incorrect.' });
    }
    const user = safeUser(rows[0]);
    res.json({ token: issueToken(user), user });
  } catch (error) { next(error); }
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, full_name, email, student_id, role FROM users WHERE id = $1`,
      [req.user.id]
    );
    if (!rows[0]) return res.status(401).json({ error: 'User account no longer exists.' });
    const memberships = await pool.query(
      `SELECT g.id, g.name, gm.member_role FROM group_members gm JOIN groups g ON g.id = gm.group_id
       WHERE gm.user_id = $1 ORDER BY g.name`,
      [req.user.id]
    );
    res.json({ user: safeUser(rows[0]), groups: memberships.rows });
  } catch (error) { next(error); }
});

export default router;
