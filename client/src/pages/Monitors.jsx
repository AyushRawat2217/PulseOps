import { useState } from 'react'
import { ArrowLeft, Globe, LayoutGrid, List, Plus, Search } from 'lucide-react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ResourceState } from '../components/AccountWorkspace.jsx'
import { ChartPanel, ChecksTable, Coverage, formatMs, formatPercent, Pagination, RangeSelect } from '../components/AnalyticsUi.jsx'
import { IncidentTable } from './Incidents.jsx'
import { CheckHistory, EmptyState, Status } from '../components/MonitoringUi.jsx'
import { api } from '../services/api.js'
import { useResource } from '../services/useResource.js'

const statuses = [['PENDING', 'Pending'], ['UP', 'Operational'], ['DEGRADED', 'Degraded'], ['DOWN', 'Down'], ['PAUSED', 'Paused']]
const intervals = [[30, '30 seconds'], [60, '1 minute'], [300, '5 minutes'], [600, '10 minutes'], [900, '15 minutes']]
const timestamp = (value) => value ? new Date(value).toLocaleString() : 'N/A'

function MonitorCards({ monitors }) {
  return <div className="monitor-cards">
    {monitors.map((monitor) => <Link className="monitor-card" key={monitor.id} to={`/app/monitors/${monitor.id}`}>
      <div><strong>{monitor.name}</strong><Status status={monitor.status} /></div><small>{monitor.url}</small>
      <dl><div><dt>Method</dt><dd>{monitor.method}</dd></div><div><dt>Interval</dt><dd>{monitor.intervalSeconds}s</dd></div>
        <div><dt>Response</dt><dd>{formatMs(monitor.responseTimeMs)}</dd></div><div><dt>Uptime (24h)</dt><dd>{formatPercent(monitor.uptime)}</dd></div>
        <div><dt>Last checked</dt><dd>{timestamp(monitor.lastCheckedAt)}</dd></div><div><dt>Next check</dt><dd>{timestamp(monitor.nextCheckAt)}</dd></div>
      </dl>
      <CheckHistory outcomes={monitor.history} name={monitor.name} />
    </Link>)}
  </div>
}

function MonitorList({ monitors }) {
  return (
    <div className="table-scroll"><table>
      <thead><tr><th>Monitor</th><th>Status</th><th>Method</th><th>Interval</th><th>Response</th><th>Uptime (24h)</th><th>Last checked</th><th>Next check</th><th>Recent checks</th></tr></thead>
      <tbody>{monitors.map((monitor) => (
        <tr key={monitor.id}>
          <td><Link className="table-name" to={`/app/monitors/${monitor.id}`}><span className="table-icon"><Globe size={16} /></span><span><strong>{monitor.name}</strong><small>{monitor.url}</small></span></Link></td>
          <td><Status status={monitor.status} /></td><td>{monitor.method}</td><td>{monitor.intervalSeconds} sec</td><td>{formatMs(monitor.responseTimeMs)}</td><td>{formatPercent(monitor.uptime)}</td><td>{timestamp(monitor.lastCheckedAt)}</td><td>{timestamp(monitor.nextCheckAt)}</td><td><CheckHistory outcomes={monitor.history} name={monitor.name} /></td>
        </tr>
      ))}</tbody>
    </table></div>
  )
}

