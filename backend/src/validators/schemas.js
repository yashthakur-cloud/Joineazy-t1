import { z } from 'zod';

const httpsUrl = z.string().url().refine((value) => new URL(value).protocol === 'https:', 'Must be a valid HTTPS URL.');
export const registerSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(255),
  student_id: z.string().trim().min(1).max(50).optional(),
  password: z.string().min(8).max(128),
  role: z.enum(['student', 'admin']).optional(),
  admin_invite_code: z.string().optional()
});
export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
  role: z.enum(['student', 'admin']).optional()
});
export const groupSchema = z.object({ name: z.string().trim().min(1).max(120), description: z.string().max(5000).optional().default('') });
export const assignmentSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string(),
  due_date: z.string().datetime({ offset: true }),
  onedrive_link: httpsUrl,
  target_type: z.enum(['all', 'specific_groups']),
  group_ids: z.array(z.coerce.number().int().positive()).default([])
}).refine((value) => value.target_type !== 'specific_groups' || value.group_ids.length > 0, {
  message: 'Select at least one group for a specific-groups assignment.',
  path: ['group_ids']
});
export const confirmationSchema = z.object({
  confirmed_step_one: z.literal(true),
  confirmed_step_two: z.literal(true),
  group_id: z.coerce.number().int().positive().optional(),
  notes: z.string().max(2000).optional().default('')
});
