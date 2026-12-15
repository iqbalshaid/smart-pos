import { Link } from 'react-router-dom'
import { useResource, useProfile } from '../hooks'
import { money } from '../utils'
import { today } from '../store'
import SyncBanner from '../components/SyncBanner.jsx'
import Icon from '../components/Icon.jsx'

// The dashboard only READS. It loads exactly the sheets whose numbers it shows (see PAGE_SHEETS.dashboard).
export default function Dashboard() {
  const bills = useResource('bills')
  const works = useResource('works')
  const customers = useResource('customers')
  const services = useResource('services')
  const expenses = useResource('expenses')
  const profile = useProfile()

  const t = today()
  const month = t.slice(0, 7)
  const sum = (a) => a.reduce((x, y) => x + y, 0)
  const payments = bills.items.flatMap((b) => b.payments)
  const todayPay = payments.filter((p) => p.date === t)
  const monthPay = payments.filter((p) => p.date.startsWith(month))
  const monthExp = sum(expenses.items.filter((e) => e.date.startsWith(month)).map((e) => e.amount))
  const monthBills = bills.items.filter((b) => b.date.startsWith(month))
  const monthProfit = sum(monthBills.map((b) => (b.total ? (b.profit * b.paid) / b.total : 0))) - monthExp
  const byMode = (m) => sum(todayPay.filter((p) => p.mode === m).map((p) => p.amt))
  const dues = sum(bills.items.map((b) => b.total - b.paid))
  const pendingWork = works.items.filter((w) => ['Pending', 'In Process'].includes(w.status))
  const pendingDocs = works.items.filter((w) => w.docsPending && w.status !== 'Delivered')
  const received = sum(bills.items.map((b) => b.paid))
  const receivable = Math.max(0, received + dues)
  const collectedPct = receivable ? Math.round((received / receivable) * 100) : 0
  const week = Array.from({ length: 7 }, (_, index) => {
    const d = new Date(`${t}T00:00:00`)
    d.setDate(d.getDate() - (6 - index))
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    return { date, label: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }), total: sum(bills.items.filter((b) => b.date === date).map((b) => b.total)) }
  })
  const weekMax = Math.max(1, ...week.map((day) => day.total))

  const top = {}
  bills.items.forEach((b) => b.items.forEach((i) => (top[i.name] = (top[i.name] || 0) + i.qty)))
  const topList = Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 5)

  const stats = [
    ["Today's Bills", bills.items.filter((b) => b.date === t).length],
    ["Today's Income", money(sum(todayPay.map((p) => p.amt)))],
    ['Total Customers', customers.items.length],
    ['Monthly Income', money(sum(monthPay.map((p) => p.amt)))],
    ['Pending Work', pendingWork.length],
    ['Pending Docs', pendingDocs.length],
    ['Pending Dues', money(dues)],
    ['Monthly Expense', money(monthExp)],
    ['Net Profit (Month)', money(monthProfit)],
    ['Active Services', services.items.length],
  ]

  return (
    <>
      <h1 className="title">Dashboard</h1>
      <SyncBanner sheets={[bills, works, customers, services, expenses]} />
      <div className="card welcome">
        <div>
          <h2>Welcome back, {profile.name}</h2>
          <p>{profile.address} · {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </div>
      </div>

      <div className="stats">
        {stats.map(([k, v]) => (
          <div className="card stat" key={k}><small>{k}</small><b>{v}</b></div>
        ))}
      </div>

      <div className="report-charts">
        <div className="card chart-card">
          <h3>Last 7 Days Billing</h3>
          <div className="bar-chart">
            {week.map((day) => <div className="bar-item" key={day.date}><b>{money(day.total)}</b><div className="bar-track"><i style={{ height: `${(day.total / weekMax) * 100}%` }} /></div><small>{day.label}</small></div>)}
          </div>
        </div>
        <div className="card chart-card">
          <h3>Payment Collection</h3>
          <div className="donut-layout">
            <div className="donut" style={{ background: `conic-gradient(#0e70ba ${collectedPct}%, #f7941d 0)` }}><div><b>{collectedPct}%</b><small>Collected</small></div></div>
            <div className="chart-legend"><span><i className="legend-collected" />Collected <b>{money(received)}</b></span><span><i className="legend-due" />Due <b>{money(dues)}</b></span></div>
          </div>
        </div>
      </div>

      <div className="grid2">
        <div>
          <div className="card">
            <h3>Quick Actions</h3>
            <div className="quick">
              <Link to="/pos"><Icon name="receipt" /><span>New Bill</span></Link>
              <Link to="/enquiries"><Icon name="phone" /><span>New Enquiry</span></Link>
              <Link to="/college-forms"><Icon name="clipboard" /><span>College Form</span></Link>
              <Link to="/expenses"><Icon name="briefcase" /><span>Add Expense</span></Link>
            </div>
          </div>
          <div className="card">
            <h3>Recent Bills <Link to="/history" className="more">View all →</Link></h3>
            {bills.items.length === 0 ? <p className="muted center">No bills generated yet</p> : (
              <table className="mini"><tbody>
                {bills.items.slice(0, 5).map((b) => (
                  <tr key={b.id}><td>{b.no}</td><td>{b.customerName || 'Walk-in'}</td><td>{b.date}</td><td className="r">{money(b.total)}</td></tr>
                ))}
              </tbody></table>
            )}
          </div>
          <div className="card">
            <h3>Recent Work Orders <Link to="/pending-work" className="more">View Pending Work →</Link></h3>
            {works.items.length === 0 ? <p className="muted center">No work orders</p> : works.items.slice(0, 4).map((w) => (
              <div className="row" key={w.id}>
                <div><b>{w.customerName} ({w.mobile})</b><br /><small className="muted">{w.service} · Due: {w.dueDate}</small></div>
                <span className={'pill ' + w.status.replace(' ', '')}>{w.status}</span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <div className="card purple">
            <h3>Today's Payment Summary</h3>
            {['Cash', 'UPI', 'Card'].map((m) => <div className="row2" key={m}><span>{m}:</span><b>{money(byMode(m))}</b></div>)}
            <div className="row2 total"><span>Total Collected:</span><b>{money(sum(todayPay.map((p) => p.amt)))}</b></div>
          </div>
          <div className="card">
            <h3><span><Icon name="trophy" />Top Services</span></h3>
            {topList.length === 0 ? <p className="muted center">No service sales recorded</p> : topList.map(([n, q]) => (
              <div className="row2" key={n}><span>{n}</span><b>{q}</b></div>
            ))}
          </div>
          <div className="card">
            <h3>Recent Customers</h3>
            {customers.items.slice(-5).reverse().map((c) => <div className="row2" key={c.id}><span>{c.name}</span><span className="muted">{c.mobile}</span></div>)}
            {customers.items.length === 0 && <p className="muted center">No customers yet</p>}
          </div>
        </div>
      </div>
    </>
  )
}
