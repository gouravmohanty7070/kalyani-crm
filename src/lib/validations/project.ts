import { z } from 'zod'

export const createProjectSchema = z.object({
  name: z.string().min(2, 'Project name must be at least 2 characters').max(100),
  location: z.string().max(200).optional().or(z.literal('')),
  client_name: z.string().max(100).optional().or(z.literal('')),
  start_date: z.string().optional().or(z.literal('')),
  expected_end_date: z.string().optional().or(z.literal('')),
  budget: z.preprocess(
    (val) => (val === '' || val === undefined ? undefined : val),
    z.coerce.number().positive().optional(),
  ),
  status: z.enum(['planning', 'active', 'on_hold', 'completed']).default('planning'),
})

export const updateProjectSchema = createProjectSchema.partial()

export const createBlockSchema = z.object({
  name: z.string().min(1, 'Block name is required').max(50),
  sort_order: z.number().int().min(0).default(0),
})

export const createMilestoneSchema = z.object({
  name: z.string().min(1, 'Milestone name is required').max(100),
  sort_order: z.number().int().min(0).default(0),
  planned_start: z.string().optional().or(z.literal('')),
  planned_end: z.string().optional().or(z.literal('')),
})

export const createTaskSchema = z.object({
  title: z.string().min(1, 'Task title is required').max(200),
  description: z.string().max(500).optional().or(z.literal('')),
  sort_order: z.number().int().min(0).default(0),
  assigned_to: z.string().uuid().optional(),
})

export const updateTaskStatusSchema = z.object({
  status: z.enum(['pending', 'ongoing', 'completed']),
})

export type CreateProjectInput = z.infer<typeof createProjectSchema>
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>
export type CreateBlockInput = z.infer<typeof createBlockSchema>
export type CreateMilestoneInput = z.infer<typeof createMilestoneSchema>
export type CreateTaskInput = z.infer<typeof createTaskSchema>
export type UpdateTaskStatusInput = z.infer<typeof updateTaskStatusSchema>
