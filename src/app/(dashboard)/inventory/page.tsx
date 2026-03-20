import { Package } from 'lucide-react'
import { Topbar } from '@/components/layout/Topbar'
import { EmptyState } from '@/components/ui/EmptyState'

export default function InventoryPage() {
  return (
    <>
      <Topbar title="Inventory" />
      <div className="flex h-[calc(100vh-4rem)] items-center justify-center px-4">
        <EmptyState
          icon={<Package className="h-7 w-7" />}
          title="Inventory management"
          description="Track materials, stock levels, and purchase requests across all your projects."
        />
      </div>
    </>
  )
}
