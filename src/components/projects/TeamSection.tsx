'use client'

import { useState } from 'react'
import { UserPlus, Users } from 'lucide-react'
import { useTeam } from '@/hooks/use-team'
import { useUser } from '@/hooks/use-user'
import { Button } from '@/components/ui/Button'
import { CardSkeleton } from '@/components/ui/Skeleton'
import { MemberRow } from './MemberRow'
import { AddMemberModal } from './AddMemberModal'

interface TeamSectionProps {
  projectId: string
  /** The current user's role in this project (from project_members) */
  userProjectRole: string | null
}

export function TeamSection({ projectId, userProjectRole }: TeamSectionProps) {
  const { data: members, isLoading, error } = useTeam(projectId)
  const { user } = useUser()
  const [addOpen, setAddOpen] = useState(false)

  const canManage =
    userProjectRole === 'owner' || userProjectRole === 'project_manager'

  if (isLoading) {
    return (
      <div>
        <h2 className="mb-3 text-sm font-semibold text-stone-700">Team</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div>
        <h2 className="mb-3 text-sm font-semibold text-stone-700">Team</h2>
        <div className="rounded-xl bg-red-50 p-4 text-sm text-red-600">
          Failed to load team: {error.message}
        </div>
      </div>
    )
  }

  const sorted = [...(members ?? [])].sort((a, b) => {
    const order = ['owner', 'project_manager', 'site_engineer', 'site_incharge', 'supervisor']
    return order.indexOf(a.role) - order.indexOf(b.role)
  })

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-stone-700">
          <Users className="mr-1.5 inline-block h-4 w-4 text-stone-400" />
          Team ({sorted.length})
        </h2>
        {canManage && (
          <Button variant="outline" size="sm" onClick={() => setAddOpen(true)}>
            <UserPlus className="h-4 w-4" />
            Add Member
          </Button>
        )}
      </div>

      {sorted.length === 0 ? (
        <p className="text-sm text-stone-500">No team members yet.</p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {sorted.map((member) => (
            <MemberRow
              key={member.id}
              member={member}
              projectId={projectId}
              canManage={canManage}
              isCurrentUser={user?.id === member.user_id}
              isOwner={member.role === 'owner'}
              currentUserRole={userProjectRole}
            />
          ))}
        </div>
      )}

      <AddMemberModal
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
        projectId={projectId}
      />
    </div>
  )
}
