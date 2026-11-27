import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowUpRight, Bell, ChartNoAxesCombined, ChevronLeft, Globe, LayoutDashboard, Menu, Radio, Settings, TestTube, TriangleAlert, X } from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import Brand from './Brand.jsx'

const navigation = [
  [LayoutDashboard, '', 'Overview'],
  [Globe, 'monitors', 'Monitors'],
  [TriangleAlert, 'incidents', 'Incidents'],
  [ChartNoAxesCombined, 'analytics', 'Analytics'],
]

export default function Workspace({ demo = false, user, onLogout, error, onUserUpdate, playgroundEnabled }) {
  const [collapsed, setCollapsed] = useState(false)
  const [open, setOpen] = useState(false)
  const menuButton = useRef(null)
  const closeButton = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    closeButton.current?.focus()
    function closeOnEscape(event) {
      if (event.key === 'Escape') {
        setOpen(false)
        menuButton.current?.focus()
      }
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [open])

  const base = demo ? '/demo' : '/app'
  const profileName = demo ? 'Demo workspace' : user.name
  const initials = demo ? 'PO' : user.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

  const links = demo ? navigation : [
    ...navigation, [Bell, 'notifications', 'Notifications'], [Radio, 'status-pages', 'Status pages'],
    ...(playgroundEnabled ? [[TestTube, 'playground', 'Playground']] : []),
    [Settings, 'settings', 'Settings'],
  ]

  return (
    <div className={`workspace${collapsed ? ' workspace-collapsed' : ''}`}>
      {open && <button className="mobile-backdrop" aria-label="Close navigation" onClick={() => setOpen(false)} />}
      <aside id="workspace-nav" className={`sidebar${open ? ' sidebar-open' : ''}`}>
        <div className="sidebar-brand"><Brand compact={collapsed && !open} /><button className="icon-button mobile-close" ref={closeButton} aria-label="Close navigation" onClick={() => { setOpen(false); menuButton.current?.focus() }}><X size={20} /></button></div>
        <nav aria-label="Workspace navigation">
          {links.map(([Icon, path, label]) => (
            <NavLink to={path ? `${base}/${path}` : base} end={!path} title={label} key={label} onClick={() => setOpen(false)}>
              <Icon size={19} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Link to="/" title="Back to website"><ArrowLeft size={17} /><span>Back to website</span></Link>
          <button type="button" className="collapse-button" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed} aria-controls="workspace-nav" title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setCollapsed(!collapsed)}><ChevronLeft size={17} /><span>Collapse sidebar</span></button>
        </div>
      </aside>
      <div className="workspace-main">
        <header className="workspace-header">
          <div><button className="icon-button mobile-menu" ref={menuButton} aria-label="Open navigation" aria-expanded={open} aria-controls="workspace-nav" onClick={() => setOpen(true)}><Menu size={22} /></button><span className="workspace-name">Workspace <span>/</span> {demo ? 'Demo' : 'PulseOps'}</span></div>
          <div className="workspace-profile">
            <span className="avatar">{initials}</span><span>{profileName}</span>
            {demo ? <Link className="button button-secondary button-small" to="/register">Create account <ArrowUpRight size={15} /></Link> : <button className="button button-secondary button-small" onClick={onLogout}>Sign out</button>}
          </div>
        </header>
        <main className="workspace-content">
          {demo && <div className="demo-banner"><span>Read-only demo</span><p>Sample records show how PulseOps presents monitor health and incidents.</p></div>}
          {error && <p className="form-error page-message" role="alert">{error}</p>}
          <Outlet context={{ user, onUserUpdate, playgroundEnabled }} />
        </main>
      </div>
    </div>
  )
}
