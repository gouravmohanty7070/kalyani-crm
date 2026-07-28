import { Topbar } from '@/components/layout/Topbar'
import { AnalyticsClient } from '@/components/analytics/AnalyticsClient'

export default function ReportsPage() {
  return (
    <>
      <Topbar title="Reports" />
      <div className="px-4 py-6 lg:px-8">
        <div className="mb-6">
          <h1 className="font-headline text-[1.75rem] font-semibold text-on-surface">Analytics</h1>
          <p className="mt-1 text-sm text-muted">
            Live figures from site reporting: materials, progress, manpower and log discipline.
          </p>
        </div>

        <AnalyticsClient />
      </div>
    </>
  )
}
