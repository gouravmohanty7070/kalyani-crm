import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import type { ProjectStatus, MilestoneStatus, TaskStatus } from '@/types/index'
import type { UserRole } from '@/types/roles'

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium',
  {
    variants: {
      variant: {
        default: 'bg-stone-100 text-stone-700',
        primary: 'bg-brand-100 text-brand-700',
        success: 'bg-green-100 text-green-700',
        warning: 'bg-yellow-100 text-yellow-700',
        danger: 'bg-red-100 text-red-700',
        info: 'bg-blue-100 text-blue-700',
        pending: 'bg-yellow-100 text-yellow-700',
        ongoing: 'bg-blue-100 text-blue-700',
        completed: 'bg-green-100 text-green-700',
        'on-hold': 'bg-orange-100 text-orange-700',
        planning: 'bg-purple-100 text-purple-700',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean
}

function Badge({ className, variant, dot = false, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {dot && (
        <span
          className={cn('h-1.5 w-1.5 rounded-full', {
            'bg-yellow-500': variant === 'pending' || variant === 'warning',
            'bg-blue-500': variant === 'ongoing' || variant === 'info',
            'bg-green-500': variant === 'completed' || variant === 'success',
            'bg-red-500': variant === 'danger',
            'bg-orange-500': variant === 'on-hold' || variant === 'primary',
            'bg-purple-500': variant === 'planning',
            'bg-stone-400': variant === 'default',
          })}
        />
      )}
      {children}
    </span>
  )
}

// Convenience wrappers

const STATUS_VARIANT_MAP: Record<
  ProjectStatus | MilestoneStatus | TaskStatus,
  VariantProps<typeof badgeVariants>['variant']
> = {
  planning: 'planning',
  active: 'ongoing',
  on_hold: 'on-hold',
  completed: 'completed',
  pending: 'pending',
  ongoing: 'ongoing',
}

const STATUS_LABEL_MAP: Record<ProjectStatus | MilestoneStatus | TaskStatus, string> = {
  planning: 'Planning',
  active: 'Active',
  on_hold: 'On Hold',
  completed: 'Completed',
  pending: 'Pending',
  ongoing: 'Ongoing',
}

export function StatusBadge({
  status,
  dot = true,
}: {
  status: ProjectStatus | MilestoneStatus | TaskStatus
  dot?: boolean
}) {
  return (
    <Badge variant={STATUS_VARIANT_MAP[status]} dot={dot}>
      {STATUS_LABEL_MAP[status]}
    </Badge>
  )
}

const ROLE_VARIANT_MAP: Record<UserRole, VariantProps<typeof badgeVariants>['variant']> = {
  owner: 'info',
  project_manager: 'success',
  site_incharge: 'warning',
  site_engineer: 'primary',
  supervisor: 'default',
}

const ROLE_LABEL_MAP: Record<UserRole, string> = {
  owner: 'Owner',
  project_manager: 'PM',
  site_incharge: 'Incharge',
  site_engineer: 'Engineer',
  supervisor: 'Supervisor',
}

export function RoleBadge({ role }: { role: UserRole }) {
  return <Badge variant={ROLE_VARIANT_MAP[role]}>{ROLE_LABEL_MAP[role]}</Badge>
}

export { Badge, badgeVariants }
