import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { pool } from './pool.js';

const databaseHost = new URL(env.DATABASE_URL).hostname;
const localDatabase = ['localhost', '127.0.0.1', '::1', 'db'].includes(databaseHost);
if (process.env.NODE_ENV === 'production' || (!localDatabase && env.ALLOW_DEMO_SEED !== 'true')) {
  console.error(`Refusing to seed demo accounts and data on database host "${databaseHost}".`);
  console.error('For a development database only, set ALLOW_DEMO_SEED=true. Never enable this in production.');
  await pool.end();
  process.exit(1);
}

const students = [
  ['Alice Morgan', 'alice@joineazy.edu', 'STU-1001'],
  ['Ben Carter', 'ben@joineazy.edu', 'STU-1002'],
  ['Chloe Davis', 'chloe@joineazy.edu', 'STU-1003'],
  ['Daniel Evans', 'daniel@joineazy.edu', 'STU-1004'],
  ['Emma Foster', 'emma@joineazy.edu', 'STU-1005'],
  ['Finn Green', 'finn@joineazy.edu', 'STU-1006'],
  ['Grace Hall', 'grace@joineazy.edu', 'STU-1007'],
  ['Henry Irwin', 'henry@joineazy.edu', 'STU-1008']
];

const assignments = [
  ['Research Brief', 'Submit a concise research brief with a source list.', 10, 'all', 'https://onedrive.live.com/?id=research-brief'],
  ['Data Analysis', 'Analyze the supplied dataset and summarize your findings.', -2, 'all', 'https://onedrive.live.com/?id=data-analysis'],
  ['Prototype Review', 'Upload a group prototype and a short review.', 14, 'specific_groups', 'https://onedrive.live.com/?id=prototype-review'],
  ['Systems Design', 'Document the architecture and key design decisions.', 21, 'specific_groups', 'https://onedrive.live.com/?id=systems-design']
];

const client = await pool.connect();
try {
  await client.query('BEGIN');
  const adminHash = await bcrypt.hash('Admin@123', 10);
  const adminResult = await client.query(
    `INSERT INTO users (full_name, email, password_hash, role)
     VALUES ('Professor Sharma', 'prof.sharma@joineazy.edu', $1, 'admin')
     ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name, password_hash = EXCLUDED.password_hash
     RETURNING id`,
    [adminHash]
  );
  const adminId = adminResult.rows[0].id;

  const studentHash = await bcrypt.hash('Student@123', 10);
  const ids = [];
  for (const [name, email, studentId] of students) {
    const result = await client.query(
      `INSERT INTO users (full_name, email, student_id, password_hash, role)
       VALUES ($1, $2, $3, $4, 'student')
       ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name,
         student_id = EXCLUDED.student_id, password_hash = EXCLUDED.password_hash
       RETURNING id`,
      [name, email, studentId, studentHash]
    );
    ids.push(result.rows[0].id);
  }

  const groupDefs = [
    ['Team Alpha', 'A research and analysis team.', [0, 1, 2]],
    ['Team Nova', 'A product design group.', [3, 4, 5]],
    ['Byte Builders', 'A software systems team.', [6, 7]]
  ];
  const groupIds = [];
  for (let i = 0; i < groupDefs.length; i += 1) {
    const [name, description, memberIndexes] = groupDefs[i];
    let group = await client.query('SELECT id FROM groups WHERE name = $1 AND created_by = $2', [name, adminId]);
    if (!group.rowCount) {
      group = await client.query(
        'INSERT INTO groups (name, description, created_by) VALUES ($1, $2, $3) RETURNING id',
        [name, description, adminId]
      );
    }
    const groupId = group.rows[0].id;
    groupIds.push(groupId);
    for (let j = 0; j < memberIndexes.length; j += 1) {
      await client.query(
        `INSERT INTO group_members (group_id, user_id, member_role)
         VALUES ($1, $2, $3) ON CONFLICT (group_id, user_id) DO NOTHING`,
        [groupId, ids[memberIndexes[j]], j === 0 ? 'leader' : 'member']
      );
    }
  }

  const assignmentIds = [];
  for (const [title, description, offset, targetType, link] of assignments) {
    const result = await client.query(
      `INSERT INTO assignments (title, description, due_date, onedrive_link, target_type, created_by)
       VALUES ($1, $2, NOW() + ($3 * INTERVAL '1 day'), $4, $5, $6)
       ON CONFLICT (created_by, title) DO UPDATE SET description = EXCLUDED.description,
         due_date = EXCLUDED.due_date, onedrive_link = EXCLUDED.onedrive_link,
         target_type = EXCLUDED.target_type, updated_at = NOW()
       RETURNING id`,
      [title, description, offset, link, targetType, adminId]
    );
    assignmentIds.push(result.rows[0].id);
  }

  for (const groupIndex of [0, 1]) {
    await client.query(
      'INSERT INTO assignment_groups (assignment_id, group_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [assignmentIds[2], groupIds[groupIndex]]
    );
  }
  for (const groupIndex of [1, 2]) {
    await client.query(
      'INSERT INTO assignment_groups (assignment_id, group_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [assignmentIds[3], groupIds[groupIndex]]
    );
  }

  const confirmationSets = [
    [assignmentIds[0], [0, 1, 3, 4, 6]],
    [assignmentIds[1], [1, 3]],
    [assignmentIds[2], [0, 1, 4]],
    [assignmentIds[3], [6]]
  ];
  for (const [assignmentId, confirmedIndexes] of confirmationSets) {
    for (let i = 0; i < ids.length; i += 1) {
      const targeted = assignmentId === assignmentIds[0] || assignmentId === assignmentIds[1]
        || (assignmentId === assignmentIds[2] && [0, 1, 2, 3, 4, 5].includes(i))
        || (assignmentId === assignmentIds[3] && [3, 4, 5, 6, 7].includes(i));
      if (!targeted) continue;
      const membership = await client.query(
        'SELECT group_id FROM group_members WHERE user_id = $1 ORDER BY group_id LIMIT 1',
        [ids[i]]
      );
      await client.query(
        `INSERT INTO submissions (assignment_id, student_id, group_id, status, confirmed_at, notes)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (assignment_id, student_id) DO NOTHING`,
        [assignmentId, ids[i], membership.rows[0]?.group_id ?? null, confirmedIndexes.includes(i) ? 'confirmed' : 'pending',
          confirmedIndexes.includes(i) ? new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) : null,
          confirmedIndexes.includes(i) ? 'Uploaded to OneDrive.' : '']
      );
    }
  }

  await client.query('COMMIT');
  console.log('Seed complete. Professor: prof.sharma@joineazy.edu / Admin@123; students: Student@123.');
} catch (error) {
  await client.query('ROLLBACK');
  console.error('Seed failed:', error);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
