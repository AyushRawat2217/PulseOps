import { useState } from 'react'
import { ArrowLeft, ArrowRight, ChartNoAxesCombined, Clock3, Globe, Search, TriangleAlert } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { EmptyState, History, Status, SummaryMetrics, TrendChart } from '../components/MonitoringUi.jsx'
import { demoRanges, sampleIncidents, sampleMonitors } from '../data/demo.js'

const rangeOptions = demoRanges.map(({ key, label }) => <option value={key} key={key}>{label}</option>)

function RangeSelect({ value, onChange }) {
  return <label className="inline-control"><span className="sr-only">Date range</span><Clock3 size={16} /><select value={value} onChange={(event) => onChange(event.target.value)}>{rangeOptions}</select></label>
}

function MonitorTable({ monitors, compact = false }) {
  return (
    <div className="table-scroll">
      <table>
        <thead><tr><th>Monitor</th><th>Status</th><th>Interval</th><th>Response</th><th>Uptime</th><th>{compact ? 'Recent checks' : 'Last checked'}</th></tr></thead>
        <tbody>
          {monitors.map((monitor) => (
            <tr key={monitor.id}>
              <td><Link className="table-name" to={`/demo/monitors/${monitor.id}`}><span className="table-icon"><Globe size={16} /></span><span><strong>{monitor.name}</strong><small>{monitor.url}</small></span></Link></td>
              <td><Status status={monitor.status} /></td><td>{monitor.intervalSeconds / 60} min</td><td>{monitor.latency} ms</td><td>{monitor.uptime.toFixed(2)}%</td>
              <td>{compact ? <History status={monitor.status} name={monitor.name} /> : monitor.lastCheck}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function DemoDashboard() {
  const [range, setRange] = useState('24h')
  const { series, label } = demoRanges.find(({ key }) => key === range)

  return (
    <>
      <div className="page-heading"><div><h1>Overview</h1><p>Service health and recent monitoring activity.</p></div><RangeSelect value={range} onChange={setRange} /></div>
      <div className="overall"><span className="overall-icon"><TriangleAlert size={18} /></span><div><strong>Service disruption</strong><span>Webhook Delivery is down.</span></div><Link to="/demo/incidents/webhook-outage">View incident <ArrowRight size={16} /></Link></div>
      <SummaryMetrics monitors={sampleMonitors} series={series} incidents={sampleIncidents} />
      <div className="dashboard-grid">
        <section className="panel"><div className="panel-heading"><div><h2>Response time</h2><p>{label} · Average across sample checks</p></div><ChartNoAxesCombined size={19} /></div><TrendChart data={series} /></section>
        <section className="panel activity-panel"><div className="panel-heading"><div><h2>Recent activity</h2><p>Monitor outages and recoveries</p></div></div>
          {sampleIncidents.map((incident) => (
            <Link className="activity-item" key={incident.id} to={`/demo/incidents/${incident.id}`}>
              <Status status={incident.status} /><strong>{incident.title}</strong><small>{incident.time}</small>
            </Link>
          ))}
          <Link className="panel-link" to="/demo/incidents">View all incidents <ArrowRight size={15} /></Link>
        </section>
      </div>
      <section className="panel monitor-panel"><div className="panel-heading"><div><h2>Monitors</h2><p>Current status and recent uptime</p></div><Link className="panel-link" to="/demo/monitors">View all monitors <ArrowRight size={15} /></Link></div><MonitorTable monitors={sampleMonitors} compact /></section>
    </>
  )
}

export function DemoMonitors() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [sort, setSort] = useState('name')
  const monitors = sampleMonitors.filter((monitor) => (!status || monitor.status === status) && monitor.name.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((first, second) => sort === 'response' ? second.latency - first.latency : first.name.localeCompare(second.name))

  return (
    <>
      <div className="page-heading"><div><h1>Monitors</h1><p>Sample HTTP and HTTPS endpoints and their latest observations.</p></div></div>
      <section className="panel">
        <div className="filter-row">
          <label className="inline-control"><Search size={16} /><span className="sr-only">Search monitors</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search monitors" /></label>
          <label className="inline-control"><span className="sr-only">Monitor status</span><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option value="UP">Operational</option><option value="DEGRADED">Degraded</option><option value="DOWN">Down</option></select></label>
          <label className="inline-control"><span className="sr-only">Sort monitors</span><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="name">Sort by name</option><option value="response">Slowest response</option></select></label>
        </div>
        {monitors.length ? <MonitorTable monitors={monitors} /> : <EmptyState title="No matching monitors">Try a different name or status.</EmptyState>}
      </section>
    </>
  )
}

export function DemoMonitorDetails() {
  const { id } = useParams()
  const monitor = sampleMonitors.find((item) => item.id === id)

  return (
    <>
      <Link className="back-link" to="/demo/monitors"><ArrowLeft size={16} /> Monitors</Link>
      {!monitor ? <EmptyState title="Sample monitor not found" /> : <>
        <div className="page-heading"><div><h1>{monitor.name}</h1><p>{monitor.url}</p></div><Status status={monitor.status} /></div>
        <section className="panel detail-panel"><div className="panel-heading"><div><h2>Monitoring details</h2><p>Recent sample observations</p></div></div>
          <History status={monitor.status} name={monitor.name} />
          <dl className="definition-grid">
            <div><dt>Check interval</dt><dd>{monitor.intervalSeconds} seconds</dd></div><div><dt>Last response</dt><dd>{monitor.latency} ms</dd></div><div><dt>Check-based uptime</dt><dd>{monitor.uptime.toFixed(2)}%</dd></div>
            <div><dt>Last checked</dt><dd>{monitor.lastCheck}</dd></div><div><dt>Next scheduled check</dt><dd>{monitor.nextCheck}</dd></div>
          </dl>
        </section>
      </>}
    </>
  )
}

export function DemoIncidents() {
  const [status, setStatus] = useState('')
  const incidents = sampleIncidents.filter((incident) => !status || status === incident.status)

  return (
    <>
      <div className="page-heading"><div><h1>Incidents</h1><p>Sample outages and confirmed recoveries.</p></div><label className="inline-control"><span className="sr-only">Incident status</span><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option value="OPEN">Open</option><option value="RESOLVED">Resolved</option></select></label></div>
      <section className="panel">
        <div className="table-scroll"><table><thead><tr><th>Incident</th><th>Monitor</th><th>Status</th><th>Detected</th><th>Duration</th></tr></thead><tbody>
          {incidents.map((incident) => <tr key={incident.id}><td><Link className="table-name" to={`/demo/incidents/${incident.id}`}><strong>{incident.title}</strong></Link></td><td>{incident.monitor}</td><td><Status status={incident.status} /></td><td>{incident.time}</td><td>{incident.duration}</td></tr>)}
        </tbody></table></div>
      </section>
    </>
  )
}

export function DemoIncidentDetails() {
  const { id } = useParams()
  const incident = sampleIncidents.find((item) => item.id === id)

  return (
    <>
      <Link className="back-link" to="/demo/incidents"><ArrowLeft size={16} /> Incidents</Link>
      {!incident ? <EmptyState title="Sample incident not found" /> : <>
        <div className="page-heading"><div><h1>{incident.title}</h1><p>{incident.monitor}</p></div><Status status={incident.status} /></div>
        <section className="panel detail-panel"><div className="panel-heading"><div><h2>Timeline</h2><p>{incident.reason}</p></div></div>
          <dl className="definition-grid"><div><dt>Detected</dt><dd>{incident.time}</dd></div><div><dt>Duration</dt><dd>{incident.duration}</dd></div></dl>
        </section>
      </>}
    </>
  )
}

export function DemoAnalytics() {
  const [range, setRange] = useState('24h')
  const { series } = demoRanges.find(({ key }) => key === range)
  const charts = [
    ['Response time', 'latency', 'ms'], ['Check-based uptime', 'uptime', '%'],
    ['Successful checks', 'successful', ''], ['Failed checks', 'failed', ''], ['Incident frequency', 'incidents', ''],
  ]

  return (
    <>
      <div className="page-heading"><div><h1>Analytics</h1><p>Latency, recorded checks, and incident frequency.</p></div><RangeSelect value={range} onChange={setRange} /></div>
      <div className="analytics-grid">
        {charts.map(([title, field, unit]) => <section className="panel" key={field}><div className="panel-heading"><h2>{title}</h2></div><TrendChart data={series} field={field} unit={unit} /></section>)}
      </div>
    </>
  )
}
