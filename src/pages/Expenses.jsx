import { useState } from 'react'
import { api, today } from '../store'
import { useResource, useSave } from '../hooks'
import { money } from '../utils'
import SyncBanner from '../components/SyncBanner.jsx'
import Modal from '../components/Modal.jsx'
import Icon from '../components/Icon.jsx'

const cats = ['Rent', 'Electricity', 'Internet', 'Stationery', 'Salary', 'Paper/Ink', 'Other']
const blank = () => ({ date: today(), category: 'Rent', item: '', amount: '', note: '' })

export default function Expenses() {
  const sheet = useResource('expenses') // expenses sheet only
  const save = useSave()
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const monthTotal = sheet.items.filter((e) => e.date.startsWith(today().slice(0, 7))).reduce((a, e) => a + e.amount, 0)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    const row = { ...form, amount: Number(form.amount) }
    const ok = await save(form.id ? api.expenses.update(row) : api.expenses.create(row), form.id ? 'Expense updated' : 'Expense added')
    setBusy(false)
    if (ok) setForm(null)
  }

  return (
    <>
      <div className="head"><h1 className="title">Expenses & Finance</h1><button className="btn primary" onClick={() => setForm(blank())}><Icon name="plus" />Add Expense</button></div>
      <SyncBanner sheets={sheet} />
      <div className="card">
        <h3>This month: {money(monthTotal)}</h3>
        <table>
          <thead><tr><th>Actions</th><th>Date</th><th>Category</th><th>Item</th><th>Note</th><th className="r">Amount</th></tr></thead>
          <tbody>
            {sheet.items.map((e) => (
              <tr key={e.id}>
                <td className="actions">
                  <button className="btn sm" onClick={() => setForm(e)}><Icon name="edit" />Edit</button>
                  <button className="btn sm danger" aria-label="Delete" title="Delete" onClick={() => confirm('Delete this expense?') && save(api.expenses.remove(e.id), 'Expense deleted')}><Icon name="trash" /></button>
                </td>
                <td>{e.date}</td><td>{e.category}</td><td>{e.item || '—'}</td><td>{e.note}</td><td className="r">{money(e.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {sheet.items.length === 0 && <p className="muted center">No expenses</p>}
      </div>
      {form && (
        <Modal title={form.id ? 'Edit Expense' : 'Add Expense'} onClose={() => setForm(null)}>
          <form onSubmit={submit}>
            <div className="form2">
              <label>Date<input type="date" required value={form.date} onChange={set('date')} /></label>
              <label>Category<select value={form.category} onChange={set('category')}>{cats.map((c) => <option key={c}>{c}</option>)}</select></label>
            </div>
            <label>Item<input required value={form.item || ''} onChange={set('item')} placeholder="e.g. A4 paper, printer ink" /></label>
            <label>Amount (₹)<input required autoFocus type="number" min="1" value={form.amount} onChange={set('amount')} /></label>
            <label>Note<input value={form.note} onChange={set('note')} /></label>
            <button className="btn primary full" disabled={busy}>{busy ? 'Saving…' : 'Save Expense'}</button>
          </form>
        </Modal>
      )}
    </>
  )
}
