import { Link, Route, Routes } from 'react-router-dom'
import AccountWorkspace from './components/AccountWorkspace.jsx'
import Analytics from './pages/Analytics.jsx'
import { IncidentDetails, Incidents } from './pages/Incidents.jsx'
import Notifications from './pages/Notifications.jsx'
import Playground from './pages/Playground.jsx'
import { EditStatusPage, NewStatusPage, PublicStatus, StatusPages } from './pages/StatusPages.jsx'
import { AccountDashboard, Settings } from './pages/Account.jsx'
import { CreateMonitor, EditMonitor, MonitorDetails, Monitors } from './pages/Monitors.jsx'
import Brand from './components/Brand.jsx'
import Workspace from './components/Workspace.jsx'
import Auth from './pages/Auth.jsx'
import { DemoAnalytics, DemoDashboard, DemoIncidentDetails, DemoIncidents, DemoMonitorDetails, DemoMonitors } from './pages/Demo.jsx'
import Landing from './pages/Landing.jsx'

function PublicMessage({ title, children }) {
  return <main className="simple-page"><Brand /><h1>{title}</h1>{children}<Link className="back-link" to="/">Back to PulseOps</Link></main>
}

function Documentation() {
  return (
    <PublicMessage title="PulseOps documentation">
      <h2>Monitors</h2><p>A monitor defines an HTTP or HTTPS endpoint, a check interval, and the status codes that count as a successful response.</p>
      <h2>Incidents</h2><p>PulseOps confirms an outage after consecutive failed checks and resolves the incident after consecutive successful checks.</p>
      <h2>Check-based uptime</h2><p>Uptime is the percentage of valid checks that reported the service available. Sample metrics in the demo are separate from account data.</p>
      <Link className="button button-primary" to="/demo">Explore sample records</Link>
    </PublicMessage>
  )
}

export default function App() {
  return (
    <Routes>
      <Route index element={<Landing />} />
      <Route path="login" element={<Auth />} />
      <Route path="register" element={<Auth key="register" register />} />
      <Route path="docs" element={<Documentation />} />
      <Route path="demo" element={<Workspace demo />}>
        <Route index element={<DemoDashboard />} />
        <Route path="monitors" element={<DemoMonitors />} />
        <Route path="monitors/:id" element={<DemoMonitorDetails />} />
        <Route path="incidents" element={<DemoIncidents />} />
        <Route path="incidents/:id" element={<DemoIncidentDetails />} />
        <Route path="analytics" element={<DemoAnalytics />} />
      </Route>
      <Route path="status/:slug" element={<PublicStatus />} />
      <Route path="app" element={<AccountWorkspace />}>
        <Route index element={<AccountDashboard />} />
        <Route path="monitors" element={<Monitors />} />
        <Route path="monitors/new" element={<CreateMonitor />} />
        <Route path="monitors/:id" element={<MonitorDetails />} />
        <Route path="monitors/:id/edit" element={<EditMonitor />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="incidents" element={<Incidents />} />
        <Route path="incidents/:id" element={<IncidentDetails />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="status-pages" element={<StatusPages />} />
        <Route path="status-pages/new" element={<NewStatusPage />} />
        <Route path="status-pages/:id" element={<EditStatusPage />} />
        <Route path="playground" element={<Playground />} />
        <Route path="settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<PublicMessage title="Page not found"><p>Check the address or return to the home page.</p></PublicMessage>} />
    </Routes>
  )
}
