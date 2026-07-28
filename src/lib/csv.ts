/** Client-side CSV export for the analytics tables. */

function escapeCell(value: unknown): string {
  if (value == null) return ''
  const text = String(value)
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** Accepts plain interfaces, not just index-signature records. */
export type CsvRow = object

export function toCsv(rows: readonly CsvRow[], columns?: string[]): string {
  if (rows.length === 0) return ''
  const cols = columns ?? Object.keys(rows[0])
  const lines = [cols.join(',')]
  for (const row of rows) {
    const record = row as Record<string, unknown>
    lines.push(cols.map((c) => escapeCell(record[c])).join(','))
  }
  return lines.join('\n')
}

export function downloadCsv(filename: string, rows: readonly CsvRow[], columns?: string[]): void {
  const csv = toCsv(rows, columns)
  if (!csv) return

  // Excel needs the BOM to read UTF-8 (material names, rupee symbols) correctly.
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
