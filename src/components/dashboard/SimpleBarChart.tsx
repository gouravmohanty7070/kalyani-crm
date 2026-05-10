'use client'

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'

interface SimpleBarChartProps {
  data: Record<string, unknown>[]
  xKey: string
  yKey: string
  title: string
  color?: string
  height?: number
}

export function SimpleBarChart({
  data,
  xKey,
  yKey,
  title,
  color = '#6366f1',
  height = 250,
}: SimpleBarChartProps) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-card">
      <h3 className="mb-3 text-sm font-semibold text-stone-700">{title}</h3>
      {data.length === 0 ? (
        <p className="py-8 text-center text-sm text-stone-400">No data yet</p>
      ) : (
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={data} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
            <XAxis
              dataKey={xKey}
              tick={{ fontSize: 11, fill: '#78716c' }}
              axisLine={{ stroke: '#d6d3d1' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#78716c' }}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
            />
            <Tooltip
              contentStyle={{
                fontSize: 12,
                borderRadius: 8,
                border: '1px solid #e7e5e4',
                boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
              }}
            />
            <Bar dataKey={yKey} fill={color} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  )
}
