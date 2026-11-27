import { useState } from 'react'
import { ArrowLeft, ArrowUpRight, Plus, Radio } from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import { ResourceState } from '../components/AccountWorkspace.jsx'
import { formatTimestamp } from '../components/AnalyticsUi.jsx'
import { EmptyState, Status } from '../components/MonitoringUi.jsx'
import { api } from '../services/api.js'
import { useResource } from '../services/useResource.js'

export function StatusPages() {
  const records = useResource('/status-pages')
  const { state } = useLocation()

  return <>
    <div className="page-heading"><div><h1>Status pages</h1><p>Choose the services you want to share publicly.</p></div><Link className="button button-primary" to="new"><Plus size={17} /> New status page</Link></div>
    {state?.message && <p className="form-success page-message" role="status">{state.message}</p>}
    <section className="panel"><ResourceState {...records} />
      {records.data?.pages.length === 0 && <EmptyState title="No status pages">Create a page and select the monitors it should display.</EmptyState>}
      {records.data?.pages.map((page) => <div className="status-page-row" key={page.id}>
        <div><strong>{page.name}</strong><span>/status/{page.slug} · {page.published ? 'Published' : 'Draft'}</span></div>
        {page.published && <Link className="button button-secondary button-small" to={`/status/${page.slug}`}>View public page <ArrowUpRight size={14} /></Link>}
        <Link className="button button-secondary button-small" to={page.id}>Edit page</Link>
      </div>)}
    </section>
  </>
}

function StatusPageEditor({ page, monitors }) {
  const [selection, setSelection] = useState(Object.fromEntries((page?.components ?? []).filter(({ archived }) => !archived).map(({ monitorId, publicName }) => [monitorId, publicName])))
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const navigate = useNavigate()

  function toggle(monitor, selected) {
    if (selected) {
      setSelection((current) => ({ ...current, [monitor.id]: monitor.name }))
    } else {
      setSelection((current) => Object.fromEntries(Object.entries(current).filter(([id]) => id !== monitor.id)))
    }
  }

  async function save(event) {
    event.preventDefault()
    const draft = new FormData(event.currentTarget)
    const body = {
      name: draft.get('name'), description: draft.get('description'), slug: draft.get('slug'),
      published: draft.has('published'),
      components: Object.entries(selection).map(([monitorId, publicName]) => ({ monitorId, publicName })),
    }
    await submit(page ? 'PATCH' : 'POST', body, page ? 'Status page updated.' : 'Status page created.')
  }

  async function submit(method, body, message) {
    setError('')
    setPending(true)
    try {
      await api(page ? `/status-pages/${page.id}` : '/status-pages', { method, body })
      navigate('/app/status-pages', { replace: true, state: { message } })
    } catch (failure) {
      setError(failure.message)
    } finally {
      setPending(false)
    }
  }

  return <form className="panel editor-form" onSubmit={save}>
    <label>Public page title<input name="name" maxLength={100} defaultValue={page?.name} required /></label>
    <label>Address slug<input name="slug" pattern="[a-z0-9]+(-[a-z0-9]+)*" minLength={3} maxLength={64} placeholder="my-application" defaultValue={page?.slug} required /><small>Your public address will use /status/ followed by this slug.</small></label>
    <label>Description<textarea name="description" rows={3} maxLength={1000} defaultValue={page?.description} /></label>
    <fieldset className="component-picker"><legend>Public components</legend>
      {!monitors.length && <p>Add a monitor to your workspace before publishing a status page.</p>}
      {monitors.map((monitor) => {
        const selected = Object.hasOwn(selection, monitor.id)
        return <div className="component-option" key={monitor.id}>
          <label className="check-label"><input type="checkbox" checked={selected} onChange={(event) => toggle(monitor, event.target.checked)} /> {monitor.name}</label>
          {selected && <label>Public name<input value={selection[monitor.id]} onChange={(event) => setSelection({ ...selection, [monitor.id]: event.target.value })} maxLength={100} required /></label>}
        </div>
      })}
    </fieldset>
    <label className="check-label"><input type="checkbox" name="published" defaultChecked={page?.published} /> Publish this page</label>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="form-actions">
      <button className="button button-primary" disabled={pending}>{pending ? 'Saving…' : 'Save status page'}</button>
      <Link className="button button-secondary" to="/app/status-pages">Cancel</Link>
      {page && <button className="button button-danger" type="button" disabled={pending} onClick={() => {
        if (window.confirm(`Delete the status page “${page.name}”?`)) void submit('DELETE', undefined, 'Status page deleted.')
      }}>Delete page</button>}
    </div>
  </form>
}

