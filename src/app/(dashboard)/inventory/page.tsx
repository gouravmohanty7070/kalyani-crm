'use client'

import { useState } from 'react'
import {
  Package,
  ArrowDownToLine,
  ArrowUpFromLine,
  ShoppingCart,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Layers,
} from 'lucide-react'
import { Topbar } from '@/components/layout/Topbar'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Input'
import { EmptyState } from '@/components/ui/EmptyState'
import { CardSkeleton } from '@/components/ui/Skeleton'
import { StockLevelCard } from '@/components/inventory/StockLevelCard'
import { MaterialTransactionForm } from '@/components/inventory/MaterialTransactionForm'
import { PurchaseRequestForm } from '@/components/inventory/PurchaseRequestForm'
import { useProjects } from '@/hooks/use-projects'
import {
  useProjectInventory,
  useTransactions,
  useMaterials,
  usePurchaseRequests,
  useUpdatePurchaseStatus,
} from '@/hooks/use-inventory'
import { useUser } from '@/hooks/use-user'
import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { formatDate, formatRelative } from '@/lib/utils'

type Tab = 'stock' | 'transactions' | 'purchases'

const TABS: { key: Tab; label: string }[] = [
  { key: 'stock', label: 'Stock Levels' },
  { key: 'transactions', label: 'Transactions' },
  { key: 'purchases', label: 'Purchase Requests' },
]

const URGENCY_COLORS: Record<string, string> = {
  low: 'bg-surface-container-higher text-muted',
  medium: 'bg-status-delayed/10 text-status-delayed',
  high: 'bg-error/10 text-error',
}

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-status-delayed/10 text-status-delayed',
  approved: 'bg-status-completed/10 text-status-completed',
  rejected: 'bg-error/10 text-error',
}

const TX_TYPE_COLORS: Record<string, string> = {
  received: 'bg-status-completed/10 text-status-completed',
  issued: 'bg-status-ongoing/10 text-primary',
  returned: 'bg-status-delayed/10 text-status-delayed',
  adjusted: 'bg-surface-container-higher text-muted',
}

