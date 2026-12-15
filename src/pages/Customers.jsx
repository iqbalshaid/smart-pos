import { useState } from 'react'
import { api, today } from '../store'
import { useResource, useSave } from '../hooks'
import { toast } from '../toast'
import SyncBanner from '../components/SyncBanner.jsx'
import Modal from '../components/Modal.jsx'
import Icon from '../components/Icon.jsx'

const blank = { name: '', mobile: '', address: '' }

export default function Customers() {
  const sheet = useResource('customers') // this page talks to the customers sheet only
  const save = useSave()
  const [q, setQ] = useState('')
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)
  const list = sheet.items.filter((c) => (c.name + c.mobile).toLowerCase().includes(q.toLowerCase()))

  const submit = async (e) => {
    e.preventDefault()
    if (sheet.items.some((c) => c.mobile === form.mobile && c.id !== form.id)) return toast.error('A customer with this mobile number already exists.')
    setBusy(true)
    const ok = await save(form.id ? api.customers.update(form) : api.customers.create({ ...form, createdAt: today() }), form.id ? 'Customer updated' : 'Customer added')
    setBusy(false)
    if (ok) setForm(null)
  }

  return (
    <>
      <div className="head"><h1 className="title">Customers</h1><button className="btn primary" onClick={() => setForm(blank)}><Icon name="plus" />Add Customer</button></div>
      <SyncBanner sheets={sheet} />
      <div className="card">
        <input className="search" placeholder="Search customers…" value={q} onChange={(e) => setQ(e.target.value)} />
        <table>
            <thead><tr><th>Actions</th><th>Name</th><th>Mobile</th><th>Address</th><th>Added</th></tr></thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id}>
                <td className="actions">
                  <button className="btn sm" onClick={() => setForm(c)}><Icon name="edit" />Edit</button>
                  <button className="btn sm danger" aria-label="Delete" title="Delete" onClick={() => confirm('Delete customer?') && save(api.customers.remove(c.id), 'Customer deleted')}><Icon name="trash" /></button>
                </td>
                <td><b>{c.name}</b></td><td>{c.mobile}</td><td>{c.address}</td><td>{c.createdAt}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.length === 0 && <p className="muted center">No customers</p>}
      </div>
      {form && (
        <Modal title={form.id ? 'Edit Customer' : 'Add Customer'} onClose={() => setForm(null)}>
          <form onSubmit={submit}>
            <label>Customer Name<input required autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label>Mobile Number<input required maxLength={10} minLength={10} value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value.replace(/\D/g, '') })} /></label>
            <label>Address<input value={form.address || ''} onChange={(e) => setForm({ ...form, address: e.target.value })} /></label>
            <button className="btn primary full" disabled={busy}>{busy ? 'Saving…' : 'Save Customer'}</button>
          </form>
        </Modal>
      )}
    </>
  )
}
