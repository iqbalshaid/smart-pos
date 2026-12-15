import { useState } from 'react'
import { api, today } from '../store'
import { useResource, useSave } from '../hooks'
import { money } from '../utils'
import { toast } from '../toast'
import SyncBanner from '../components/SyncBanner.jsx'
import Modal from '../components/Modal.jsx'

// Pending Dues reads the bills sheet and updates a bill row when a payment is collected.
export default function Dues() {
  const sheet = useResource('bills')
  const save = useSave()
  const list = sheet.items.filter((b) => b.total - b.paid > 0)
  const [sel, setSel] = useState(null)
  const [amount, setAmount] = useState('')
  const [mode, setMode] = useState('Cash')
  const [paymentDate, setPaymentDate] = useState(today())
  const [busy, setBusy] = useState(false)
  const totalDue = list.reduce((a, b) => a + b.total - b.paid, 0)

  const collect = async () => {
    const amt = Math.min(Number(amount), sel.total - sel.paid)
    if (!(amt > 0)) return toast.error('Enter a valid amount.')
    setBusy(true)
    const ok = await save(api.bills.update({ ...sel, paid: sel.paid + amt, payments: [...sel.payments, { date: paymentDate, mode, amt }] }), `Payment of ${money(amt)} collected for ${sel.no}`)
    setBusy(false)
    if (ok) setSel(null)
  }

  return (
    <>
      <h1 className="title">Pending Due Payments</h1>
      <SyncBanner sheets={sheet} />
      <div className="card">
        <h3>Total Pending: {money(totalDue)}</h3>
        <table>
          <thead><tr><th>Actions</th><th>Bill</th><th>Date</th><th>Customer</th><th className="r">Total</th><th className="r">Paid</th><th className="r">Due</th></tr></thead>
          <tbody>
            {list.map((b) => (
              <tr key={b.id}>
                <td className="actions"><button className="btn sm primary" onClick={() => { setSel(b); setAmount(b.total - b.paid); setPaymentDate(today()) }}>Collect</button></td>
                <td>{b.no}</td><td>{b.date}</td><td>{b.customerName || 'Walk-in'}<br /><small className="muted">{b.mobile}</small></td>
                <td className="r">{money(b.total)}</td><td className="r">{money(b.paid)}</td><td className="r"><b>{money(b.total - b.paid)}</b></td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.length === 0 && <p className="muted center">No pending dues</p>}
      </div>
      {sel && (
        <Modal title={`Collect due — ${sel.no}`} onClose={() => setSel(null)}>
          <label>Amount (max {money(sel.total - sel.paid)})<input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
          <label>Payment Date<input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} /></label>
          <label>Mode<select value={mode} onChange={(e) => setMode(e.target.value)}><option>Cash</option><option>UPI</option><option>Card</option></select></label>
          <button className="btn primary full" disabled={busy} onClick={collect}>{busy ? 'Saving…' : 'Save Payment'}</button>
        </Modal>
      )}
    </>
  )
}
