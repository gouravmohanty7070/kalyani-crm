'use client'

import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import { useTeam } from '@/hooks/use-team'
import { useUser } from '@/hooks/use-user'
import { Button } from '@/components/ui/Button'
import { CardSkeleton } from '@/components/ui/Skeleton'
import { MemberRow } from './MemberRow'
import { AddMemberModal } from './AddMemberModal'

interface TeamSectionProps {
  projectId: string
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
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-xl bg-error/10 p-4 text-sm text-status-delayed">
        Failed to load team: {error.message}
      </div>
    )
  }

  const sorted = [...(members ?? [])].sort((a, b) => {
    const order = ['owner', 'project_manager', 'site_engineer', 'site_incharge', 'supervisor']
    return order.indexOf(a.role) - order.indexOf(b.role)
  })

  return (
    <>
      {sorted.length === 0 ? (
        <p className="text-sm text-text-muted">No team members yet.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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

      {canManage && (
        <Button variant="outline" size="sm" className="mt-4" onClick={() => setAddOpen(true)}>
          <UserPlus className="h-4 w-4" />
          Add Member
        </Button>
      )}

      <AddMemberModal
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
        projectId={projectId}
      />
    </>
  )
}
