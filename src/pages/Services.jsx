import { useState } from 'react'
import { api } from '../store'
import { useResource, useSave } from '../hooks'
import { money } from '../utils'
import SyncBanner from '../components/SyncBanner.jsx'
import Modal from '../components/Modal.jsx'
import Icon from '../components/Icon.jsx'

const cats = ['Government', 'Banking', 'Insurance', 'Recharge', 'Certificate', 'Print', 'Other']
const blank = { name: '', category: 'Government', portalFee: 0, rate: 0, docs: '', ackRequired: false }

export default function Services() {
  const sheet = useResource('services') // services sheet only
  const save = useSave()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('All')
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)
  const list = sheet.items.filter((s) => (cat === 'All' || s.category === cat) && s.name.toLowerCase().includes(q.toLowerCase()))

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    const docs = form.docs.split(',').map((d) => d.trim()).filter(Boolean)
    const row = { ...form, portalFee: Number(form.portalFee), rate: Number(form.rate), docs }
    const ok = await save(form.id ? api.services.update(row) : api.services.create(row), form.id ? 'Service updated' : 'Service added')
    setBusy(false)
    if (ok) setForm(null)
  }

  return (
    <>
      <div className="head"><h1 className="title">Services & Pricing</h1><button className="btn primary" onClick={() => setForm(blank)}>+ Add New Service</button></div>
      <SyncBanner sheets={sheet} />
      <div className="card">
        <input className="search" placeholder="Search services by name…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="chips">{['All', ...cats].map((c) => <button key={c} className={'chip' + (cat === c ? ' on' : '')} onClick={() => setCat(c)}>{c}</button>)}</div>
      </div>
      {sheet.status === 'ready' && sheet.items.length === 0 && (
        <div className="card center">
          <p className="muted">No services yet. Click “+ Add New Service” to add your first one.</p>
        </div>
      )}
      <div className="cards3">
        {list.map((s) => (
          <div className="card svc" key={s.id}>
            <div className="between"><b>{s.name}</b><small className="tag">{s.category}</small></div>
            <div className="rates">
              <div><small>Portal Fee</small><b>{money(s.portalFee)}</b></div>
              <div><small>Customer Rate</small><b className="blue">{money(s.rate)}</b></div>
              <div><small>VLE Profit</small><b className="green">{money(s.rate - s.portalFee)}</b></div>
            </div>
            <small className="muted">Docs required:</small>
            <div className="docs">{s.docs.map((d) => <span key={d}>{d}</span>)}{s.docs.length === 0 && <span>None</span>}</div>
            {s.ackRequired && <small className="muted">Acknowledgement number required</small>}
            <div className="actions end">
              <button className="btn sm" onClick={() => setForm({ ...s, docs: s.docs.join(', ') })}><Icon name="edit" />Edit</button>
              <button className="btn sm danger" aria-label="Delete" title="Delete" onClick={() => confirm('Delete service?') && save(api.services.remove(s.id), 'Service deleted')}><Icon name="trash" /></button>
            </div>
          </div>
        ))}
      </div>
      {form && (
        <Modal title={form.id ? 'Edit Service' : 'Add New Service'} onClose={() => setForm(null)}>
          <form onSubmit={submit}>
            <label>Service Name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label>Category<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{cats.map((c) => <option key={c}>{c}</option>)}</select></label>
            <div className="form2">
              <label>Portal Fee (₹)<input type="number" step="any" value={form.portalFee} onChange={(e) => setForm({ ...form, portalFee: e.target.value })} /></label>
              <label>Customer Rate (₹)<input type="number" step="any" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} /></label>
            </div>
            <div className="radio-field">
              <span>Acknowledgement number required?</span>
              <label><input type="radio" checked={!!form.ackRequired} onChange={() => setForm({ ...form, ackRequired: true })} /> Yes</label>
              <label><input type="radio" checked={!form.ackRequired} onChange={() => setForm({ ...form, ackRequired: false })} /> No</label>
            </div>
            <label>Documents required (comma separated)<input value={form.docs} onChange={(e) => setForm({ ...form, docs: e.target.value })} /></label>
            <button className="btn primary full" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
          </form>
        </Modal>
      )}
    </>
  )
}
