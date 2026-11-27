import { Link } from 'react-router-dom'
import {
  Activity, ArrowRight, ArrowUpRight, BellRing, ChartNoAxesCombined, CircleCheck,
  Globe, LayoutDashboard, ListChecks, Radio, ScanLine, TriangleAlert,
} from 'lucide-react'
import Brand from '../components/Brand.jsx'
import { TrendChart } from '../components/MonitoringUi.jsx'
import { sampleMonitors, sampleSeries } from '../data/demo.js'

const features = [
  [Activity, 'Uptime monitoring', 'Schedule HTTP and HTTPS checks and see when an endpoint stops responding.'],
  [TriangleAlert, 'Incident management', 'Track outages from the first failed observation through confirmed recovery.'],
  [ChartNoAxesCombined, 'Response time analytics', 'Spot slowdowns and compare latency and check-based uptime over time.'],
  [BellRing, 'Real-time alerting', 'Receive outage and recovery alerts and follow updates from your dashboard.'],
  [Radio, 'Public status pages', 'Share the status of selected services with customers during an incident.'],
]

const steps = [
  [Globe, 'Add an endpoint', 'Choose an endpoint, a check interval, and the response you expect.'],
  [ScanLine, 'PulseOps runs checks', 'Each check records the result and response time. Consecutive failures confirm an outage.'],
  [BellRing, 'Get notified', 'Follow the incident in your dashboard and receive an alert when the service recovers.'],
]

function DashboardPreview() {
  const totals = sampleSeries.reduce((metrics, point) => ({
    successful: metrics.successful + point.successful,
    failed: metrics.failed + point.failed,
    latency: metrics.latency + point.latency,
  }), { successful: 0, failed: 0, latency: 0 })
  const uptime = (totals.successful / (totals.successful + totals.failed) * 100).toFixed(2)
  const latency = Math.round(totals.latency / sampleSeries.length)
  return (
    <div className="preview" aria-label="Dashboard with sample records">
      <div className="preview-chrome"><span className="preview-lights"><i /><i /><i /></span><span>pulseops / overview</span><span className="preview-tag">Sample data</span></div>
      <div className="preview-body">
        <div className="preview-rail" aria-hidden="true">
          <span className="preview-logo"><Activity size={16} strokeWidth={2.5} /></span>
          <LayoutDashboard size={15} className="preview-active" />
          <Globe size={15} /><TriangleAlert size={15} /><ChartNoAxesCombined size={15} />
        </div>
        <div className="preview-panel">
          <div className="preview-heading"><strong>Overview</strong><span><i /> Service disruption</span></div>
          <div className="preview-metrics">
            <div><span>Active monitors</span><strong>{sampleMonitors.length}</strong></div>
            <div><span>Check-based uptime</span><strong>{uptime}<small>%</small></strong></div>
            <div><span>Avg. response</span><strong>{latency}<small> ms</small></strong></div>
          </div>
          <div className="preview-chart">
            <div><strong>Response time</strong><span>Last 24 hours</span></div>
            <TrendChart data={sampleSeries} compact />
          </div>
          <div className="preview-service"><Globe size={13} /><strong>API Gateway</strong><span><i /> Operational</span><small>124 ms</small></div>
          <div className="preview-service"><ListChecks size={13} /><strong>Webhook Delivery</strong><span className="preview-down"><i /> Down</span><small>208 ms</small></div>
        </div>
      </div>
    </div>
  )
}

export default function Landing() {
  return (
    <div className="landing">
      <header className="site-header">
        <nav className="site-nav site-container" aria-label="Main navigation">
          <Brand />
          <div className="site-links">
            <a href="#features">Features</a><a href="#workflow">How it works</a><Link to="/docs">Documentation</Link>
          </div>
          <div className="site-actions">
            <Link to="/login" className="sign-in-link">Sign in</Link>
            <Link to="/register" className="button button-primary button-small">Get started <ArrowRight size={15} /></Link>
          </div>
        </nav>
      </header>
      <main>
        <section className="hero">
          <div className="hero-inner site-container">
            <div className="hero-copy">
              <span className="hero-label"><span /> API monitoring &amp; incident management</span>
              <h1>Know when your services go down. <em>Before your users do.</em></h1>
              <p>Monitor your APIs, track uptime, investigate incidents and keep your users informed from a single developer-friendly platform.</p>
              <div className="hero-actions">
                <Link to="/register" className="button button-primary">Start monitoring <ArrowRight size={17} /></Link>
                <Link to="/demo" className="button button-secondary">Explore demo <ArrowUpRight size={16} /></Link>
              </div>
              <div className="hero-meta"><CircleCheck size={15} /> HTTP &amp; HTTPS endpoints <span /> Read-only demo</div>
            </div>
            <DashboardPreview />
          </div>
        </section>
        <section className="site-container features-section" id="features">
          <div className="section-heading"><h2>Track service health through every outage</h2><p>From the first check to the confirmed recovery, see what happened and when.</p></div>
          <div className="features-grid">
            {features.map(([Icon, title, description]) => (
              <article className="feature" key={title}><span><Icon size={20} /></span><h3>{title}</h3><p>{description}</p></article>
            ))}
          </div>
        </section>
        <section className="workflow-section" id="workflow">
          <div className="site-container">
            <div className="section-heading"><h2>How monitoring works</h2></div>
            <ol className="workflow-grid">
              {steps.map(([Icon, title, description]) => (
                <li key={title}><Icon size={23} /><h3>{title}</h3><p>{description}</p></li>
              ))}
            </ol>
            <Link className="button button-primary" to="/demo">Open the sample dashboard <ArrowRight size={17} /></Link>
          </div>
        </section>
      </main>
      <footer className="site-footer site-container"><Brand /><span>API uptime monitoring and incident management</span><Link to="/docs">Documentation</Link></footer>
    </div>
  )
}
