import { ROLE_PERMISSIONS } from '@/constants/roles'
import type { UserRole, PermissionKey } from '@/types/roles'

export function hasPermission(
  role: UserRole | null | undefined,
  permission: PermissionKey,
): boolean {
  if (!role) return false
  return ROLE_PERMISSIONS[role][permission] ?? false
}

export function canApprove(role: UserRole | null | undefined): boolean {
  return hasPermission(role, 'canApproveLog')
}

export function canVerify(role: UserRole | null | undefined): boolean {
  return hasPermission(role, 'canVerifyLog')
}

export function canEdit(role: UserRole | null | undefined): boolean {
  return hasPermission(role, 'canManageTasks')
}

export function canView(role: UserRole | null | undefined): boolean {
  return !!role
}

export function canManageInventory(role: UserRole | null | undefined): boolean {
  return hasPermission(role, 'canManageInventory')
}

export function canCreateProject(role: UserRole | null | undefined): boolean {
  return hasPermission(role, 'canCreateProject')
}

export function canManageMembers(role: UserRole | null | undefined): boolean {
  return hasPermission(role, 'canManageMembers')
}

export function isAtLeast(role: UserRole | null | undefined, minimum: UserRole): boolean {
  const hierarchy: UserRole[] = [
    'supervisor',
    'site_incharge',
    'site_engineer',
    'project_manager',
    'owner',
  ]
  if (!role) return false
  return hierarchy.indexOf(role) >= hierarchy.indexOf(minimum)
}

// ---------------------------------------------------------------
// Site structure: blocks, milestones and checklist tasks
// ---------------------------------------------------------------

/**
 * Who may add blocks, milestones and checklist items.
 * Supervisors and site incharges are included, but they never get delete
 * rights (see `canDeleteStructure`).
 */
export function canCreateStructure(role: UserRole | null | undefined): boolean {
  if (!role) return false
  return (
    role === 'owner' ||
    role === 'project_manager' ||
    role === 'site_engineer' ||
    role === 'site_incharge' ||
    role === 'supervisor'
  )
}

/** Renaming/editing an existing block, milestone or task. */
export function canEditStructure(role: UserRole | null | undefined): boolean {
  if (!role) return false
  return role === 'owner' || role === 'project_manager' || role === 'site_engineer'
}

/** Deleting is deliberately restricted to project leadership. */
export function canDeleteStructure(role: UserRole | null | undefined): boolean {
  if (!role) return false
  return role === 'owner' || role === 'project_manager' || role === 'site_engineer'
}

/** Reordering milestones/tasks is a harmless presentation change. */
export function canReorderStructure(role: UserRole | null | undefined): boolean {
  return canCreateStructure(role)
}

/**
 * Setting milestone target dates. Site incharges are included because they own
 * the site programme, even though they cannot rename or delete structure.
 */
export function canSetMilestoneTargets(role: UserRole | null | undefined): boolean {
  if (!role) return false
  return (
    role === 'owner' ||
    role === 'project_manager' ||
    role === 'site_engineer' ||
    role === 'site_incharge'
  )
}

// ---------------------------------------------------------------
// Analytics
// ---------------------------------------------------------------

/**
 * Who sees figures across every project at once. Everyone else gets the same
 * analytics scoped to the sites they actually work on.
 */
export function canViewPortfolioAnalytics(roles: (UserRole | null | undefined)[]): boolean {
  return roles.some((role) => role === 'owner' || role === 'project_manager')
}

// ---------------------------------------------------------------
// Two-step checklist sign-off
// ---------------------------------------------------------------

/**
 * Marking work as started/in progress. This is the site supervisor's job, but
 * everyone above them can do it too.
 */
export function canMarkTaskInProgress(role: UserRole | null | undefined): boolean {
  return canCreateStructure(role)
}

/**
 * Verifying and completing a task, which is what actually moves progress
 * percentages. Supervisors deliberately cannot do this — the database enforces
 * the same rule with a trigger.
 */
export function canVerifyTask(role: UserRole | null | undefined): boolean {
  if (!role) return false
  return (
    role === 'owner' ||
    role === 'project_manager' ||
    role === 'site_engineer' ||
    role === 'site_incharge'
  )
}

/** Any project member may attach photos to a checklist item. */
export function canUploadPhoto(role: UserRole | null | undefined): boolean {
  return !!role
}
