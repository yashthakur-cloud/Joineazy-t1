import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import pg from 'pg';
import { createInterface } from 'node:readline';
import { registerSchema } from '../validators/schemas.js';

dotenv.config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL must be set in the selected environment file.');

const database = new URL(databaseUrl);
if (!['postgres:', 'postgresql:'].includes(database.protocol)) {
  throw new Error('DATABASE_URL must use the postgres or postgresql protocol.');
}

if (!process.stdin.isTTY || !process.stdout.isTTY) {
  throw new Error('Run this command in an interactive terminal so the password can be entered privately.');
}

function ask(prompt) {
  const readline = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => readline.question(prompt, (answer) => {
    readline.close();
    resolve(answer);
  }));
}

function askHidden(prompt) {
  const stdin = process.stdin;
  stdin.setEncoding('utf8');
  stdin.setRawMode(true);
  stdin.resume();
  process.stdout.write(prompt);

  return new Promise((resolve, reject) => {
    let answer = '';
    const cleanup = () => {
      stdin.removeListener('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
      process.stdout.write('\n');
    };
    const onData = (key) => {
      if (key === '\u0003') {
        cleanup();
        reject(new Error('Cancelled.'));
      } else if (key === '\r' || key === '\n') {
        cleanup();
        resolve(answer);
      } else if (key === '\u007f' || key === '\b') {
        answer = answer.slice(0, -1);
      } else {
        answer += key;
      }
    };
    stdin.on('data', onData);
  });
}

const fullName = await ask('Professor full name: ');
const email = await ask('Professor email: ');
const password = await askHidden('Choose password (8-128 characters; input hidden): ');
const passwordConfirmation = await askHidden('Confirm password: ');

if (password !== passwordConfirmation) throw new Error('Passwords do not match.');
const input = registerSchema.parse({ full_name: fullName, email, password });

const hostConfirmation = await ask(`Target database host is "${database.hostname}". Type "create admin on ${database.hostname}" to continue: `);
if (hostConfirmation !== `create admin on ${database.hostname}`) {
  throw new Error('Database target was not confirmed. No account was created.');
}

const { Pool } = pg;
const pool = new Pool({
  connectionString: databaseUrl,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false
});

try {
  const passwordHash = await bcrypt.hash(input.password, 10);
  const result = await pool.query(
    `INSERT INTO users (full_name, email, password_hash, role)
     VALUES ($1, lower($2), $3, 'admin')
     ON CONFLICT (email) DO NOTHING
     RETURNING id`,
    [input.full_name, input.email, passwordHash]
  );
  if (!result.rowCount) throw new Error('An account with that email already exists. No existing account was changed.');
  console.log(`Professor account created for ${input.email}. No demo records were added.`);
} finally {
  await pool.end();
}
