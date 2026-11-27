import { useState } from 'react'
import { ResourceState } from '../components/AccountWorkspace.jsx'
import { formatTimestamp, Pagination } from '../components/AnalyticsUi.jsx'
import { EmptyState } from '../components/MonitoringUi.jsx'
import { api } from '../services/api.js'
import { useResource } from '../services/useResource.js'

const types = { OUTAGE: 'Outage', RECOVERY: 'Recovery', TEST: 'Test email' }

export default function Notifications() {
  const [page, setPage] = useState(1)
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const config = useResource('/notifications/preferences')
  const history = useResource(`/notifications?page=${page}`, { live: true })

  async function update(path, method, body, message) {
    setPending(true)
    setFeedback(null)
    try {
      await api(path, { method, body })
      if (method === 'PATCH') config.reload()
      else history.reload()
      setFeedback({ message })
    } catch (failure) {
      setFeedback({ error: failure.message })
    } finally {
      setPending(false)
    }
  }

  function save(event) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    void update('/notifications/preferences', 'PATCH', {
      outageAlertsEnabled: values.has('outageAlertsEnabled'),
      recoveryAlertsEnabled: values.has('recoveryAlertsEnabled'),
    }, 'Alert preferences updated.')
  }

  return <>
    <div className="page-heading"><div><h1>Notifications</h1><p>Email alert preferences and delivery history.</p></div>
      <button className="button button-secondary" disabled={pending} onClick={() => update('/notifications/test', 'POST', undefined, 'Test email queued.')}>Send test email</button>
    </div>
    {feedback && <p className={`${feedback.error ? 'form-error' : 'form-success'} page-message`} role={feedback.error ? 'alert' : 'status'}>{feedback.error || feedback.message}</p>}
    <ResourceState {...config} />
    {config.data && <form className="panel editor-form page-message" onSubmit={save}>
      <h2>Email alerts</h2>
      <label className="check-label"><input type="checkbox" name="outageAlertsEnabled" defaultChecked={config.data.preferences.outageAlertsEnabled} /> Send an email when an outage is confirmed</label>
      <label className="check-label"><input type="checkbox" name="recoveryAlertsEnabled" defaultChecked={config.data.preferences.recoveryAlertsEnabled} /> Send an email when recovery is confirmed</label>
      <button className="button button-primary" disabled={pending}>Save preferences</button>
    </form>}
    <section className="panel"><div className="panel-heading"><h2>Delivery history</h2></div><ResourceState {...history} />
      {history.data && <>
        {history.data.notifications.length ? <div className="table-scroll"><table>
          <thead><tr><th>Type</th><th>Recipient</th><th>Status</th><th>Attempts</th><th>Created</th><th>Sent</th></tr></thead>
          <tbody>{history.data.notifications.map((record) => <tr key={record.id}>
            <td>{record.synthetic ? 'Simulated ' : ''}{types[record.type]}</td><td>{record.recipient}</td>
            <td>{record.status}<small className="cell-note">{record.failureReason}</small></td><td>{record.attempts}</td>
            <td>{formatTimestamp(record.createdAt)}</td><td>{formatTimestamp(record.sentAt)}</td>
          </tr>)}</tbody>
        </table></div> : <EmptyState title="No email history" />}
        <Pagination pagination={history.data.pagination} onPage={setPage} />
      </>}
    </section>
  </>
}
