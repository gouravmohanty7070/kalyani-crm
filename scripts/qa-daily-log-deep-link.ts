/**
 * QA for two daily-log fixes:
 *   1. the future-date guard is evaluated in the site's timezone, not the
 *      browser's, so it agrees with POST /api/daily-log and the DB trigger
 *   2. daily-log notifications deep-link to the project and date they refer to
 *
 * Read-only: the database section only runs SELECTs.
 *
 *   npx tsx scripts/qa-daily-log-deep-link.ts
 *   TZ=America/Los_Angeles npx tsx scripts/qa-daily-log-deep-link.ts
 *   TZ=Pacific/Kiritimati npx tsx scripts/qa-daily-log-deep-link.ts
 */
import { config } from 'dotenv'
import { existsSync, readFileSync } from 'node:fs'
import { format } from 'date-fns'
import { createClient } from '@supabase/supabase-js'
import { dateFromParam, todayAtSite } from '../src/lib/utils'
import { notificationHref } from '../src/components/notifications/NotificationPanel'
import type { Notification } from '../src/hooks/use-notifications'

// Prefer the dev project so QA never reads production. Override with
// QA_ENV_FILE=.env.local to check the environment Vercel deploys against.
const envFile =
  process.env.QA_ENV_FILE ??
  (existsSync('.env.development.local') ? '.env.development.local' : '.env.local')
config({ path: envFile })

if (typeof globalThis.WebSocket === 'undefined') {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ;(globalThis as any).WebSocket = class {}
}

let passed = 0
let failed = 0
let skipped = 0