export function Monitors() {
  const [params, setParams] = useSearchParams()
  const [layout, setLayout] = useState('table')
  const location = useLocation()
  const list = useResource(`/monitors?${params}`, { live: true })
  const { monitors, pagination } = list.data ?? {}

  function filter(name, value, resetPage = true) {
    const next = new URLSearchParams(params)
    if (value) next.set(name, value)
    else next.delete(name)
    if (resetPage) next.delete('page')
    setParams(next, { replace: true })
  }

  return (
    <>
      <div className="page-heading"><div><h1>Monitors</h1><p>Manage the endpoints in your workspace.</p></div><Link className="button button-primary" to="/app/monitors/new"><Plus size={17} /> New monitor</Link></div>
      {location.state?.message && <p className="form-success page-message" role="status">{location.state.message}</p>}
      <section className="panel">
        <div className="filter-row">
          <label className="inline-control"><Search size={16} /><span className="sr-only">Search monitors</span><input maxLength={100} value={params.get('search') || ''} onChange={(event) => filter('search', event.target.value)} placeholder="Search monitors" /></label>
          <label className="inline-control"><span className="sr-only">Status</span><select value={params.get('status') || ''} onChange={(event) => filter('status', event.target.value)}><option value="">All statuses</option>{statuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label className="inline-control"><span className="sr-only">Sort</span><select value={params.get('sort') || 'newest'} onChange={(event) => filter('sort', event.target.value)}><option value="newest">Newest first</option><option value="name">Name</option><option value="lastChecked">Last checked</option></select></label>
          <div className="view-buttons" aria-label="Monitor layout">
            <button className="button button-secondary button-small" onClick={() => setLayout('table')} aria-pressed={layout === 'table'} aria-label="Table view"><List size={16} /></button>
            <button className="button button-secondary button-small" onClick={() => setLayout('cards')} aria-pressed={layout === 'cards'} aria-label="Card view"><LayoutGrid size={16} /></button>
          </div>
        </div>
        <ResourceState {...list} />
        {monitors && (monitors.length
          ? layout === 'table' ? <MonitorList monitors={monitors} /> : <MonitorCards monitors={monitors} />
          : <EmptyState title="No monitors found">Add an endpoint or change the filters.</EmptyState>)}
        <Pagination pagination={pagination} onPage={(page) => filter('page', page, false)} />
      </section>
    </>
  )
}

const defaults = { method: 'GET', intervalSeconds: 60, timeoutMs: 10000, expectedStatusMin: 200, expectedStatusMax: 299, failureThreshold: 2, recoveryThreshold: 2 }
const integerFields = ['intervalSeconds', 'timeoutMs', 'expectedStatusMin', 'expectedStatusMax', 'failureThreshold', 'recoveryThreshold']

function MonitorForm({ monitor }) {
  const navigate = useNavigate()
  const initial = { ...defaults, ...monitor }
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    const body = Object.fromEntries(new FormData(event.currentTarget))
    for (const key of integerFields) body[key] = Number(body[key])
    body.latencyThresholdMs = body.latencyThresholdMs ? Number(body.latencyThresholdMs) : null
    setPending(true)
    setError('')
    try {
      const result = await api(monitor ? `/monitors/${monitor.id}` : '/monitors', { method: monitor ? 'PATCH' : 'POST', body })
      navigate(`/app/monitors/${result.monitor.id}`, { replace: true, state: { message: monitor ? 'Monitor updated.' : 'Monitor created.' } })
    } catch (failure) {
      setError(failure.message)
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="panel editor-form" onSubmit={submit}>
      <label>Monitor name<input name="name" maxLength={100} defaultValue={initial.name} required /></label>
      <label>Endpoint URL<input name="url" type="url" maxLength={2048} placeholder="https://example.com/health" defaultValue={initial.url} required /><small>Use a public HTTP or HTTPS endpoint you own or are authorized to monitor.</small></label>
      <label>Description<textarea name="description" maxLength={1000} rows={3} defaultValue={initial.description} /></label>
      <div className="form-grid">
        <label>HTTP method<select name="method" defaultValue={initial.method}><option>GET</option><option>HEAD</option></select></label>
        <label>Check interval<select name="intervalSeconds" defaultValue={initial.intervalSeconds}>{intervals.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Request timeout (ms)<input name="timeoutMs" type="number" min={1000} max={30000} defaultValue={initial.timeoutMs} required /></label>
        <label>Latency warning (ms)<input name="latencyThresholdMs" type="number" min={1} max={30000} defaultValue={initial.latencyThresholdMs ?? ''} /></label>
        <label>Minimum expected HTTP status<input name="expectedStatusMin" type="number" min={100} max={599} defaultValue={initial.expectedStatusMin} required /></label>
        <label>Maximum expected HTTP status<input name="expectedStatusMax" type="number" min={100} max={599} defaultValue={initial.expectedStatusMax} required /></label>
        <label>Consecutive failures to open an incident<input name="failureThreshold" type="number" min={1} max={10} defaultValue={initial.failureThreshold} required /></label>
        <label>Consecutive successes to resolve an incident<input name="recoveryThreshold" type="number" min={1} max={10} defaultValue={initial.recoveryThreshold} required /></label>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="form-actions"><button className="button button-primary" disabled={pending}>{pending ? 'Saving…' : monitor ? 'Save changes' : 'Create monitor'}</button><Link className="button button-secondary" to={monitor ? `/app/monitors/${monitor.id}` : '/app/monitors'}>Cancel</Link></div>
    </form>
  )
}

export function CreateMonitor() {
  return <><div className="page-heading"><div><h1>New monitor</h1><p>Choose the endpoint and define a successful response.</p></div></div><MonitorForm /></>
}

export function EditMonitor() {
  const { id } = useParams()
  const record = useResource(`/monitors/${id}`)
  return <><div className="page-heading"><h1>Edit monitor</h1></div><ResourceState {...record} />{record.data && <MonitorForm monitor={record.data.monitor} />}</>
}

export function MonitorDetails() {
  const { id } = useParams()
  const record = useResource(`/monitors/${id}`, { live: true })
  const { state } = useLocation()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)
  const monitor = record.data?.monitor

  async function change(action) {
    if (action === 'archive' && !window.confirm(`Archive ${monitor.name}? Its scheduled checks will stop.`)) return
    setPending(true)
    setError('')
    setMessage('')
    try {
      if (action === 'archive') {
        await api(`/monitors/${id}`, { method: 'DELETE' })
        navigate('/app/monitors', { replace: true, state: { message: 'Monitor archived.' } })
      } else {
        await api(`/monitors/${id}/${action}`, { method: 'POST' })
        setMessage({ pause: 'Monitoring paused.', resume: 'Monitoring resumed.', check: 'Manual check queued.' }[action])
        record.reload()
      }
    } catch (failure) {
      setError(failure.message)
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <Link className="back-link" to="/app/monitors"><ArrowLeft size={16} /> Monitors</Link>
      <ResourceState {...record} />
      {monitor && <>
        <div className="page-heading"><div><h1>{monitor.name}</h1><p>{monitor.url}</p></div><Status status={monitor.status} /></div>
        <div className="page-actions">
          <Link className="button button-secondary button-small" to="edit">Edit configuration</Link>
          <button className="button button-secondary button-small" disabled={pending} onClick={() => change(monitor.active ? 'pause' : 'resume')}>{monitor.active ? 'Pause' : 'Resume'}</button>
          {monitor.active && <button className="button button-secondary button-small" disabled={pending} onClick={() => change('check')}>Run check</button>}
          <button className="button button-danger button-small" disabled={pending} onClick={() => change('archive')}>Archive</button>
        </div>
        {error && <p className="form-error page-message" role="alert">{error}</p>}
        {(message || state?.message) && <p className="form-success page-message" role="status">{message || state.message}</p>}
        <section className="panel detail-panel">
          <div className="panel-heading"><div><h2>Monitoring configuration</h2>{monitor.description && <p>{monitor.description}</p>}</div></div>
          <dl className="definition-grid">
            <div><dt>Method</dt><dd>{monitor.method}</dd></div><div><dt>Interval</dt><dd>{monitor.intervalSeconds} seconds</dd></div>
            <div><dt>Timeout</dt><dd>{monitor.timeoutMs} ms</dd></div><div><dt>Expected status</dt><dd>{monitor.expectedStatusMin}–{monitor.expectedStatusMax}</dd></div>
            <div><dt>Failure / recovery thresholds</dt><dd>{monitor.failureThreshold} / {monitor.recoveryThreshold}</dd></div><div><dt>Latency warning</dt><dd>{monitor.latencyThresholdMs ? `${monitor.latencyThresholdMs} ms` : 'N/A'}</dd></div>
            <div><dt>Last check</dt><dd>{timestamp(monitor.lastCheckedAt)}</dd></div>
            <div><dt>Last outcome</dt><dd>{monitor.lastResult?.outcome.replaceAll('_', ' ') ?? 'N/A'}</dd></div>
            <div><dt>Last response</dt><dd>{formatMs(monitor.lastResult?.responseTimeMs)}</dd></div><div><dt>Last HTTP status</dt><dd>{monitor.lastResult?.httpStatus ?? 'N/A'}</dd></div>
            <div><dt>Next check</dt><dd>{timestamp(monitor.nextCheckAt)}</dd></div>
          </dl>
        </section>
        <MonitorHistory id={id} />
      </>}
    </>
  )
}

function MonitorHistory({ id }) {
  const [range, setRange] = useState('24h')
  const [page, setPage] = useState(1)
  const report = useResource(`/monitors/${id}/analytics?range=${range}`, { live: true })
  const results = useResource(`/monitors/${id}/checks?range=${range}&page=${page}`, { live: true })
  const incidents = useResource(`/monitors/${id}/incidents`, { live: true })
  const metrics = report.data

  return <>
    <div className="panel-heading"><h2>Check analytics</h2><RangeSelect value={range} onChange={(value) => { setRange(value); setPage(1) }} /></div>
    <ResourceState {...report} />
    {metrics && <>
      <section className="panel page-message">
        <dl className="definition-grid">
          <div><dt>Check-based uptime</dt><dd>{formatPercent(metrics.uptime)}</dd></div>
          <div><dt>Average time</dt><dd>{formatMs(metrics.averageMs)}</dd></div><div><dt>Minimum time</dt><dd>{formatMs(metrics.minimumMs)}</dd></div>
          <div><dt>Maximum time</dt><dd>{formatMs(metrics.maximumMs)}</dd></div><div><dt>P95 time</dt><dd>{formatMs(metrics.p95Ms)}</dd></div>
          <div><dt>Total recorded checks</dt><dd>{metrics.totalChecks}</dd></div><div><dt>Valid endpoint checks</dt><dd>{metrics.successful + metrics.failed}</dd></div><div><dt>Failed checks</dt><dd>{metrics.failed}</dd></div>
        </dl><Coverage metrics={metrics} />
      </section>
      <div className="analytics-grid"><ChartPanel title="Response time" metrics={metrics} range={range} /><ChartPanel title="Uptime history" field="uptime" unit="%" metrics={metrics} range={range} /></div>
    </>}
    <section className="panel page-message"><div className="panel-heading"><h2>Check results</h2></div><ResourceState {...results} />
      {results.data && <><ChecksTable checks={results.data.checks} /><Pagination pagination={results.data.pagination} onPage={setPage} /></>}
    </section>
    <section className="panel"><div className="panel-heading"><h2>Recent incidents</h2></div><ResourceState {...incidents} />{incidents.data && <IncidentTable incidents={incidents.data.incidents} />}</section>
  </>
}
