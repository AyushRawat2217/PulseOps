import { useState } from 'react'
import { ResourceState } from '../components/AccountWorkspace.jsx'
import { ChartPanel, Coverage, formatMs, formatPercent, RangeSelect } from '../components/AnalyticsUi.jsx'
import { useResource } from '../services/useResource.js'

export default function Analytics() {
  const [range, setRange] = useState('24h')
  const report = useResource(`/analytics/overview?range=${range}`, { live: true })
  const metrics = report.data
  const charts = [
    ['Response time', 'latency', 'ms'], ['Check-based uptime', 'uptime', '%'],
    ['Successful checks', 'successful', ''], ['Failed checks', 'failed', ''], ['Incident frequency', 'incidents', ''],
  ]

  return <>
    <div className="page-heading"><div><h1>Analytics</h1><p>Availability, response times, and incident trends across your monitored endpoints.</p></div><RangeSelect value={range} onChange={setRange} /></div>
    <ResourceState {...report} />
    {metrics && <>
      <section className="panel page-message">
        <dl className="definition-grid">
          <div><dt>Check-based uptime</dt><dd>{formatPercent(metrics.uptime)}</dd></div>
          <div><dt>Average response</dt><dd>{formatMs(metrics.averageMs)}</dd></div>
          <div><dt>P95 response</dt><dd>{formatMs(metrics.p95Ms)}</dd></div>
          <div><dt>Successful checks</dt><dd>{metrics.successful}</dd></div>
          <div><dt>Failed checks</dt><dd>{metrics.failed}</dd></div>
          <div><dt>Incidents detected</dt><dd>{metrics.incidents.total}</dd></div>
          <div><dt>Mean detection time</dt><dd>{metrics.incidents.meanDetectSeconds == null ? 'N/A' : `${Math.round(metrics.incidents.meanDetectSeconds)} s`}</dd></div>
          <div><dt>Mean recovery time</dt><dd>{metrics.incidents.meanResolveSeconds == null ? 'N/A' : `${Math.round(metrics.incidents.meanResolveSeconds)} s`}</dd></div>
        </dl><Coverage metrics={metrics} />
      </section>
      <div className="analytics-grid">{charts.map(([title, field, unit]) => <ChartPanel key={field} title={title} field={field} unit={unit} metrics={metrics} range={range} />)}</div>
    </>}
  </>
}
