import { useId } from 'react'
import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export default function Chart({ data, field = 'latency', comparisonField, unit = 'ms', compact = false }) {
  const gradientId = useId()

  return (
    <div className={`trend-chart${compact ? ' trend-compact' : ''}`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-line)" stopOpacity={0.25} />
              <stop offset="100%" stopColor="var(--chart-line)" stopOpacity={0.015} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--chart-grid)" vertical={false} strokeDasharray="4 5" />
          <XAxis dataKey="time" minTickGap={compact ? 60 : 38} tickLine={false} axisLine={false} tick={{ fill: 'var(--chart-text)', fontSize: compact ? 9 : 11 }} tickMargin={9} />
          {!compact && <YAxis width={42} tickLine={false} axisLine={false} tick={{ fill: 'var(--chart-text)', fontSize: 11 }} tickFormatter={(value) => `${value}${unit === '%' ? '%' : ''}`} />}
          <Tooltip formatter={(value, name) => [`${value}${unit === '%' ? '%' : unit ? ` ${unit}` : ''}`, name]} contentStyle={{ background: 'var(--surface)', borderColor: 'var(--border)', borderRadius: 8, color: 'var(--ink)' }} />
          {comparisonField && <Legend iconType="circle" />}
          <Area type="monotone" name={comparisonField ? 'Successful' : field} dataKey={field} stroke="var(--chart-line)" fill={`url(#${gradientId})`} strokeWidth={2} isAnimationActive={false} />
          {comparisonField && <Area type="monotone" name="Failed" dataKey={comparisonField} stroke="#b53434" fill="#f2d5d3" strokeWidth={2} isAnimationActive={false} />}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
