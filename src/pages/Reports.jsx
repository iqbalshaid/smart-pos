import { useState } from 'react'
import { useResource } from '../hooks'
import { money, downloadCSV } from '../utils'
import { today } from '../store'
import { toast } from '../toast'
import { sheetsEnabled } from '../api/driver'
import { SCHEMA } from '../api/schema'
import SyncBanner from '../components/SyncBanner.jsx'
import Icon from '../components/Icon.jsx'

// Reports only READS the bills and expenses sheets.
export default function Reports() {
  const bills = useResource('bills')
  const expenses = useResource('expenses')
  const [from, setFrom] = useState(today().slice(0, 8) + '01')
  const [to, setTo] = useState(today())
  const inR = (d) => d >= from && d <= to
  const b = bills.items.filter((x) => inR(x.date))
  const e = expenses.items.filter((x) => inR(x.date))
  const sales = b.reduce((a, x) => a + x.total, 0)
  const collected = b.reduce((a, x) => a + x.paid, 0)
  const gross = b.reduce((a, x) => a + x.profit, 0)
  const exp = e.reduce((a, x) => a + x.amount, 0)
  const due = Math.max(0, sales - collected)
  const net = gross - exp
  const bars = [['Sales', sales], ['Collected', collected], ['Gross Profit', gross], ['Expenses', exp], ['Net Profit', Math.max(0, net)]]
  const maxBar = Math.max(1, ...bars.map(([, value]) => value))
  const collectedPercent = sales > 0 ? Math.round((collected / sales) * 100) : 0

  // Backup / restore of the on-device copy (only meaningful until the Google Sheet is connected)
  const backup = () => {
    const data = {}
    Object.keys(SCHEMA).forEach((r) => { data[r] = JSON.parse(localStorage.getItem(`smartpos_sheet_${r}`) || '[]') })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
    a.download = `smartpos-backup-${today()}.json`
    a.click()
  }
  const restore = (ev) => {
    const file = ev.target.files[0]
    if (!file) return
    const r = new FileReader()
    r.onload = () => {
      try {
        const data = JSON.parse(r.result)
        Object.keys(SCHEMA).forEach((k) => data[k] && localStorage.setItem(`smartpos_sheet_${k}`, JSON.stringify(data[k])))
        location.reload()
      } catch { toast.error('Invalid backup file') }
    }
    r.readAsText(file)
  }

  return (
    <>
      <h1 className="title">Reports & Export</h1>
      <SyncBanner sheets={[bills, expenses]} />
      <div className="card toolbar">
        <label>From <input type="date" value={from} onChange={(x) => setFrom(x.target.value)} /></label>
        <label>To <input type="date" value={to} onChange={(x) => setTo(x.target.value)} /></label>
      </div>
      <div className="stats">
        {[['Bills', b.length], ['Total Sales', money(sales)], ['Collected', money(collected)], ['Gross Profit', money(gross)], ['Expenses', money(exp)], ['Net Profit', money(net)]].map(([k, v]) => (
          <div className="card stat" key={k}><small>{k}</small><b>{v}</b></div>
        ))}
      </div>
      <div className="report-charts">
        <div className="card chart-card">
          <h3>Financial Overview</h3>
          <div className="bar-chart">
            {bars.map(([label, value]) => <div className="bar-item" key={label}>
              <div className="bar-track"><i style={{ height: `${Math.max(value > 0 ? 8 : 0, (value / maxBar) * 100)}%` }} title={`${label}: ${money(value)}`} /></div>
              <small>{label}</small><b>{money(value)}</b>
            </div>)}
          </div>
        </div>
        <div className="card chart-card">
          <h3>Payment Collection</h3>
          <div className="donut-layout">
            <div className="donut" style={{ background: `conic-gradient(#0e70ba 0 ${collectedPercent}%, #f7941d ${collectedPercent}% 100%)` }}><div><b>{collectedPercent}%</b><small>Collected</small></div></div>
            <div className="chart-legend"><span><i className="legend-collected" />Collected <b>{money(collected)}</b></span><span><i className="legend-due" />Pending Due <b>{money(due)}</b></span></div>
          </div>
        </div>
      </div>
      <div className="card toolbar">
        <button className="btn primary" onClick={() => downloadCSV('bills.csv', [['Bill No', 'Date', 'Customer', 'Mobile', 'Total', 'Paid', 'Due', 'Profit'], ...b.map((x) => [x.no, x.date, x.customerName, x.mobile, x.total, x.paid, x.total - x.paid, x.profit.toFixed(2)])])}><Icon name="download" />Export Bills (CSV)</button>
        <button className="btn" onClick={() => downloadCSV('expenses.csv', [['Date', 'Category', 'Item', 'Note', 'Amount'], ...e.map((x) => [x.date, x.category, x.item || '', x.note, x.amount])])}><Icon name="download" />Export Expenses (CSV)</button>
        {!sheetsEnabled && <>
          <span className="spacer" />
          <button className="btn" onClick={backup}><Icon name="drive" />Backup local data</button>
          <label className="btn"><Icon name="upload" />Restore backup<input type="file" accept=".json" hidden onChange={restore} /></label>
        </>}
      </div>
    </>
  )
}
