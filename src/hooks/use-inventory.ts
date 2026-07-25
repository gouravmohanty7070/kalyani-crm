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

export type TransactionType = 'received' | 'issued' | 'returned' | 'adjusted'

/**
 * A material transaction with every related label resolved, so the UI can state
 * which material moved, and which block/milestone it moved to.
 */
export interface MaterialTransaction {
  id: string
  project_inventory_id: string
  type: TransactionType
  quantity: number
  block_id: string | null
  milestone_id: string | null
  notes: string | null
  logged_by: string
  created_at: string
  material_id: string | null
  material_name: string
  material_unit: string
  block_name: string | null
  milestone_name: string | null
  logged_by_name: string | null
}

/** Received vs issued totals for a single material within one project. */
export interface MaterialFlow {
  material_id: string
  material_name: string
  unit: string
  received: number
  issued: number
  returned: number
  net: number
}

interface TransactionQueryRow {
  id: string
  project_inventory_id: string
  type: TransactionType
  quantity: number | string
  block_id: string | null
  milestone_id: string | null
  notes: string | null
  logged_by: string
  created_at: string
  project_inventory: {
    material_id: string
    materials: { name: string; unit: string } | null
  } | null
  blocks: { name: string } | null
  milestones: { name: string } | null
  profiles: { full_name: string } | null
}

const TRANSACTION_SELECT =
  '*, project_inventory(material_id, materials(name, unit)), blocks(name), milestones(name), profiles:logged_by(full_name)'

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
      const { data, error } = await supabase
        .from('project_inventory')
        .select('*, material:materials(*)')
        .eq('project_id', projectId)

      if (error) throw new Error(error.message)
      return (data ?? []) as InventoryRow[]
    },
    enabled: !!projectId,
  })
}

/** Resolve the project_inventory row ids that belong to a project. */
async function fetchInventoryIds(
  supabase: ReturnType<typeof createClient>,
  projectId: string,
): Promise<string[]> {
  const { data, error } = await supabase
    .from('project_inventory')
    .select('id')
    .eq('project_id', projectId)

  if (error) throw new Error(error.message)
  return (data ?? []).map((row) => row.id)
}

export function useTransactions(projectId: string) {
  const supabase = createClient()

  return useQuery({
    queryKey: [TRANSACTIONS_KEY, projectId],
    queryFn: async (): Promise<MaterialTransaction[]> => {
      const ids = await fetchInventoryIds(supabase, projectId)
      if (ids.length === 0) return []

      const { data, error } = await supabase
        .from('material_transactions')
        .select(TRANSACTION_SELECT)
        .in('project_inventory_id', ids)
        .order('created_at', { ascending: false })
        .limit(300)

      if (error) throw new Error(error.message)

      return ((data ?? []) as unknown as TransactionQueryRow[]).map((row) => ({
        id: row.id,
        project_inventory_id: row.project_inventory_id,
        type: row.type,
        quantity: Number(row.quantity),
        block_id: row.block_id,
        milestone_id: row.milestone_id,
        notes: row.notes,
        logged_by: row.logged_by,
        created_at: row.created_at,
        material_id: row.project_inventory?.material_id ?? null,
        material_name: row.project_inventory?.materials?.name ?? 'Unknown material',
        material_unit: row.project_inventory?.materials?.unit ?? '',
        block_name: row.blocks?.name ?? null,
        milestone_name: row.milestones?.name ?? null,
        // Non-privileged roles cannot read other profiles under RLS, so this can be null.
        logged_by_name: row.profiles?.full_name ?? null,
      }))
    },
    enabled: !!projectId,
  })
}

/**
 * Received vs issued totals per material across the whole project history.
 * Kept separate from `useTransactions` so the running totals stay accurate even
 * though the transaction feed itself is capped.
 */
export function useMaterialFlow(projectId: string) {
  const supabase = createClient()

  return useQuery({
    queryKey: [TRANSACTIONS_KEY, projectId, 'flow'],
    queryFn: async (): Promise<MaterialFlow[]> => {
      const { data: inventory, error: invErr } = await supabase
        .from('project_inventory')
        .select('id, material_id, materials(name, unit)')
        .eq('project_id', projectId)

      if (invErr) throw new Error(invErr.message)
      if (!inventory || inventory.length === 0) return []

      const ids = inventory.map((row) => row.id)

      const { data, error } = await supabase
        .from('material_transactions')
        .select('project_inventory_id, type, quantity')
        .in('project_inventory_id', ids)

      if (error) throw new Error(error.message)

      const flows = new Map<string, MaterialFlow>()
      for (const row of inventory) {
        const material = row.materials as { name: string; unit: string } | null
        flows.set(row.id, {
          material_id: row.material_id,
          material_name: material?.name ?? 'Unknown material',
          unit: material?.unit ?? '',
          received: 0,
          issued: 0,
          returned: 0,
          net: 0,
        })
      }

      for (const tx of data ?? []) {
        const flow = flows.get(tx.project_inventory_id)
        if (!flow) continue
        const qty = Number(tx.quantity)
        if (tx.type === 'received') flow.received += qty
        else if (tx.type === 'issued') flow.issued += qty
        else if (tx.type === 'returned') flow.returned += qty
      }

      return [...flows.values()]
        .map((flow) => ({ ...flow, net: flow.received + flow.returned - flow.issued }))
        .filter((flow) => flow.received > 0 || flow.issued > 0 || flow.returned > 0)
        .sort((a, b) => b.issued - a.issued || a.material_name.localeCompare(b.material_name))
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
      type: TransactionType
      quantity: number
      block_id?: string | null
      milestone_id?: string | null
      notes?: string
      logged_by: string
    }) => {
      let { data: invRow } = await supabase
        .from('project_inventory')
        .select('id, available_qty, used_qty')
        .eq('project_id', projectId)
        .eq('material_id', input.material_id)
        .maybeSingle()

      if (!invRow) {
        const { data: newInv, error: createErr } = await supabase
          .from('project_inventory')
          .insert({ project_id: projectId, material_id: input.material_id })
          .select('id, available_qty, used_qty')
          .single()

        if (createErr) throw new Error(createErr.message)
        invRow = newInv
      }

      const { error: txErr } = await supabase.from('material_transactions').insert({
        project_inventory_id: invRow.id,
        type: input.type,
        quantity: input.quantity,
        block_id: input.block_id ?? null,
        milestone_id: input.milestone_id ?? null,
        notes: input.notes ?? null,
        logged_by: input.logged_by,
      })

      if (txErr) throw new Error(txErr.message)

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

      const { error: updateErr } = await supabase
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
      const { data, error } = await supabase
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
      const { error } = await supabase.from('purchase_requests').insert({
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
      const { error } = await supabase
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
