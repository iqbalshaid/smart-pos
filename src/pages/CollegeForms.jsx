import { useState } from 'react'
import { api, today } from '../store'
import { useResource, useSave } from '../hooks'
import { toast } from '../toast'
import SyncBanner from '../components/SyncBanner.jsx'
import Modal from '../components/Modal.jsx'
import Icon from '../components/Icon.jsx'

const blank = () => ({ name: '', fatherName: '', motherName: '', userId: '', password: '', class10Board: '', class10Percentage: '', class10School: '', class12Board: '', class12Percentage: '', class12School: '' })

export default function CollegeForms() {
  const sheet = useResource('collegeForms')
  const save = useSave()
  const [form, setForm] = useState(null)
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [visiblePasswords, setVisiblePasswords] = useState({})
  const list = sheet.items.filter((row) => [row.name, row.fatherName, row.motherName, row.userId, row.class10School, row.class12School].join(' ').toLowerCase().includes(q.toLowerCase()))
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const submit = async (e) => {
    e.preventDefault()
    if (sheet.items.some((row) => row.userId.toLowerCase() === form.userId.trim().toLowerCase() && row.id !== form.id)) return toast.error('This User ID is already saved.')
    setBusy(true)
    const row = { ...form, userId: form.userId.trim(), class10Percentage: Number(form.class10Percentage), class12Percentage: Number(form.class12Percentage) }
    const ok = await save(form.id ? api.collegeForms.update(row) : api.collegeForms.create({ ...row, createdAt: today() }), form.id ? 'College form updated' : 'College form saved')
    setBusy(false)
    if (ok) setForm(null)
  }

  return (
    <>
      <div className="head"><h1 className="title">College Form Records</h1><button className="btn primary" onClick={() => setForm(blank())}><Icon name="plus" />Add College Form</button></div>
      <SyncBanner sheets={sheet} />
      <div className="card">
        <input className="search" placeholder="Search by name, User ID or school..." value={q} onChange={(e) => setQ(e.target.value)} />
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead><tr><th>Actions</th><th>Name</th><th>Father Name</th><th>Mother Name</th><th>User ID</th><th>Password</th><th>10th Board</th><th>10th %</th><th>10th School</th><th>12th Board</th><th>12th %</th><th>12th School</th><th>Saved</th></tr></thead>
            <tbody>{list.map((row) => <tr key={row.id}>
              <td className="actions"><button className="btn sm" onClick={() => setForm({ ...row, class10Percentage: String(row.class10Percentage), class12Percentage: String(row.class12Percentage) })}><Icon name="edit" />Edit</button><button className="btn sm danger" title="Delete" onClick={() => confirm('Delete this college form record?') && save(api.collegeForms.remove(row.id), 'College form deleted')}><Icon name="trash" /></button></td>
              <td><b>{row.name}</b></td><td>{row.fatherName}</td><td>{row.motherName}</td><td>{row.userId}</td><td><span>{visiblePasswords[row.id] ? row.password : '••••••••'}</span> <button className="btn sm" onClick={() => setVisiblePasswords({ ...visiblePasswords, [row.id]: !visiblePasswords[row.id] })}>{visiblePasswords[row.id] ? 'Hide' : 'Show'}</button></td><td>{row.class10Board}</td><td>{row.class10Percentage}%</td><td>{row.class10School}</td><td>{row.class12Board}</td><td>{row.class12Percentage}%</td><td>{row.class12School}</td><td>{row.createdAt}</td>
            </tr>)}</tbody>
          </table>
        </div>
        {list.length === 0 && <p className="muted center">No college form records found</p>}
      </div>
      {form && <Modal title={form.id ? 'Edit College Form' : 'Add College Form'} onClose={() => setForm(null)}>
        <form onSubmit={submit}>
          <div className="form2"><label>Student Name<input required autoFocus value={form.name} onChange={set('name')} /></label><label>Father Name<input required value={form.fatherName} onChange={set('fatherName')} /></label></div>
          <label>Mother Name<input required value={form.motherName} onChange={set('motherName')} /></label>
          <div className="form2"><label>User ID<input required value={form.userId} onChange={set('userId')} /></label><label>Password<input required type="password" value={form.password} onChange={set('password')} /></label></div>
          <h4 className="modal-subtitle">Class 10 Details</h4>
          <div className="form2"><label>Board<input required value={form.class10Board} onChange={set('class10Board')} placeholder="e.g. CBSE" /></label><label>Percentage<input required type="number" min="0" max="100" step="0.01" value={form.class10Percentage} onChange={set('class10Percentage')} /></label></div>
          <label>School Name<input required value={form.class10School} onChange={set('class10School')} /></label>
          <h4 className="modal-subtitle">Class 12 Details</h4>
          <div className="form2"><label>Board<input required value={form.class12Board} onChange={set('class12Board')} placeholder="e.g. CBSE" /></label><label>Percentage<input required type="number" min="0" max="100" step="0.01" value={form.class12Percentage} onChange={set('class12Percentage')} /></label></div>
          <label>School Name<input required value={form.class12School} onChange={set('class12School')} /></label>
          <button className="btn primary full" disabled={busy}>{busy ? 'Saving…' : 'Save College Form'}</button>
        </form>
      </Modal>}
    </>
  )
}