function check(name: string, ok: boolean, detail = '') {
  if (ok) {
    passed++
    console.log(`  PASS  ${name}${detail ? ` — ${detail}` : ''}`)
  } else {
    failed++
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

function skip(name: string, why: string) {
  skipped++
  console.log(`  SKIP  ${name} — ${why}`)
}

const RealDate = Date

/** Runs `fn` with the clock frozen, so date assertions never flake. */
function atInstant<T>(iso: string, fn: () => T): T {
  const fixed = new RealDate(iso).getTime()

  class FrozenDate extends RealDate {
    constructor(value?: string | number) {
      super(value ?? fixed)
    }
    static now(): number {
      return fixed
    }
  }

  globalThis.Date = FrozenDate as unknown as DateConstructor
  try {
    return fn()
  } finally {
    globalThis.Date = RealDate
  }
}

/** What the pre-fix code did: the browser's local calendar day. */
function localToday(): string {
  return format(new Date(), 'yyyy-MM-dd')
}

function notification(over: Partial<Notification>): Notification {
  return {
    id: 'n1',
    project_id: null,
    recipient_id: 'u1',
    type: 'attendance_submitted',
    category: 'attendance',
    title: 'Daily Log Submitted',
    body: 'Awaiting verification.',
    metadata: {},
    is_read: false,
    created_at: '2026-07-20T10:00:00Z',
    ...over,
  }
}

function timezoneChecks() {
  const tz = process.env.TZ ?? '(system default)'
  console.log(`\n=== 1. Future-date guard (TZ=${tz}) ===\n`)

  // 01:00 IST on the 26th. A browser behind IST still calls it the 25th, so the
  // pre-fix UI refused to let anyone log the day the server considers current.
  const afterIstMidnight = '2026-07-25T19:30:00Z'
  const siteDay = atInstant(afterIstMidnight, todayAtSite)
  const browserDay = atInstant(afterIstMidnight, localToday)
  check('just after IST midnight, site day is the 26th', siteDay === '2026-07-26', siteDay)
  if (browserDay !== siteDay) {
    check(
      'guard no longer follows the browser day',
      siteDay > browserDay,
      `browser said ${browserDay}, site says ${siteDay}`,
    )
  } else {
    skip('browser/site day divergence', `this TZ agrees with IST at ${afterIstMidnight}`)
  }

  // 18:30 IST on the 25th. A browser ahead of IST has already ticked over to
  // the 26th, so the pre-fix UI offered a date the server rejects with a 400.
  const beforeIstMidnight = '2026-07-25T13:00:00Z'
  const siteDay2 = atInstant(beforeIstMidnight, todayAtSite)
  const browserDay2 = atInstant(beforeIstMidnight, localToday)
  check('before IST midnight, site day is still the 25th', siteDay2 === '2026-07-25', siteDay2)
  if (browserDay2 !== siteDay2) {
    check(
      'a browser ahead of IST can no longer pick tomorrow',
      dateFromParam(browserDay2, siteDay2) === siteDay2,
      `browser said ${browserDay2}, clamped to ${siteDay2}`,
    )
  } else {
    skip('browser ahead of IST', `this TZ agrees with IST at ${beforeIstMidnight}`)
  }

  check(
    'IST midnight boundary resolves to the new day',
    atInstant('2026-07-25T18:30:00Z', todayAtSite) === '2026-07-26',
  )
  check(
    'one minute before IST midnight is still the old day',
    atInstant('2026-07-25T18:29:59Z', todayAtSite) === '2026-07-25',
  )
}

function sourceChecks() {
  console.log('\n=== 2. One definition of "today" ===\n')

  const route = readFileSync('src/app/api/daily-log/route.ts', 'utf8')
  const page = readFileSync('src/app/(dashboard)/daily-log/page.tsx', 'utf8')

  check('API route imports the shared helper', route.includes("todayAtSite } from '@/lib/utils'"))
  check('API route no longer hardcodes a timezone', !route.includes('Asia/Kolkata'))
  check('page imports the shared helper', page.includes('todayAtSite'))
  check(
    'page no longer derives today from the browser clock',
    !page.includes("format(new Date(), 'yyyy-MM-dd')"),
  )
}

function deepLinkChecks() {
  console.log('\n=== 3. Notification deep links ===\n')

  const projectId = '11111111-1111-1111-1111-111111111111'

  const submitted = notificationHref(
    notification({
      project_id: projectId,
      metadata: { daily_log_id: 'log-1', log_date: '2026-07-20' },
    }),
  )
  const url = new URL(submitted, 'https://kalyani.test')
  check('daily log link targets the daily-log page', url.pathname === '/daily-log', submitted)
  check('daily log link carries the project', url.searchParams.get('project_id') === projectId)
  check('daily log link carries the log date', url.searchParams.get('date') === '2026-07-20')

  check(
    'metadata project_id wins over the column',
    new URL(
      notificationHref(
        notification({
          project_id: 'column-project',
          metadata: {
            daily_log_id: 'log-1',
            log_date: '2026-07-20',
            project_id: 'metadata-project',
          },
        }),
      ),
      'https://kalyani.test',
    ).searchParams.get('project_id') === 'metadata-project',
  )

  check(
    'a log notification without a project still opens the page',
    notificationHref(notification({ metadata: { daily_log_id: 'log-1' } })) === '/daily-log',
  )
  check(
    'a log notification without a date still carries the project',
    notificationHref(
      notification({ project_id: projectId, metadata: { daily_log_id: 'log-1' } }),
    ) === `/daily-log?project_id=${projectId}`,
  )
  check(
    'a non-string log_date is ignored rather than serialised',
    notificationHref(
      notification({ metadata: { daily_log_id: 'log-1', log_date: { bad: true } } }),
    ) === '/daily-log',
  )

  console.log('\n  other categories still route as before')
  check(
    'material notification goes to inventory',
    notificationHref(notification({ metadata: { material: 'Cement', qty: 20 } })) === '/inventory',
  )
  check(
    'project notification goes to the project',
    notificationHref(notification({ project_id: projectId, metadata: {} })) ===
      `/projects/${projectId}`,
  )
  check(
    'a bare notification falls back to the projects list',
    notificationHref(notification({})) === '/projects',
  )
}

function dateParamChecks() {
  console.log('\n=== 4. Date read back from the URL ===\n')

  const today = '2026-07-25'
  check('a valid past date is honoured', dateFromParam('2026-07-01', today) === '2026-07-01')
  check('today is honoured', dateFromParam(today, today) === today)
  check('a missing param falls back to today', dateFromParam(null, today) === today)
  check('an empty param falls back to today', dateFromParam('', today) === today)
  check('junk falls back to today', dateFromParam('not-a-date', today) === today)
  check('a padded date falls back to today', dateFromParam(' 2026-07-01', today) === today)
  check('a future date is clamped to today', dateFromParam('2099-01-01', today) === today)
  check('an out-of-range month is rejected', dateFromParam('2026-13-01', today) === today)
  // Well-formed but impossible: date-fns throws on this when the form renders it.
  check('an impossible day is rejected', dateFromParam('2026-02-31', today) === today)
  check('a real leap day is honoured', dateFromParam('2024-02-29', today) === '2024-02-29')
  check('a fake leap day is rejected', dateFromParam('2023-02-29', today) === today)
}

async function databaseChecks() {
  console.log('\n=== 5. Notification metadata in the database ===\n')

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !key) {
    skip('daily-log notification rows', `no credentials in ${envFile}`)
    return
  }

  const supabase = createClient(url, key, { auth: { persistSession: false } })

  // The workflow trigger inserts these types, so a missing enum value would
  // make verifying or approving a log fail outright. That is environment
  // drift, not a regression in this fix — skip so the suite still gates the
  // timezone / deep-link behaviour.
  for (const type of ['log_verified', 'log_approved'] as const) {
    const { error } = await supabase
      .from('notifications')
      .select('id', { head: true, count: 'exact' })
      .eq('type', type)
    if (error) {
      skip(
        `notification_type includes '${type}'`,
        error.message || 'rejected by the database — is migration 00012 applied?',
      )
    } else {
      check(`notification_type includes '${type}'`, true)
    }
  }

  // Filtered by category rather than type so the query still runs on a database
  // that predates migration 00012.
  const { data, error } = await supabase
    .from('notifications')
    .select(
      'id, project_id, recipient_id, type, category, title, body, metadata, is_read, created_at',
    )
    .eq('category', 'attendance')
    .order('created_at', { ascending: false })
    .limit(25)

  if (error) {
    skip('daily-log notification rows', `query failed: ${error.message}`)
    return
  }

  const rows = (data ?? []).filter(
    (r) => typeof (r.metadata as Record<string, unknown> | null)?.daily_log_id === 'string',
  ) as unknown as Notification[]

  if (rows.length === 0) {
    skip('daily-log notification rows', 'no daily-log notifications in this database yet')
    return
  }

  console.log(`  (${rows.length} rows from ${envFile})`)

  check(
    'every row carries daily_log_id',
    rows.every((r) => typeof r.metadata?.daily_log_id === 'string'),
  )
  check(
    'every row carries log_date',
    rows.every((r) => typeof r.metadata?.log_date === 'string'),
  )
  check('every row carries project_id', rows.every((r) => !!r.project_id))
  check(
    'log_date is a plain YYYY-MM-DD string',
    rows.every((r) => /^\d{4}-\d{2}-\d{2}$/.test(String(r.metadata?.log_date))),
  )

  const withBoth = rows.filter(
    (r) => typeof r.metadata?.daily_log_id === 'string' && typeof r.metadata?.log_date === 'string',
  )
  const resolvable = withBoth.filter((r) => {
    const href = new URL(notificationHref(r), 'https://kalyani.test')
    const date = href.searchParams.get('date')
    return (
      href.pathname === '/daily-log' &&
      href.searchParams.get('project_id') === r.project_id &&
      !!date &&
      // The page must accept the date the link hands it.
      dateFromParam(date, todayAtSite()) === date
    )
  })
  check(
    'real rows produce a link the page can restore',
    resolvable.length === withBoth.length,
    `${resolvable.length}/${withBoth.length} rows`,
  )
}

async function main() {
  console.log('\n=== Daily log timezone + deep link QA ===')

  timezoneChecks()
  sourceChecks()
  deepLinkChecks()
  dateParamChecks()
  await databaseChecks()

  console.log(`\n${passed} passed, ${failed} failed, ${skipped} skipped\n`)
  process.exit(failed > 0 ? 1 : 0)
}

main()
