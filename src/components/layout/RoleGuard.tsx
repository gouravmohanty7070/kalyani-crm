'use client'

import { type ReactNode } from 'react'
import { useUser } from '@/hooks/use-user'
import { hasPermission } from '@/utils/permissions'
import type { PermissionKey } from '@/types/roles'

interface RoleGuardProps {
  permission: PermissionKey
  children: ReactNode
  fallback?: ReactNode
}

export function RoleGuard({ permission, children, fallback = null }: RoleGuardProps) {
  const { role } = useUser()

  if (!hasPermission(role, permission)) {
    return <>{fallback}</>
  }

  return <>{children}</>
}
