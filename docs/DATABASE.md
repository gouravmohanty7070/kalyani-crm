# Database Schema

See `supabase/migrations/00001_initial_schema.sql` for the complete annotated migration.

## Table Overview

| Table | Description |
|---|---|
| `profiles` | Extends `auth.users` with name, phone, role |
| `projects` | Top-level construction projects |
| `project_members` | Maps users to projects with roles |
| `blocks` | Physical blocks (A, B, C…) within a project |
| `milestones` | Construction phases within a block |
| `checklist_tasks` | Individual tasks within a milestone |
| `task_photos` | Photos attached to checklist tasks |
| `materials` | Master list of construction materials |
| `project_inventory` | Per-project stock levels |
| `material_transactions` | Audit log for all stock movements |
| `purchase_requests` | Material purchase requests |
| `daily_logs` | Daily site reports |
| `attendance_records` | Worker attendance entries in a daily log |
| `daily_work_entries` | Work done entries in a daily log |

## Auto-Progress Triggers

Progress percentages are calculated entirely at the database level via triggers:

```
checklist_task.status changed
  → recalculate milestone.progress_pct
    → recalculate block.progress_pct
      → recalculate project.progress_pct
```

Formula: `progress = (completed_children / total_children) * 100`

## RLS Summary

Every table has RLS enabled. Access is determined by membership in `project_members`:

- **Owner**: Full access to everything in their projects
- **Project Manager**: Full access to assigned projects; no delete
- **Site Engineer**: Read/write tasks, milestones, daily logs; manage inventory
- **Site Incharge**: Verify logs; read/write attendance; manage inventory
- **Supervisor**: Submit daily logs; update task status; upload photos

## Generating Types

After schema changes, regenerate TypeScript types:

```bash
npx supabase gen types typescript --linked > src/types/database.ts
```
