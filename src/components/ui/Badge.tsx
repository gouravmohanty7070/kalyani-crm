import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import type { ProjectStatus, MilestoneStatus, TaskStatus } from '@/types/index'
import type { UserRole } from '@/types/roles'

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium',
  {
    variants: {
      variant: {
        default: 'bg-stone-100 text-stone-600',
        primary: 'bg-brand-50 text-brand-600',
        success: 'bg-green-50 text-status-completed',
        warning: 'bg-amber-50 text-status-on-hold',
        danger: 'bg-red-50 text-status-delayed',
        info: 'bg-blue-50 text-brand-500',
        pending: 'bg-stone-100 text-status-pending',
        ongoing: 'bg-blue-50 text-brand-500',
        completed: 'bg-green-50 text-status-completed',
        'on-hold': 'bg-amber-50 text-status-on-hold',
        planning: 'bg-violet-50 text-status-planning',
        active: 'bg-emerald-50 text-status-active',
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
            'bg-stone-400': variant === 'default' || variant === 'pending',
            'bg-brand-500': variant === 'ongoing' || variant === 'info' || variant === 'primary',
            'bg-status-completed': variant === 'completed' || variant === 'success',
            'bg-status-delayed': variant === 'danger',
            'bg-status-on-hold': variant === 'on-hold' || variant === 'warning',
            'bg-status-planning': variant === 'planning',
            'bg-status-active': variant === 'active',
          })}
        />
      )}
      {children}
    </span>
  )
}

const STATUS_VARIANT_MAP: Record<
  ProjectStatus | MilestoneStatus | TaskStatus,
  VariantProps<typeof badgeVariants>['variant']
> = {
  planning: 'planning',
  active: 'active',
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
