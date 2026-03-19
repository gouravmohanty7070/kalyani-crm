import { ClipboardList } from 'lucide-react'
import { Topbar } from '@/components/layout/Topbar'
import { EmptyState } from '@/components/ui/EmptyState'

export default function DailyLogPage() {
  return (
    <>
      <Topbar title="Daily Log" />
      <div className="flex h-[calc(100vh-4rem)] items-center justify-center px-4">
        <EmptyState
          icon={<ClipboardList className="h-7 w-7" />}
          title="Daily Log"
          description="Submit daily work reports, attendance, and progress updates."
        />
      </div>
    </>
  )
}
