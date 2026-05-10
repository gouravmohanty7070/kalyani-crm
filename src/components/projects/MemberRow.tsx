'use client'

import { X } from 'lucide-react'
import { getInitials } from '@/lib/utils'
import { useUpdateMemberRole, useRemoveMember, type TeamMember } from '@/hooks/use-team'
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
  /** The current user's role — used to prevent PMs from modifying the owner */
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
  const roleColor = ROLE_COLORS[role] ?? 'bg-stone-100 text-stone-600'

  // Owner row is immutable. Current user can't remove themselves.
  // PMs can't modify the owner.
  const canModifyThis =
    canManage &&
    !isOwner &&
    !isCurrentUser &&
    !(currentUserRole === 'project_manager' && member.role === 'owner')

  function handleRoleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    updateRole.mutate({ memberId: member.id, role: e.target.value })
  }

  function handleRemove() {
    if (!confirm(`Remove ${name} from this project?`)) return
    removeMember.mutate(member.id)
  }

  return (
    <div className="flex items-center gap-3 rounded-lg bg-white p-3 shadow-card">
      {/* Avatar */}
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700">
        {getInitials(name)}
      </div>

      {/* Name */}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-stone-900">
          {name}
          {isCurrentUser && <span className="ml-1 text-xs text-stone-400">(you)</span>}
        </p>
        {member.profile?.phone && (
          <p className="truncate text-xs text-stone-400">{member.profile.phone}</p>
        )}
      </div>

      {/* Role — dropdown if editable, badge otherwise */}
      {canModifyThis ? (
        <select
          value={member.role}
          onChange={handleRoleChange}
          disabled={updateRole.isPending}
          className="h-7 rounded border border-stone-200 bg-white px-1.5 text-xs text-stone-700 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500/30"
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
          className="shrink-0 rounded p-1 text-stone-400 transition-colors hover:bg-red-50 hover:text-red-500"
          aria-label={`Remove ${name}`}
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}
