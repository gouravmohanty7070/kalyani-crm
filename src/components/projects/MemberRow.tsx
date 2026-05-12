'use client'

import { X } from 'lucide-react'
import { getInitials } from '@/lib/utils'
import { useUpdateMemberRole, useRemoveMember, type TeamMember } from '@/hooks/use-team'
import type { Enums } from '@/types/database'
import { ROLE_LABELS, ROLE_COLORS } from '@/constants/roles'
import type { UserRole } from '@/types/roles'

const ASSIGNABLE_ROLES: { value: UserRole; label: string }[] = [
  { value: 'project_manager', label: 'Project Manager' },
  { value: 'site_engineer', label: 'Site Engineer' },
  { value: 'site_incharge', label: 'Site Incharge' },
  { value: 'supervisor', label: 'Supervisor' },
]

interface MemberRowProps {
  member: TeamMember
  projectId: string
  canManage: boolean
  isCurrentUser: boolean
  isOwner: boolean
  currentUserRole: string | null
}

export function MemberRow({
  member,
  projectId,
  canManage,
  isCurrentUser,
  isOwner,
  currentUserRole,
}: MemberRowProps) {
  const updateRole = useUpdateMemberRole(projectId)
  const removeMember = useRemoveMember(projectId)

  const name = member.profile?.full_name ?? 'Unknown'
  const role = member.role as UserRole
  const roleLabel = ROLE_LABELS[role] ?? member.role
  const roleColor = ROLE_COLORS[role] ?? 'bg-surface-container-higher text-muted'

  const canModifyThis =
    canManage &&
    !isOwner &&
    !isCurrentUser &&
    !(currentUserRole === 'project_manager' && member.role === 'owner')

  function handleRoleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    updateRole.mutate({ memberId: member.id, role: e.target.value as Enums<'user_role'> })
  }

  function handleRemove() {
    if (!confirm(`Remove ${name} from this project?`)) return
    removeMember.mutate(member.id)
  }

  return (
    <div className="flex items-center gap-3 rounded-xl bg-surface-container p-3.5 inner-glow">
      {/* Avatar */}
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-sm font-semibold text-on-surface">
        {getInitials(name)}
      </div>

      {/* Name */}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-on-surface">
          {name}
          {isCurrentUser && <span className="ml-1 text-xs text-text-muted">(you)</span>}
        </p>
        {member.profile?.phone && (
          <p className="truncate text-xs text-text-muted">{member.profile.phone}</p>
        )}
      </div>

      {/* Role */}
      {canModifyThis ? (
        <select
          value={member.role}
          onChange={handleRoleChange}
          disabled={updateRole.isPending}
          className="h-7 rounded-lg border border-[rgba(56,58,55,0.5)] bg-surface-input px-1.5 text-xs text-on-surface focus:bg-surface-container focus:outline-none focus:ring-2 focus:ring-primary/40"
        >
          {ASSIGNABLE_ROLES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
      ) : (
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${roleColor}`}>
          {roleLabel}
        </span>
      )}

      {/* Remove button */}
      {canModifyThis && (
        <button
          onClick={handleRemove}
          disabled={removeMember.isPending}
          className="shrink-0 rounded p-1 text-text-muted transition-colors hover:bg-error/10 hover:text-error"
          aria-label={`Remove ${name}`}
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}
