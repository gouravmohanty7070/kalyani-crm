# Kalyani - Construction Management

Production-grade construction site management app built with Next.js 14, TypeScript, and Supabase.

## Tech Stack

- **Framework:** Next.js 14 (App Router, TypeScript)
- **Styling:** Tailwind CSS (custom design system — no UI library)
- **Backend/DB:** Supabase (Auth, Postgres, Storage, Realtime)
- **State:** Zustand + React Query
- **Forms:** React Hook Form + Zod
- **PWA:** next-pwa (offline-capable)

## Getting Started

```bash
# Install dependencies
npm install

# Set up environment variables
cp .env.example .env.local
# Fill in your Supabase credentials

# Run the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Project Structure

```
src/
├── app/              # Next.js App Router pages + API routes
├── components/
│   ├── ui/           # Button, Input, Card, Badge, Modal, ProgressRing…
│   └── layout/       # Sidebar, Topbar, MobileNav, RoleGuard
├── hooks/            # useUser, useProjects, useRealtime
├── lib/
│   ├── supabase/     # Client, server, middleware helpers
│   └── validations/  # Zod schemas
├── types/            # TypeScript types (database.ts auto-generated)
├── constants/        # Milestones, roles
├── store/            # Zustand stores
└── utils/            # Permissions, formatting helpers
```

## Database

Apply migrations to your Supabase project:

```bash
supabase link --project-ref <project-id>
supabase db push --linked
```

Regenerate TypeScript types after schema changes:

```bash
npm run db:types
```

## Roles

| Role | Access |
|------|--------|
| Owner | Full access |
| Project Manager | All project ops, no delete |
| Site Engineer | Tasks, milestones, daily logs |
| Site Incharge | Verify logs, inventory |
| Supervisor | Submit logs, update tasks |

See [docs/ROLES.md](docs/ROLES.md) for the full permissions matrix.

## CI

GitHub Actions runs lint + type-check + build on every push to `dev`/`main`.
See [.github/workflows/ci.yml](.github/workflows/ci.yml).
