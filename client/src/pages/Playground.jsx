import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { ResourceState } from '../components/AccountWorkspace.jsx'
import { ChecksTable, formatTimestamp } from '../components/AnalyticsUi.jsx'
import { EmptyState, Status } from '../components/MonitoringUi.jsx'
import { api } from '../services/api.js'
import { useResource } from '../services/useResource.js'
import { IncidentTable } from './Incidents.jsx'

const scenarios = {
  HEALTHY: 'Healthy endpoint', SLOW: 'Slow endpoint', HTTP_500: 'HTTP 500 failure', HTTP_503: 'HTTP 503 failure',
  TIMEOUT: 'Request timeout', TEMPORARY_OUTAGE: 'Temporary outage (90 seconds)', RECOVERED: 'Service recovery',
}

function Fixture() {
  const resource = useResource('/playground', { live: true })
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)
  const monitor = resource.data?.monitor

  async function change(path, method, body, message) {
    setBusy(true)
    setNotice(null)
    try {
      await api(path, { method, body })
      setNotice({ message })
      resource.reload()
    } catch (error) {
      setNotice({ error: error.message })
    } finally {
      setBusy(false)
    }
  }

  return <>
    <div className="demo-banner"><span>Simulated checks</span><p>These observations exercise the scheduler, worker, incident detection and alerts. They are excluded from endpoint analytics.</p></div>
    <ResourceState {...resource} />
    {notice && <p className={`${notice.error ? 'form-error' : 'form-success'} page-message`} role={notice.error ? 'alert' : 'status'}>{notice.error || notice.message}</p>}
    {resource.data && (monitor ? <>
      <section className="panel page-message">
        <div className="panel-heading"><div><h2>Playground endpoint</h2><p>Checks run every 30 seconds. Outages and recoveries each require two consecutive observations.</p></div><Status status={monitor.status} /></div>
        <dl className="definition-grid"><div><dt>Last check</dt><dd>{formatTimestamp(monitor.lastCheckedAt)}</dd></div><div><dt>Next check</dt><dd>{formatTimestamp(monitor.nextCheckAt)}</dd></div></dl>
        <div className="filter-row">
          <label className="inline-control"><span className="sr-only">Simulated scenario</span><select value={monitor.scenario} disabled={busy} onChange={(event) => change('/playground', 'PATCH', { scenario: event.target.value }, 'Scenario changed. A check is due now.')}>
            {Object.entries(scenarios).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select></label>
          <button className="button button-secondary button-small" disabled={busy} onClick={() => change('/playground/check', 'POST', undefined, 'Simulated check queued.')}>Run check</button>
          <button className="button button-primary button-small" disabled={busy || monitor.scenario === 'RECOVERED'} onClick={() => change('/playground', 'PATCH', { scenario: 'RECOVERED' }, 'Recovery scenario selected.')}>Simulate recovery</button>
        </div>
      </section>
      <section className="panel page-message"><div className="panel-heading"><h2>Simulated check results</h2></div><ChecksTable checks={resource.data.checks} /></section>
      <section className="panel"><div className="panel-heading"><h2>Simulated incidents</h2></div><IncidentTable incidents={resource.data.incidents} synthetic /></section>
    </> : <section className="panel playground-empty"><EmptyState title="No playground fixture">Start a fixture to see deterministic checks in your workspace.</EmptyState>
      <button className="button button-primary" disabled={busy} onClick={() => change('/playground', 'POST', undefined, 'Playground fixture scheduled.')}>Start playground</button>
    </section>)}
  </>
}

export default function Playground() {
  const { playgroundEnabled } = useOutletContext()
  return <>
    <div className="page-heading"><div><h1>Developer playground</h1><p>Simulate a healthy service, an outage, and a recovery.</p></div></div>
    {playgroundEnabled ? <Fixture /> : <section className="panel"><EmptyState title="Playground unavailable" /></section>}
  </>
}
