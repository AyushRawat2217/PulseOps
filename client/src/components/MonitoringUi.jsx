import { lazy, Suspense } from 'react'
import { Activity, ArrowDownRight, ArrowUpRight, Clock3, Globe, Radio, TriangleAlert } from 'lucide-react'

const labels = {
  UP: 'Operational', DEGRADED: 'Degraded', DOWN: 'Down', PAUSED: 'Paused',
  PENDING: 'Pending', OPEN: 'Open', ACKNOWLEDGED: 'Acknowledged', RESOLVED: 'Resolved',
}

export function Status({ status }) {
  return <span className={`status status-${status?.toLowerCase()}`}><span />{labels[status] ?? 'Unknown'}</span>
}

export function History({ status, name }) {
  const values = Array.from({ length: 22 }, (_, index) => {
    if (status === 'DOWN' && index > 17) return 'down'
    if (status === 'DEGRADED' && [13, 17, 20].includes(index)) return 'degraded'
    return 'up'
  })

  return (
    <div className="history" role="img" aria-label={`Sample check history for ${name}, currently ${labels[status]}`}>
      {values.map((value, index) => <span key={index} className={`history-${value}`} />)}
    </div>
  )
}

export function CheckHistory({ outcomes, name }) {
  if (!outcomes?.length) return <span className="history-unavailable">No checks yet</span>
  return <div className="history" role="img" aria-label={`Recent check outcomes for ${name}: ${outcomes.join(', ')}`}>
    {outcomes.map((outcome, index) => {
      const tone = { UP: 'up', DEGRADED: 'degraded', BLOCKED_TARGET: 'empty', INTERNAL_ERROR: 'empty' }[outcome] ?? 'down'
      return <span className={`history-${tone}`} key={index} title={outcome.replaceAll('_', ' ')} />
    })}
  </div>
}

export function Metric({ label, value, icon: Icon, tone = 'green' }) {
  return (
    <article className="metric">
      <span className={`metric-icon metric-${tone}`}><Icon size={17} /></span>
      <span className="metric-label">{label}</span>
      <strong>{value}</strong>
    </article>
  )
}

export function SummaryMetrics({ monitors, series, incidents }) {
  const successful = series.reduce((total, point) => total + point.successful, 0)
  const failed = series.reduce((total, point) => total + point.failed, 0)
  const available = successful + failed
  const latency = series.length ? Math.round(series.reduce((total, point) => total + point.latency, 0) / series.length) : null

  return (
    <div className="metric-grid">
      <Metric label="Active monitors" value={monitors.length} icon={Globe} />
      <Metric label="Operational" value={monitors.filter(({ status }) => status === 'UP').length} icon={ArrowUpRight} />
      <Metric label="Down" value={monitors.filter(({ status }) => status === 'DOWN').length} icon={ArrowDownRight} tone="red" />
      <Metric label="Check-based uptime" value={available ? `${(successful / available * 100).toFixed(2)}%` : 'N/A'} icon={Radio} />
      <Metric label="Avg. response" value={latency === null ? 'N/A' : `${latency} ms`} icon={Clock3} />
      <Metric label="Open incidents" value={incidents.filter(({ status }) => status === 'OPEN').length} icon={TriangleAlert} tone="amber" />
    </div>
  )
}

const Chart = lazy(() => import('./Chart.jsx'))

export function TrendChart(props) {
  const fallback = <div className={`trend-chart${props.compact ? ' trend-compact' : ''}`} role="status"><span className="sr-only">Loading chart…</span></div>
  return <Suspense fallback={fallback}><Chart {...props} /></Suspense>
}

export function EmptyState({ title, children }) {
  return <div className="empty-state"><Activity size={26} /><h3>{title}</h3>{children && <p>{children}</p>}</div>
}
