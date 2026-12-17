import { useState } from 'react'
import { api, today } from '../store'
import { useResource, useSave } from '../hooks'
import { toast } from '../toast'
import SyncBanner from '../components/SyncBanner.jsx'
import Modal from '../components/Modal.jsx'
import Icon from '../components/Icon.jsx'

const blank = { name: '', mobile: '', service: '', note: '' }

export default function Enquiries() {
  const sheet = useResource('enquiries') // enquiries sheet only
  const save = useSave()
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const setMobile = (e) => {
    const mobile = e.target.value.replace(/\D/g, '')
    setForm({ ...form, mobile })
    if (mobile.length === 10 && sheet.items.some((enquiry) => enquiry.mobile === mobile && enquiry.id !== form.id)) toast.error('This customer already has an enquiry.')
  }

  const submit = async (e) => {
    e.preventDefault()
    if (sheet.items.some((enquiry) => enquiry.mobile === form.mobile && enquiry.id !== form.id)) return toast.error('This customer already has an enquiry.')
    setBusy(true)
    const ok = await save(form.id ? api.enquiries.update(form) : api.enquiries.create({ ...form, date: today(), done: false }), form.id ? 'Enquiry updated' : 'Enquiry added')
    setBusy(false)
    if (ok) setForm(null)
  }

  return (
    <>
      <div className="head"><h1 className="title">Enquiry List</h1><button className="btn primary" onClick={() => setForm(blank)}><Icon name="plus" />New Enquiry</button></div>
      <SyncBanner sheets={sheet} />
      <div className="card">
        <table>
          <thead><tr><th>Actions</th><th>Date</th><th>Name</th><th>Service</th><th>Note</th><th>Status</th></tr></thead>
          <tbody>
            {sheet.items.map((e) => (
              <tr key={e.id} style={{ opacity: e.done ? 0.5 : 1 }}>
                <td className="actions">
                  <button className="btn sm" onClick={() => save(api.enquiries.update({ ...e, done: !e.done }), e.done ? 'Enquiry reopened' : 'Enquiry marked as done')}>{e.done ? 'Reopen' : 'Mark done'}</button>
                  <button className="btn sm" onClick={() => setForm(e)}><Icon name="edit" />Edit</button>
                  <button className="btn sm danger" aria-label="Delete" title="Delete" onClick={() => confirm('Delete this enquiry?') && save(api.enquiries.remove(e.id), 'Enquiry deleted')}><Icon name="trash" /></button>
                </td>
                <td>{e.date}</td><td><b>{e.name}</b><br /><small className="muted">{e.mobile}</small></td><td>{e.service}</td><td>{e.note}</td>
                <td><span className={'pill ' + (e.done ? 'Completed' : 'Pending')}>{e.done ? 'Done' : 'Open'}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
        {sheet.items.length === 0 && <p className="muted center">No enquiries</p>}
      </div>
      {form && (
        <Modal title={form.id ? 'Edit Enquiry' : 'New Enquiry'} onClose={() => setForm(null)}>
          <form onSubmit={submit}>
            <div className="form2">
              <label>Name<input required autoFocus value={form.name} onChange={set('name')} /></label>
              <label>Mobile<input required inputMode="numeric" minLength={10} maxLength={10} value={form.mobile} onChange={setMobile} /></label>
            </div>
            <label>Service wanted<input required value={form.service} onChange={set('service')} /></label>
            <label>Note<input value={form.note} onChange={set('note')} /></label>
            <button className="btn primary full" disabled={busy}>{busy ? 'Saving…' : 'Save Enquiry'}</button>
          </form>
        </Modal>
      )}
    </>
  )
}
