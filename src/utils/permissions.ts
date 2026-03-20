import { ROLE_PERMISSIONS } from '@/constants/roles'
import type { UserRole, PermissionKey } from '@/types/roles'

export function hasPermission(role: UserRole | null | undefined, permission: PermissionKey): boolean {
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
