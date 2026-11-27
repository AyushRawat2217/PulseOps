import { useState } from 'react'
import { ArrowDownRight, ArrowUpRight, Clock3, Globe, Plus, Radio, TriangleAlert } from 'lucide-react'
import { Link, useOutletContext } from 'react-router-dom'
import { ResourceState } from '../components/AccountWorkspace.jsx'
import { ChartPanel, Coverage, formatMs, formatPercent, formatTimestamp, RangeSelect } from '../components/AnalyticsUi.jsx'
import { CheckHistory, EmptyState, Metric, Status } from '../components/MonitoringUi.jsx'
import { api } from '../services/api.js'
import { useResource } from '../services/useResource.js'

export function AccountDashboard() {
  const [range, setRange] = useState('24h')
  const summary = useResource(`/dashboard/summary?range=${range}`, { live: true })
  const history = useResource('/dashboard/activity', { live: true })
  const inventory = useResource('/monitors?limit=5', { live: true })
  const { counts, metrics } = summary.data ?? {}
  const systemText = !counts?.active ? 'No active monitors' : counts.down ? 'Service disruption' :
    counts.degraded ? 'Partial service degradation' : counts.active === counts.operational ? 'All systems operational' : 'Awaiting checks'
  const activityLabels = { MONITOR_CREATED: 'Monitor created', OUTAGE: 'Outage detected', RECOVERY: 'Service recovered', INCIDENT_CLOSED: 'Incident closed' }

  return (
    <>
      <div className="page-heading"><div><h1>Overview</h1><p>Monitor health in your workspace.</p></div>
        <div className="page-actions"><RangeSelect value={range} onChange={setRange} /><Link className="button button-primary" to="/app/monitors/new"><Plus size={17} /> New monitor</Link></div>
      </div>
      <ResourceState {...summary} />
      {counts && <>
        <div className={`overall${counts.down || counts.degraded ? '' : ' overall-normal'}`}><span className="overall-icon"><Radio size={18} /></span><strong>{systemText}</strong></div>
        <div className="metric-grid">
          <Metric label="Active monitors" value={counts.active} icon={Globe} />
          <Metric label="Operational" value={counts.operational} icon={ArrowUpRight} />
          <Metric label="Down" value={counts.down} icon={ArrowDownRight} tone="red" />
          <Metric label="Check-based uptime" value={formatPercent(metrics.uptime)} icon={Radio} />
          <Metric label="Avg. response" value={formatMs(metrics.averageMs)} icon={Clock3} />
          <Metric label="Open incidents" value={metrics.incidents.open} icon={TriangleAlert} tone="amber" />
        </div>
        <div className="dashboard-grid">
          <ChartPanel title="Response time" metrics={metrics} range={range} />
          <section className="panel"><div className="panel-heading"><h2>Recent activity</h2></div><ResourceState {...history} />
            {history.data?.activity.length === 0 && <EmptyState title="No recent activity" />}
            {history.data?.activity.slice(0, 4).map((event) => <div className="activity-item" key={`${event.type}-${event.monitorId}-${event.occurredAt}`}>
              <strong>{activityLabels[event.type]}</strong><span>{event.monitorName}</span><small>{formatTimestamp(event.occurredAt)}</small>
            </div>)}
          </section>
        </div>
        <section className="panel page-message"><Coverage metrics={metrics} /></section>
        <section className="panel"><div className="panel-heading"><h2>Monitors</h2><Link className="panel-link" to="/app/monitors">View monitors</Link></div><ResourceState {...inventory} />
          {inventory.data?.monitors.length === 0 && <EmptyState title="No monitors yet">Add an endpoint to start collecting observations.</EmptyState>}
          {inventory.data?.monitors.map((monitor) => <Link className="monitor-overview" key={monitor.id} to={`/app/monitors/${monitor.id}`}>
            <div><strong>{monitor.name}</strong><small className="cell-note">Checked {formatTimestamp(monitor.lastCheckedAt)}</small></div><Status status={monitor.status} /><span>{formatMs(monitor.responseTimeMs)}</span><span>{formatPercent(monitor.uptime)}</span><span>Next {formatTimestamp(monitor.nextCheckAt)}</span><CheckHistory outcomes={monitor.history} name={monitor.name} />
          </Link>)}
        </section>
        <div className="report-grid">
          <ChartPanel title="Check-based uptime" metrics={metrics} range={range} field="uptime" unit="%" />
          <ChartPanel title="Successful vs. failed checks" metrics={metrics} range={range} field="successful" comparisonField="failed" unit="" />
          <ChartPanel title="Incident frequency" metrics={metrics} range={range} field="incidents" unit="" />
        </div>
      </>}
    </>
  )
}

function SettingsForm({ path, children, button, onSuccess }) {
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    setError('')
    setMessage('')
    setPending(true)
    try {
      const { user } = await api(path, { method: 'PATCH', body: Object.fromEntries(new FormData(form)) })
      onSuccess(user)
      if (path.endsWith('/password')) form.reset()
      setMessage('Changes saved.')
    } catch (failure) {
      setError(failure.message)
    } finally {
      setPending(false)
    }
  }

  return <form className="panel editor-form" onSubmit={submit}>{children}
    {error && <p className="form-error" role="alert">{error}</p>}
    {message && <p className="form-success" role="status">{message}</p>}
    <button className="button button-primary" disabled={pending}>{pending ? 'Saving…' : button}</button>
  </form>
}

export function Settings() {
  const { user, onUserUpdate } = useOutletContext()
  return (
    <>
      <div className="page-heading"><div><h1>Settings</h1><p>Manage your profile and password.</p></div></div>
      <div className="analytics-grid">
        <SettingsForm path="/auth/profile" button="Save profile" onSuccess={onUserUpdate}>
          <h2>Profile</h2><label>Full name<input name="name" defaultValue={user.name} autoComplete="name" maxLength={100} required /></label>
          <label>Email<input name="email" type="email" defaultValue={user.email} autoComplete="email" maxLength={254} required /></label>
        </SettingsForm>
        <SettingsForm path="/auth/password" button="Change password" onSuccess={onUserUpdate}>
          <h2>Password</h2><label>Current password<input name="currentPassword" type="password" autoComplete="current-password" required /></label>
          <label>New password<input name="password" type="password" autoComplete="new-password" minLength={12} required /><small>Use at least 12 characters.</small></label>
        </SettingsForm>
      </div>
    </>
  )
}