function PageEditorData({ page }) {
  const inventory = useResource('/monitors?limit=100&sort=name')
  return <><ResourceState {...inventory} />{inventory.data && <StatusPageEditor page={page} monitors={inventory.data.monitors} />}</>
}

export function NewStatusPage() {
  return <><Link className="back-link" to="/app/status-pages"><ArrowLeft size={16} /> Status pages</Link><div className="page-heading"><h1>New status page</h1></div><PageEditorData /></>
}

export function EditStatusPage() {
  const { id } = useParams()
  const record = useResource(`/status-pages/${id}`)
  return <><Link className="back-link" to="/app/status-pages"><ArrowLeft size={16} /> Status pages</Link><div className="page-heading"><h1>Edit status page</h1></div><ResourceState {...record} />{record.data && <PageEditorData key={id} page={record.data.page} />}</>
}

function PublicHistory({ observations, name }) {
  const byDay = new Map(observations.map((point) => [point.day, point]))
  const last = new Date()
  last.setUTCHours(0, 0, 0, 0)
  const days = Array.from({ length: 14 }, (_, index) => {
    const day = new Date(last.getTime() - (13 - index) * 86_400_000).toISOString().slice(0, 10)
    const point = byDay.get(day)
    const label = point ? `${point.successful} available, ${point.failed} failed` : 'No observations'
    return { day, label, className: point ? point.failed ? 'history-down' : 'history-up' : 'history-empty' }
  })

  return <div className="history" role="img" aria-label={`${name}, recent check history. ${days.map(({ day, label }) => `${day}: ${label}`).join('; ')}`}>
    {days.map(({ day, className, label }) => <span key={day} className={className} title={`${day}: ${label}`} />)}
  </div>
}

export function PublicStatus() {
  const { slug } = useParams()
  const record = useResource(`/public/status/${encodeURIComponent(slug)}`)
  const page = record.data?.page

  return <main className="public-status">
    <Brand />
    <ResourceState {...record} />
    {page && <>
      <div className="public-title"><h1>{page.name}</h1>{page.description && <p>{page.description}</p>}</div>
      <div className={`overall${page.overallStatus === 'All Systems Operational' ? ' overall-normal' : ''}`}>
        <span className="overall-icon"><Radio size={18} /></span><div><strong>{page.overallStatus}</strong><span>Updated {formatTimestamp(page.lastUpdatedAt)}</span></div>
      </div>
      <section className="panel page-message"><div className="panel-heading"><div><h2>Services</h2><p>Recent check history by day</p></div></div>
        {page.components.length ? page.components.map((component) => <div className="public-component" key={component.id}>
          <div><strong>{component.name}</strong><Status status={component.status} /></div><PublicHistory observations={component.history} name={component.name} />
        </div>) : <EmptyState title="No services published" />}
      </section>
      <section className="panel"><div className="panel-heading"><h2>Incident history</h2></div>
        {page.incidents.length ? page.incidents.map((incident) => <div className="public-component" key={incident.id}>
          <div><strong>{incident.component}</strong><Status status={incident.status} /></div>
          <p>Detected {formatTimestamp(incident.detectedAt)}{incident.resolvedAt ? ` · Closed ${formatTimestamp(incident.resolvedAt)}` : ''}</p>
        </div>) : <EmptyState title="No incidents reported" />}
      </section>
    </>}
  </main>
}
