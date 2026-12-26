import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const schema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  DATABASE_URL: z.string().min(1),
  DB_SSL: z.enum(['true', 'false']).default('false'),
  JWT_SECRET: z.string().min(24, 'JWT_SECRET must be at least 24 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  AUTO_INIT_DB: z.enum(['true', 'false']).default('false'),
  ADMIN_INVITE_CODE: z.string().optional(),
  ALLOW_DEMO_SEED: z.enum(['true', 'false']).default('false')
});

const result = schema.safeParse(process.env);
if (!result.success) {
  console.error('Invalid environment configuration:', result.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = result.data;
export const clientOrigins = env.CLIENT_URL.split(',').map((origin) => origin.trim()).filter(Boolean);