export default function InventoryPage() {
  const { user, role, isLoading: userLoading } = useUser()
  const { data: projects, isLoading: projectsLoading } = useProjects()
  const { data: materials } = useMaterials()

  const [selectedProjectId, setSelectedProjectId] = useState('')
  const [tab, setTab] = useState<Tab>('stock')
  const [txFormOpen, setTxFormOpen] = useState(false)
  const [txType, setTxType] = useState<'received' | 'issued'>('received')
  const [prFormOpen, setPrFormOpen] = useState(false)

  const { data: inventory, isLoading: invLoading } = useProjectInventory(selectedProjectId)
  const { data: transactions, isLoading: txLoading } = useTransactions(selectedProjectId)
  const { data: purchases, isLoading: prLoading } = usePurchaseRequests(selectedProjectId)
  const updatePurchase = useUpdatePurchaseStatus(selectedProjectId)

  const supabase = createClient()
  const { data: blocks } = useQuery({
    queryKey: ['project-blocks-for-inv', selectedProjectId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('blocks')
        .select('id, name, milestones(id, name)')
        .eq('project_id', selectedProjectId)
        .order('sort_order')

      if (error) throw new Error(error.message)
      return (data ?? []) as { id: string; name: string; milestones: { id: string; name: string }[] }[]
    },
    enabled: !!selectedProjectId,
  })

  const canManageInventory = role === 'owner' || role === 'project_manager' || role === 'site_engineer' || role === 'supervisor'
  const canApprovePurchase = role === 'owner' || role === 'project_manager'

  const isLoading = userLoading || projectsLoading

  if (isLoading) {
    return (
      <>
        <Topbar title="Inventory" />
        <div className="px-4 py-6 lg:px-8">
          <CardSkeleton />
        </div>
      </>
    )
  }

  const projectOptions = (projects ?? []).map((p) => ({ value: p.id, label: p.name }))

  const criticalCount = (inventory ?? []).filter((item) => {
    const threshold = item.material.reorder_threshold
    return threshold && Number(item.available_qty) < threshold
  }).length

  return (
    <>
      <Topbar title="Inventory" />
      <div className="mx-auto max-w-4xl px-4 py-6 lg:px-8">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-[1.75rem] font-headline font-semibold text-on-surface">Materials Inventory</h1>
          <p className="mt-1 text-sm text-muted">Track stock levels, transactions, and purchase requests.</p>
        </div>

        {/* Project selector */}
        <div className="mb-6">
          <Select
            label="Project"
            options={[{ value: '', label: '— Select project —' }, ...projectOptions]}
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
          />
        </div>

        {!selectedProjectId ? (
          <EmptyState
            icon={<Package className="h-7 w-7" />}
            title="Select a project"
            description="Choose a project above to manage inventory."
          />
        ) : (
          <>
            {/* KPI Summary */}
            {inventory && inventory.length > 0 && tab === 'stock' && (
              <div className="mb-5 grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-surface-container p-4 inner-glow">
                  <p className="text-label text-text-muted">Tracked</p>
                  <p className="mt-1 text-2xl font-bold text-on-surface">{inventory.length}</p>
                  <p className="mt-0.5 text-xs text-text-muted">materials</p>
                </div>
                <div className="rounded-xl bg-surface-container p-4 inner-glow">
                  <p className="text-label text-text-muted">Critical</p>
                  <p className={`mt-1 text-2xl font-bold ${criticalCount > 0 ? 'text-status-delayed' : 'text-status-completed'}`}>
                    {criticalCount}
                  </p>
                  <p className="mt-0.5 text-xs text-text-muted">below threshold</p>
                </div>
                <div className="rounded-xl bg-surface-container p-4 inner-glow">
                  <p className="text-label text-text-muted">Transactions</p>
                  <p className="mt-1 text-2xl font-bold text-on-surface">{transactions?.length ?? 0}</p>
                  <p className="mt-0.5 text-xs text-text-muted">total logged</p>
                </div>
              </div>
            )}

            {/* Tab bar — underline style */}
            <div className="mb-5 border-b border-[rgba(56,58,55,0.5)]">
              <div className="flex gap-0">
                {TABS.map((t) => (
                  <button
                    key={t.key}
                    onClick={() => setTab(t.key)}
                    className={`relative px-4 py-2.5 text-sm font-medium transition-colors ${
                      tab === t.key
                        ? 'text-primary'
                        : 'text-text-muted hover:text-on-surface'
                    }`}
                  >
                    {t.label}
                    {tab === t.key && (
                      <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full architectural-gradient" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Stock Levels Tab */}
            {tab === 'stock' && (
              <div>
                {canManageInventory && (
                  <div className="mb-4 flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setTxType('received')
                        setTxFormOpen(true)
                      }}
                    >
                      <ArrowDownToLine className="h-4 w-4" /> Receive
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setTxType('issued')
                        setTxFormOpen(true)
                      }}
                    >
                      <ArrowUpFromLine className="h-4 w-4" /> Issue
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setPrFormOpen(true)}>
                      <ShoppingCart className="h-4 w-4" /> Purchase Request
                    </Button>
                  </div>
                )}

                {invLoading ? (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <CardSkeleton />
                    <CardSkeleton />
                    <CardSkeleton />
                  </div>
                ) : !inventory || inventory.length === 0 ? (
                  <div className="rounded-xl bg-surface-container p-6 text-center inner-glow">
                    <p className="text-sm text-text-muted">
                      No inventory tracked yet. Use &quot;Receive&quot; to add stock.
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {inventory.map((item) => (
                      <StockLevelCard key={item.id} item={item} />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Transactions Tab */}
            {tab === 'transactions' && (
              <div>
                {txLoading ? (
                  <CardSkeleton />
                ) : !transactions || transactions.length === 0 ? (
                  <div className="rounded-xl bg-surface-container p-6 text-center inner-glow">
                    <p className="text-sm text-text-muted">No transactions recorded yet.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl bg-surface-container inner-glow">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-[rgba(56,58,55,0.5)]">
                          <th className="px-4 py-3 text-label font-medium text-text-muted">Date</th>
                          <th className="px-4 py-3 text-label font-medium text-text-muted">Material</th>
                          <th className="px-4 py-3 text-label font-medium text-text-muted">Type</th>
                          <th className="px-4 py-3 text-label font-medium text-text-muted">Qty</th>
                          <th className="px-4 py-3 text-label font-medium text-text-muted">Notes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {transactions.map((tx) => (
                          <tr key={tx.id} className="border-b border-[rgba(56,58,55,0.3)]">
                            <td className="px-4 py-3 text-text-muted">
                              {formatDate(tx.created_at, 'dd MMM')}
                            </td>
                            <td className="px-4 py-3 font-medium text-on-surface">
                              {tx.material_name}
                            </td>
                            <td className="px-4 py-3">
                              <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${TX_TYPE_COLORS[tx.type] ?? ''}`}>
                                {tx.type}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-medium text-on-surface">
                              {Number(tx.quantity)}
                            </td>
                            <td className="px-4 py-3 text-text-muted">{tx.notes ?? '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Purchase Requests Tab */}
            {tab === 'purchases' && (
              <div>
                {prLoading ? (
                  <CardSkeleton />
                ) : !purchases || purchases.length === 0 ? (
                  <div className="rounded-xl bg-surface-container p-6 text-center inner-glow">
                    <p className="text-sm text-text-muted">No purchase requests yet.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {purchases.map((pr) => (
                      <div
                        key={pr.id}
                        className="flex items-center gap-3 rounded-xl bg-surface-container p-4 inner-glow"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-on-surface">
                            {pr.material?.name ?? 'Unknown'}{' '}
                            <span className="text-text-muted">
                              — {Number(pr.quantity)} {pr.material?.unit}
                            </span>
                          </p>
                          {pr.notes && (
                            <p className="mt-0.5 text-xs text-text-muted">{pr.notes}</p>
                          )}
                          <p className="mt-0.5 text-xs text-text-muted">
                            {formatRelative(pr.created_at)}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${URGENCY_COLORS[pr.urgency]}`}
                        >
                          {pr.urgency}
                        </span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${STATUS_COLORS[pr.status]}`}
                        >
                          {pr.status}
                        </span>
                        {canApprovePurchase && pr.status === 'pending' && (
                          <div className="flex shrink-0 gap-1">
                            <button
                              onClick={() =>
                                updatePurchase.mutate({
                                  id: pr.id,
                                  status: 'approved',
                                  approved_by: user!.id,
                                })
                              }
                              disabled={updatePurchase.isPending}
                              className="rounded-lg p-1.5 text-status-completed transition-colors hover:bg-status-completed/10"
                              title="Approve"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() =>
                                updatePurchase.mutate({
                                  id: pr.id,
                                  status: 'rejected',
                                  approved_by: user!.id,
                                })
                              }
                              disabled={updatePurchase.isPending}
                              className="rounded-lg p-1.5 text-status-delayed transition-colors hover:bg-error/10"
                              title="Reject"
                            >
                              <XCircle className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* Modals */}
        {selectedProjectId && user && (
          <>
            <MaterialTransactionForm
              isOpen={txFormOpen}
              onClose={() => setTxFormOpen(false)}
              projectId={selectedProjectId}
              userId={user.id}
              materials={materials ?? []}
              blocks={blocks ?? []}
              defaultType={txType}
            />
            <PurchaseRequestForm
              isOpen={prFormOpen}
              onClose={() => setPrFormOpen(false)}
              projectId={selectedProjectId}
              userId={user.id}
              materials={materials ?? []}
            />
          </>
        )}
      </div>
    </>
  )
}
