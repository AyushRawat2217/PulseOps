import { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { ResourceState } from '../components/AccountWorkspace.jsx'
import { formatTimestamp, Pagination } from '../components/AnalyticsUi.jsx'
import { EmptyState, Status } from '../components/MonitoringUi.jsx'
import { api } from '../services/api.js'
import { useResource } from '../services/useResource.js'

const duration = (seconds) => seconds == null ? 'Ongoing' : seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`

export function IncidentTable({ incidents, synthetic = false }) {
  if (!incidents.length) return <EmptyState title="No incidents found" />

  return <div className="table-scroll"><table>
    <thead><tr><th>Incident</th><th>Monitor</th><th>Status</th><th>Detected</th><th>Duration</th></tr></thead>
    <tbody>{incidents.map((incident) => <tr key={incident.id}>
      <td>{synthetic ? incident.title : <Link className="table-name" to={`/app/incidents/${incident.id}`}><strong>{incident.title}</strong></Link>}</td>
      <td>{incident.monitorName}</td><td><Status status={incident.status} /></td><td>{formatTimestamp(incident.detectedAt)}</td><td>{duration(incident.durationSeconds)}</td>
    </tr>)}</tbody>
  </table></div>
}

export function Incidents() {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const list = useResource(`/incidents?page=${page}${status ? `&status=${status}` : ''}`, { live: true })

  return <>
    <div className="page-heading"><div><h1>Incidents</h1><p>Confirmed monitor outages and their resolution history.</p></div>
      <label className="inline-control"><span className="sr-only">Filter incident status</span><select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}>
        <option value="">All statuses</option><option value="OPEN">Open</option><option value="ACKNOWLEDGED">Acknowledged</option><option value="RESOLVED">Resolved</option>
      </select></label>
    </div>
    <section className="panel"><ResourceState {...list} />{list.data && <>
      <IncidentTable incidents={list.data.incidents} /><Pagination pagination={list.data.pagination} onPage={setPage} />
    </>}</section>
  </>
}

export function IncidentDetails() {
  const { id } = useParams()
  const record = useResource(`/incidents/${id}`, { live: true })
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function update(action, form) {
    setPending(true)
    setError('')
    setMessage('')
    try {
      await api(`/incidents/${id}/${action}`, { method: 'POST', ...(form && { body: Object.fromEntries(new FormData(form)) }) })
      form?.reset()
      setMessage(action === 'notes' ? 'Note added.' : 'Incident acknowledged.')
      record.reload()
    } catch (failure) {
      setError(failure.message)
    } finally {
      setPending(false)
    }
  }

  const { incident, timeline } = record.data ?? {}
  return <>
    <Link className="back-link" to="/app/incidents"><ArrowLeft size={16} /> Incidents</Link>
    <ResourceState {...record} />
    {incident && <>
      <div className="page-heading"><div><h1>{incident.title}</h1><p>{incident.monitorName}</p></div><Status status={incident.status} /></div>
      {incident.status === 'OPEN' && <button className="button button-primary page-message" onClick={() => update('acknowledge')} disabled={pending}>Acknowledge incident</button>}
      {error && <p className="form-error page-message" role="alert">{error}</p>}
      {message && <p className="form-success page-message" role="status">{message}</p>}
      <section className="panel page-message">
        <div className="panel-heading"><div><h2>Incident details</h2><p>{incident.failureReason}</p></div></div>
        <dl className="definition-grid">
          <div><dt>First observed failure</dt><dd>{formatTimestamp(incident.firstFailureAt)}</dd></div>
          <div><dt>Detected</dt><dd>{formatTimestamp(incident.detectedAt)}</dd></div>
          <div><dt>Resolved</dt><dd>{formatTimestamp(incident.resolvedAt)}</dd></div>
          <div><dt>Duration</dt><dd>{duration(incident.durationSeconds)}</dd></div>
          {incident.resolutionReason && <div><dt>Resolution</dt><dd>{incident.resolutionReason === 'RECOVERED' ? 'Service recovered' : 'Monitor archived'}</dd></div>}
        </dl>
      </section>
      <section className="panel page-message">
        <div className="panel-heading"><h2>Timeline</h2></div>
        <ol className="timeline">{timeline.map((event) => <li key={event.id}><time dateTime={event.createdAt}>{formatTimestamp(event.createdAt)}</time><p>{event.message}</p></li>)}</ol>
      </section>
      <form className="panel editor-form" onSubmit={(event) => { event.preventDefault(); void update('notes', event.currentTarget) }}>
        <label>Internal note<textarea name="message" rows={3} maxLength={2000} required /></label>
        <button className="button button-primary" disabled={pending}>Add note</button>
      </form>
    </>}
  </>
}
