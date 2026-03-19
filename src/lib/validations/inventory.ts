import { z } from 'zod'

export const materialTransactionSchema = z.object({
  project_inventory_id: z.string().uuid(),
  type: z.enum(['received', 'issued', 'returned', 'adjusted']),
  quantity: z.coerce.number().positive('Quantity must be greater than 0'),
  block_id: z.string().uuid().optional(),
  milestone_id: z.string().uuid().optional(),
  notes: z.string().max(500).optional().or(z.literal('')),
})

export const purchaseRequestSchema = z.object({
  project_id: z.string().uuid(),
  material_id: z.string().uuid(),
  quantity: z.coerce.number().positive('Quantity must be greater than 0'),
  urgency: z.enum(['low', 'medium', 'high']).default('medium'),
  notes: z.string().max(500).optional().or(z.literal('')),
})

export type MaterialTransactionInput = z.infer<typeof materialTransactionSchema>
export type PurchaseRequestInput = z.infer<typeof purchaseRequestSchema>
