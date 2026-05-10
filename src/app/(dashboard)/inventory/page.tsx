'use client'

import { useState, useMemo } from 'react'
import {
  Package,
  ArrowDownToLine,
  ArrowUpFromLine,
  ShoppingCart,
  CheckCircle2,
  XCircle,
} from 'lucide-react'
import { Topbar } from '@/components/layout/Topbar'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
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

const URGENCY_COLORS: Record<string, string> = {
  low: 'bg-stone-100 text-stone-600',
  medium: 'bg-yellow-100 text-yellow-700',
  high: 'bg-red-100 text-red-700',
}

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-700',
  approved: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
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
      const { data, error } = await (supabase as any)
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
        <div className="px-4 py-6 lg:px-6">
          <CardSkeleton />
        </div>
      </>
    )
  }

  const projectOptions = (projects ?? []).map((p) => ({ value: p.id, label: p.name }))

  return (
    <>
      <Topbar title="Inventory" />
      <div className="mx-auto max-w-4xl px-4 py-6 lg:px-6">
        {/* Project selector */}
        <div className="mb-5">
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
            {/* Tab bar */}
            <div className="mb-4 flex gap-1 rounded-lg bg-stone-100 p-1">
              {(
                [
                  { key: 'stock', label: 'Stock Levels' },
                  { key: 'transactions', label: 'Transactions' },
                  { key: 'purchases', label: 'Purchase Requests' },
                ] as const
              ).map((t) => (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    tab === t.key
                      ? 'bg-white text-stone-900 shadow-sm'
                      : 'text-stone-500 hover:text-stone-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Stock Levels Tab */}
            {tab === 'stock' && (
              <div>
                {canManageInventory && (
                  <div className="mb-4 flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setTxType('received')
                        setTxFormOpen(true)
                      }}
                    >
                      <ArrowDownToLine className="h-4 w-4" /> Receive Material
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setTxType('issued')
                        setTxFormOpen(true)
                      }}
                    >
                      <ArrowUpFromLine className="h-4 w-4" /> Issue Material
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setPrFormOpen(true)}>
                      <ShoppingCart className="h-4 w-4" /> Purchase Request
                    </Button>
                  </div>
                )}

                {invLoading ? (
                  <div className="space-y-2">
                    <CardSkeleton />
                    <CardSkeleton />
                  </div>
                ) : !inventory || inventory.length === 0 ? (
                  <Card padding="md">
                    <p className="text-sm text-stone-500">
                      No inventory tracked yet. Use &quot;Receive Material&quot; to add stock.
                    </p>
                  </Card>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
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
                  <Card padding="md">
                    <p className="text-sm text-stone-500">No transactions recorded yet.</p>
                  </Card>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-stone-200 bg-white">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-stone-100 bg-stone-50 text-xs text-stone-500">
                          <th className="px-3 py-2 font-medium">Date</th>
                          <th className="px-3 py-2 font-medium">Material</th>
                          <th className="px-3 py-2 font-medium">Type</th>
                          <th className="px-3 py-2 font-medium">Qty</th>
                          <th className="px-3 py-2 font-medium">Notes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {transactions.map((tx: any) => (
                          <tr key={tx.id} className="border-b border-stone-50">
                            <td className="px-3 py-2 text-stone-500">
                              {formatDate(tx.created_at, 'dd MMM')}
                            </td>
                            <td className="px-3 py-2 font-medium text-stone-900">
                              {tx.material_name}
                            </td>
                            <td className="px-3 py-2">
                              <span className="capitalize text-stone-600">{tx.type}</span>
                            </td>
                            <td className="px-3 py-2 font-medium text-stone-900">
                              {Number(tx.quantity)}
                            </td>
                            <td className="px-3 py-2 text-stone-400">{tx.notes ?? '—'}</td>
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
                  <Card padding="md">
                    <p className="text-sm text-stone-500">No purchase requests yet.</p>
                  </Card>
                ) : (
                  <div className="space-y-2">
                    {purchases.map((pr) => (
                      <div
                        key={pr.id}
                        className="flex items-center gap-3 rounded-lg border border-stone-100 bg-white p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-stone-900">
                            {pr.material?.name ?? 'Unknown'}{' '}
                            <span className="text-stone-400">
                              — {Number(pr.quantity)} {pr.material?.unit}
                            </span>
                          </p>
                          {pr.notes && (
                            <p className="mt-0.5 text-xs text-stone-400">{pr.notes}</p>
                          )}
                          <p className="mt-0.5 text-xs text-stone-400">
                            {formatRelative(pr.created_at)}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${URGENCY_COLORS[pr.urgency]}`}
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
                              className="rounded p-1 text-green-500 hover:bg-green-50"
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
                              className="rounded p-1 text-red-500 hover:bg-red-50"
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
