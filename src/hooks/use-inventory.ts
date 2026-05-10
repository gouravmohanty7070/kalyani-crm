'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'

export const INVENTORY_KEY = 'inventory'
export const TRANSACTIONS_KEY = 'transactions'
export const PURCHASES_KEY = 'purchases'
export const MATERIALS_KEY = 'materials'

export interface MaterialRow {
  id: string
  name: string
  category: 'running' | 'reusable'
  unit: string
  reorder_threshold: number | null
}

export interface InventoryRow {
  id: string
  project_id: string
  material_id: string
  available_qty: number
  used_qty: number
  material: MaterialRow
}

export interface TransactionRow {
  id: string
  project_inventory_id: string
  type: 'received' | 'issued' | 'returned' | 'adjusted'
  quantity: number
  block_id: string | null
  milestone_id: string | null
  notes: string | null
  logged_by: string
  created_at: string
}

export interface PurchaseRow {
  id: string
  project_id: string
  material_id: string
  quantity: number
  urgency: 'low' | 'medium' | 'high'
  status: 'pending' | 'approved' | 'rejected'
  requested_by: string
  approved_by: string | null
  notes: string | null
  created_at: string
  material: MaterialRow
}

export function useMaterials() {
  const supabase = createClient()

  return useQuery({
    queryKey: [MATERIALS_KEY],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('materials')
        .select('*')
        .order('name')

      if (error) throw new Error(error.message)
      return (data ?? []) as MaterialRow[]
    },
  })
}

export function useProjectInventory(projectId: string) {
  const supabase = createClient()

  return useQuery({
    queryKey: [INVENTORY_KEY, projectId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('project_inventory')
        .select('*, material:materials(*)')
        .eq('project_id', projectId)

      if (error) throw new Error(error.message)
      return (data ?? []) as InventoryRow[]
    },
    enabled: !!projectId,
  })
}

export function useTransactions(projectId: string) {
  const supabase = createClient()

  return useQuery({
    queryKey: [TRANSACTIONS_KEY, projectId],
    queryFn: async () => {
      // Fetch all inventory rows for this project, then their transactions
      const { data: inventoryIds, error: invErr } = await (supabase as any)
        .from('project_inventory')
        .select('id, material:materials(name)')
        .eq('project_id', projectId)

      if (invErr) throw new Error(invErr.message)
      if (!inventoryIds || inventoryIds.length === 0) return []

      const ids = (inventoryIds as any[]).map((i: any) => i.id)
      const materialNames = Object.fromEntries(
        (inventoryIds as any[]).map((i: any) => [i.id, i.material?.name ?? 'Unknown']),
      )

      const { data, error } = await (supabase as any)
        .from('material_transactions')
        .select('*')
        .in('project_inventory_id', ids)
        .order('created_at', { ascending: false })
        .limit(100)

      if (error) throw new Error(error.message)

      return ((data ?? []) as TransactionRow[]).map((t) => ({
        ...t,
        material_name: materialNames[t.project_inventory_id] ?? 'Unknown',
      }))
    },
    enabled: !!projectId,
  })
}

export function useLogTransaction(projectId: string) {
  const queryClient = useQueryClient()
  const supabase = createClient()

  return useMutation({
    mutationFn: async (input: {
      material_id: string
      type: 'received' | 'issued' | 'returned' | 'adjusted'
      quantity: number
      block_id?: string | null
      milestone_id?: string | null
      notes?: string
      logged_by: string
    }) => {
      const client = supabase as any

      // Find or create the project_inventory row
      let { data: invRow } = await client
        .from('project_inventory')
        .select('id, available_qty, used_qty')
        .eq('project_id', projectId)
        .eq('material_id', input.material_id)
        .maybeSingle()

      if (!invRow) {
        const { data: newInv, error: createErr } = await client
          .from('project_inventory')
          .insert({ project_id: projectId, material_id: input.material_id })
          .select('id, available_qty, used_qty')
          .single()

        if (createErr) throw new Error(createErr.message)
        invRow = newInv
      }

      // Insert the transaction
      const { error: txErr } = await client.from('material_transactions').insert({
        project_inventory_id: invRow.id,
        type: input.type,
        quantity: input.quantity,
        block_id: input.block_id ?? null,
        milestone_id: input.milestone_id ?? null,
        notes: input.notes ?? null,
        logged_by: input.logged_by,
      })

      if (txErr) throw new Error(txErr.message)

      // Update inventory quantities based on transaction type
      let available = Number(invRow.available_qty)
      let used = Number(invRow.used_qty)

      switch (input.type) {
        case 'received':
        case 'returned':
          available += input.quantity
          break
        case 'issued':
          available -= input.quantity
          used += input.quantity
          break
        case 'adjusted':
          available = input.quantity
          break
      }

      const { error: updateErr } = await client
        .from('project_inventory')
        .update({ available_qty: available, used_qty: used })
        .eq('id', invRow.id)

      if (updateErr) throw new Error(updateErr.message)
    },
    onSuccess: () => {
      toast.success('Transaction logged')
      queryClient.invalidateQueries({ queryKey: [INVENTORY_KEY, projectId] })
      queryClient.invalidateQueries({ queryKey: [TRANSACTIONS_KEY, projectId] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to log transaction')
    },
  })
}

export function usePurchaseRequests(projectId: string) {
  const supabase = createClient()

  return useQuery({
    queryKey: [PURCHASES_KEY, projectId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('purchase_requests')
        .select('*, material:materials(*)')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false })

      if (error) throw new Error(error.message)
      return (data ?? []) as PurchaseRow[]
    },
    enabled: !!projectId,
  })
}

export function useCreatePurchaseRequest(projectId: string) {
  const queryClient = useQueryClient()
  const supabase = createClient()

  return useMutation({
    mutationFn: async (input: {
      material_id: string
      quantity: number
      urgency: 'low' | 'medium' | 'high'
      notes?: string
      requested_by: string
    }) => {
      const { error } = await (supabase as any).from('purchase_requests').insert({
        project_id: projectId,
        material_id: input.material_id,
        quantity: input.quantity,
        urgency: input.urgency,
        notes: input.notes ?? null,
        requested_by: input.requested_by,
      })

      if (error) throw new Error(error.message)
    },
    onSuccess: () => {
      toast.success('Purchase request created')
      queryClient.invalidateQueries({ queryKey: [PURCHASES_KEY, projectId] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to create purchase request')
    },
  })
}

export function useUpdatePurchaseStatus(projectId: string) {
  const queryClient = useQueryClient()
  const supabase = createClient()

  return useMutation({
    mutationFn: async (input: {
      id: string
      status: 'approved' | 'rejected'
      approved_by: string
    }) => {
      const { error } = await (supabase as any)
        .from('purchase_requests')
        .update({ status: input.status, approved_by: input.approved_by })
        .eq('id', input.id)

      if (error) throw new Error(error.message)
    },
    onSuccess: (_data, variables) => {
      const label = variables.status === 'approved' ? 'Request approved' : 'Request rejected'
      toast.success(label)
      queryClient.invalidateQueries({ queryKey: [PURCHASES_KEY, projectId] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to update request')
    },
  })
}
