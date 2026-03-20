export const USER_ROLES = [
  'owner',
  'project_manager',
  'site_engineer',
  'site_incharge',
  'supervisor',
] as const

export type UserRole = (typeof USER_ROLES)[number]

export interface RolePermissions {
  canCreateProject: boolean
  canDeleteProject: boolean
  canManageMembers: boolean
  canApproveLog: boolean
  canVerifyLog: boolean
  canSubmitLog: boolean
  canManageInventory: boolean
  canApprovePurchase: boolean
  canManageTasks: boolean
  canViewReports: boolean
  canManageSettings: boolean
}

export type PermissionKey = keyof RolePermissions
