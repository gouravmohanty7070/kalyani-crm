import { BarChart3 } from 'lucide-react'
import { Topbar } from '@/components/layout/Topbar'
import { EmptyState } from '@/components/ui/EmptyState'

export default function ReportsPage() {
  return (
    <>
      <Topbar title="Reports" />
      <div className="px-4 py-6 lg:px-8">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-[1.75rem] font-headline font-semibold text-on-surface">Analytics</h1>
          <p className="mt-1 text-sm text-muted">Auto-generated progress reports and KPI dashboards.</p>
        </div>

        <div className="flex items-center justify-center py-16">
          <EmptyState
            icon={<BarChart3 className="h-7 w-7" />}
            title="Reports & Analytics"
            description="Auto-generated project progress reports, KPI dashboards, and export tools."
          />
        </div>
      </div>
    </>
  )
}
