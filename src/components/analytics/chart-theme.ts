/** Shared recharts styling so every chart matches the dark gold theme. */

export const CHART_COLORS = {
  primary: '#e9c178',
  primaryDim: '#c6a15b',
  completed: '#4ade80',
  ongoing: '#60a5fa',
  pending: '#6b7280',
  warning: '#fbbf24',
  danger: '#ef4444',
  violet: '#a78bfa',
}

export const CATEGORICAL = [
  CHART_COLORS.primary,
  CHART_COLORS.ongoing,
  CHART_COLORS.completed,
  CHART_COLORS.warning,
  CHART_COLORS.violet,
  '#f472b6',
  '#38bdf8',
]

export const AXIS_PROPS = {
  stroke: '#9a9b97',
  tick: { fill: '#9a9b97', fontSize: 11 },
  tickLine: false,
  axisLine: false,
} as const

export const GRID_PROPS = {
  stroke: 'rgba(154,155,151,0.15)',
  strokeDasharray: '3 3',
  vertical: false,
} as const

export const TOOLTIP_PROPS = {
  contentStyle: {
    background: '#282a28',
    border: '1px solid rgba(233,193,120,0.25)',
    borderRadius: '0.75rem',
    fontSize: '12px',
    color: '#e2e3df',
    boxShadow: '0 8px 30px rgba(0,0,0,0.5)',
  },
  labelStyle: { color: '#e2e3df', fontWeight: 600, marginBottom: 4 },
  itemStyle: { color: '#e2e3df' },
  cursor: { fill: 'rgba(233,193,120,0.06)' },
} as const
