import { Clock3 } from 'lucide-react'
import { EmptyState, TrendChart } from './MonitoringUi.jsx'

export const rangeLabels = { '1h': 'Last hour', '24h': 'Last 24 hours', '7d': 'Last 7 days', '30d': 'Last 30 days' }

export const formatTimestamp = (value) => value ? new Date(value).toLocaleString() : 'N/A'
export const formatPercent = (value) => value == null ? 'N/A' : `${value.toFixed(2)}%`
export const formatMs = (value) => value == null ? 'N/A' : `${Math.round(value)} ms`

export function RangeSelect({ value, onChange }) {
  return <label className="inline-control"><Clock3 size={16} /><span className="sr-only">Date range</span>
    <select value={value} onChange={(event) => onChange(event.target.value)}>
      {Object.entries(rangeLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select>
  </label>
}

export function ChartPanel({ title, metrics, range, field = 'latency', comparisonField, unit = 'ms' }) {
  const data = metrics.series.map((point) => ({
    ...point,
    time: new Date(point.time).toLocaleString(undefined, range === '1h' || range === '24h'
      ? { hour: '2-digit', minute: '2-digit' }
      : { month: 'short', day: 'numeric', ...(range === '7d' && { hour: '2-digit' }) }),
    ...(point.latency !== null && { latency: Math.round(point.latency) }),
  }))

  return <section className="panel"><div className="panel-heading"><div><h2>{title}</h2><p>{rangeLabels[range]}</p></div></div>
    {metrics.successful + metrics.failed || (field === 'incidents' && metrics.incidents.total)
      ? <TrendChart data={data} field={field} comparisonField={comparisonField} unit={unit} />
      : <EmptyState title="No observations for this period" />}
  </section>
}

export function Coverage({ metrics }) {
  return <p className="coverage">Monitoring coverage <strong>{formatPercent(metrics.coverage)}</strong> · {metrics.observed} valid scheduled observations across {metrics.expected} expected checks. Check-based uptime includes valid manual and scheduled checks.</p>
}

export function Pagination({ pagination, onPage }) {
  if (!pagination || (pagination.total <= pagination.limit && pagination.page === 1)) return null
  return <div className="pagination">
    <button className="button button-secondary button-small" disabled={pagination.page <= 1} onClick={() => onPage(pagination.page - 1)}>Previous</button>
    <span>Page {pagination.page} · {pagination.total} records</span>
    <button className="button button-secondary button-small" disabled={pagination.page * pagination.limit >= pagination.total} onClick={() => onPage(pagination.page + 1)}>Next</button>
  </div>
}

export function ChecksTable({ checks }) {
  if (!checks.length) return <EmptyState title="No check results">Observations will appear after the worker runs a check.</EmptyState>

  return <div className="table-scroll"><table>
    <thead><tr><th>Check ID</th><th>Scheduled</th><th>Started</th><th>HTTP</th><th>Response</th><th>Outcome</th><th>Reason</th></tr></thead>
    <tbody>{checks.map((check) => (
      <tr key={check.id}>
        <td><code title={check.id}>{check.id.slice(0, 8)}</code></td><td>{formatTimestamp(check.scheduledAt)}</td><td>{formatTimestamp(check.startedAt)}</td>
        <td>{check.httpStatus ?? 'N/A'}</td><td>{formatMs(check.responseTimeMs)}</td>
        <td>{check.outcome.replaceAll('_', ' ')}</td><td>{check.failureReason ?? '—'}</td>
      </tr>
    ))}</tbody>
  </table></div>
}
