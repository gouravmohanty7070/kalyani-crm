import { Settings } from 'lucide-react'
import { Topbar } from '@/components/layout/Topbar'
import { EmptyState } from '@/components/ui/EmptyState'

export default function SettingsPage() {
  return (
    <>
      <Topbar title="Settings" />
      <div className="flex h-[calc(100vh-4rem)] items-center justify-center px-4">
        <EmptyState
          icon={<Settings className="h-7 w-7" />}
          title="Settings"
          description="Manage your account, team members, and project preferences."
        />
      </div>
    </>
  )
}
