import { useCallback, useEffect, useState } from 'react'
import { NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { useProfile } from './hooks'
import Toaster from './components/Toaster.jsx'
import Icon from './components/Icon.jsx'
import Splash from './components/Splash.jsx'
import Login from './components/Login.jsx'
import Dashboard from './pages/Dashboard.jsx'
import POS from './pages/POS.jsx'
import BillHistory from './pages/BillHistory.jsx'
import Works from './pages/Works.jsx'
import CollegeForms from './pages/CollegeForms.jsx'
import Dues from './pages/Dues.jsx'
import Enquiries from './pages/Enquiries.jsx'
import Customers from './pages/Customers.jsx'
import Services from './pages/Services.jsx'
import Expenses from './pages/Expenses.jsx'
import Reports from './pages/Reports.jsx'
import Profile from './pages/Profile.jsx'

export default function App() {
  // The sidebar never calls a sheet: badges and the shop name come from whatever the open page has already loaded.
  const sel = useSelector((s) => s)
  const [splash, setSplash] = useState(true)
  const [loggedIn, setLoggedIn] = useState(() => {
    const expires = Number(localStorage.getItem('smartpos_demo_login_expires') || 0)
    return expires > Date.now() ? localStorage.getItem('smartpos_demo_login_user') || '' : ''
  })
  const logout = useCallback(() => {
    localStorage.removeItem('smartpos_demo_login_user')
    localStorage.removeItem('smartpos_demo_login_expires')
    setLoggedIn('')
  }, [])
  useEffect(() => {
    if (!loggedIn) return undefined
    const extend = () => localStorage.setItem('smartpos_demo_login_expires', String(Date.now() + 15 * 60 * 1000))
    const verify = () => { if (Number(localStorage.getItem('smartpos_demo_login_expires') || 0) <= Date.now()) logout() }
    const events = ['mousedown', 'keydown', 'touchstart', 'scroll']
    events.forEach((event) => window.addEventListener(event, extend, { passive: true }))
    const timer = window.setInterval(verify, 30000)
    return () => { events.forEach((event) => window.removeEventListener(event, extend)); window.clearInterval(timer) }
  }, [loggedIn, logout])
  const [theme, setTheme] = useState(() => localStorage.getItem('smartpos_theme') || 'light')
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('smartpos_theme', theme) }, [theme])
  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))
  const profile = useProfile()
  const [menu, setMenu] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => { setMenu(false); window.scrollTo(0, 0) }, [pathname])

  // Counts: live for every sheet the open page has loaded; the last known value (saved on this device) for the rest.
  const [saved] = useState(() => { try { return JSON.parse(localStorage.getItem('smartpos_counts') || '{}') } catch { return {} } })
  const live = {}
  const ready = (k) => sel[k].status === 'ready'
  if (ready('works')) {
    const w = sel.works.items
    live.works = w.length
    live.pendingWork = w.filter((x) => ['Pending', 'In Process'].includes(x.status)).length
    live.pendingDocs = w.filter((x) => x.docsPending && x.status !== 'Delivered').length
  }
  if (ready('bills')) {
    live.bills = sel.bills.items.length
    live.dues = sel.bills.items.filter((b) => b.total - b.paid > 0).length
  }
  if (ready('enquiries')) live.enq = sel.enquiries.items.filter((e) => !e.done).length
  if (ready('customers')) live.customers = sel.customers.items.length
  if (ready('services')) live.services = sel.services.items.length
  if (ready('expenses')) live.expenses = sel.expenses.items.length
  if (ready('collegeForms')) live.collegeForms = sel.collegeForms.items.length
  const liveKey = JSON.stringify(live)
  const counts = { ...saved, ...live }
  useEffect(() => {
    try { localStorage.setItem('smartpos_counts', JSON.stringify({ ...JSON.parse(localStorage.getItem('smartpos_counts') || '{}'), ...JSON.parse(liveKey) })) } catch {}
  }, [liveKey])

  const nav = [
    ['/', 'dashboard', 'Dashboard'],
    ['/pos', 'receipt', 'New Bill (POS)'],
    ['/history', 'history', 'Bill History', counts.bills],
    ['/college-forms', 'clipboard', 'College Form Records', counts.collegeForms],
    ['/pending-work', 'hourglass', 'Pending Work', counts.pendingWork],
    ['/pending-docs', 'file', 'Pending Documents', counts.pendingDocs],
    ['/dues', 'wallet', 'Pending Dues', counts.dues],
    ['/enquiries', 'phone', 'Enquiry List', counts.enq],
    ['/customers', 'users', 'Customers', counts.customers],
    ['/services', 'settings', 'Services & Rates', counts.services],
    ['/expenses', 'briefcase', 'Expenses & Finance', counts.expenses],
    ['/reports', 'chart', 'Reports & Export'],
    ['/profile', 'store', 'Profile & Invoice'],
  ]

  if (!loggedIn) return <Login demoOnly onSuccess={(username) => { localStorage.setItem('smartpos_demo_login_user', username); localStorage.setItem('smartpos_demo_login_expires', String(Date.now() + 15 * 60 * 1000)); setLoggedIn(username) }} />

  return (
    <div className="layout">
      {splash && <Splash onDone={() => setSplash(false)} />}
      <Toaster />
      <header className="topbar">
        <button aria-label="Open menu" onClick={() => setMenu(true)}><Icon name="menu" /></button>
        <img className="top-logo" src="/logo-light.png" alt={profile.name} />
        <button className="theme-top" aria-label="Switch light / dark mode" title="Switch light / dark mode" onClick={toggleTheme}><Icon name={theme === 'dark' ? 'sun' : 'moon'} /></button>
      </header>
      <div className={'scrim' + (menu ? ' show' : '')} onClick={() => setMenu(false)} />
      <aside className={'sidebar' + (menu ? ' open' : '')}>
        <div className="brand">
          <img src="/logo-light.png" alt={profile.name} />
          <a className="brand-phone" href={`tel:${(profile.phone || '+91 90000 00000').replace(/\s/g, '')}`}><Icon name="phone" />{profile.phone || '+91 90000 00000'}</a>
        </div>
        <nav>
          {nav.map(([to, ic, label, badge]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => 'nav' + (isActive ? ' active' : '')}>
              <Icon name={ic} /> {label}
              {badge != null && <em className={"badge" + (badge === 0 ? " zero" : "")}>{badge}</em>}
            </NavLink>
          ))}
        </nav>
        <button className="theme-btn" onClick={toggleTheme} aria-label="Switch light / dark mode">
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} /> {theme === 'dark' ? 'Light mode' : 'Dark mode'}
        </button>
        <button className="theme-btn logout-btn" onClick={logout}><Icon name="x" /> Logout</button>
      </aside>
      <main className="content">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/pos" element={<POS />} />
          <Route path="/history" element={<BillHistory />} />
          <Route path="/college-forms" element={<CollegeForms />} />
          <Route path="/pending-work" element={<Works mode="pending" title="Pending Work" />} />
          <Route path="/pending-docs" element={<Works mode="docs" title="Pending Documents" />} />
          <Route path="/dues" element={<Dues />} />
          <Route path="/enquiries" element={<Enquiries />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/services" element={<Services />} />
          <Route path="/expenses" element={<Expenses />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/profile" element={<Profile />} />
        </Routes>
      </main>
    </div>
  )
}
