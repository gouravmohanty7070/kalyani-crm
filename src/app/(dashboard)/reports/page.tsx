import { BarChart3 } from 'lucide-react'
import { Topbar } from '@/components/layout/Topbar'
import { EmptyState } from '@/components/ui/EmptyState'

export default function ReportsPage() {
  return (
    <>
      <Topbar title="Reports" />
      <div className="flex h-[calc(100vh-4rem)] items-center justify-center px-4">
        <EmptyState
          icon={<BarChart3 className="h-7 w-7" />}
          title="Reports & Analytics"
          description="Auto-generated project progress reports, KPI dashboards, and export tools."
        />
      </div>
    </>
  )
}
