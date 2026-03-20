import { z } from 'zod'

export const attendanceRecordSchema = z.object({
  worker_type: z.string().min(1, 'Worker type is required'),
  count: z.coerce.number().int().min(0),
  notes: z.string().max(200).optional().or(z.literal('')),
})

export const workEntrySchema = z.object({
  block_id: z.string().uuid().optional(),
  milestone_id: z.string().uuid().optional(),
  description: z.string().min(1, 'Description is required').max(1000),
  photo_paths: z.array(z.string()).default([]),
})

export const dailyLogSchema = z.object({
  project_id: z.string().uuid(),
  log_date: z.string().min(1, 'Date is required'),
  weather: z.string().max(100).optional().or(z.literal('')),
  summary: z.string().max(2000).optional().or(z.literal('')),
  attendance: z.array(attendanceRecordSchema).default([]),
  work_entries: z.array(workEntrySchema).default([]),
})

export const authSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
})

export const signupSchema = authSchema.extend({
  full_name: z.string().min(2, 'Full name must be at least 2 characters').max(100),
})

export type DailyLogInput = z.infer<typeof dailyLogSchema>
export type AuthInput = z.infer<typeof authSchema>
export type SignupInput = z.infer<typeof signupSchema>
