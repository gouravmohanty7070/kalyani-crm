# API Routes

All API routes use the Next.js App Router (`src/app/api/`).
Authentication is handled via Supabase SSR cookies — no API keys needed client-side.

## Routes

### `GET /api/projects`
Returns all projects the authenticated user is a member of.

### `POST /api/projects`
Creates a new project. Requires `canCreateProject` permission.

### `GET /api/inventory?project_id=<id>`
Returns inventory items for a project.

### `POST /api/inventory`
Logs a material transaction (received / issued / returned / adjusted).

### `GET /api/daily-log?project_id=<id>&date=YYYY-MM-DD`
Returns a daily log for a specific project + date.

### `POST /api/daily-log`
Creates or updates a daily log with attendance and work entries.

### `GET /api/reports?project_id=<id>`
Returns aggregated KPI data for a project.

### `GET /api/auth/callback`
Handles Supabase OAuth / magic link callback. Exchanges code for session.

## Error Format

All errors return:
```json
{ "error": "Human-readable message" }
```

HTTP status codes follow REST conventions (400, 401, 403, 404, 500).
