import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { nanoid } from '@reduxjs/toolkit'
import { api, today } from '../store'
import { useResource, useSave } from '../hooks'
import { delFile, storeFiles } from '../docStore'
import { downloadCSV } from '../utils'
import { toast } from '../toast'
import SyncBanner from '../components/SyncBanner.jsx'
import Modal from '../components/Modal.jsx'
import Icon from '../components/Icon.jsx'
import DocsModal from '../components/DocsModal.jsx'

const statuses = ['Pending', 'In Process', 'Completed', 'Delivered']
const blank = () => ({ customerName: '', mobile: '', service: '', dueDate: today(), status: 'Pending', docsPending: '', notes: '', files: [] })

// Used by Work Manager, Pending Work and Pending Documents. All three talk to the works sheet only.
export default function Works({ mode, title }) {
  const sheet = useResource('works')
  const bills = useResource('bills')
  const save = useSave()
  const services = useSelector((s) => s.services.items) // cached copy, only for the service suggestions
  const [form, setForm] = useState(null)
  const [docsFor, setDocsFor] = useState(null)
  const [newFiles, setNewFiles] = useState([])
  const [saving, setSaving] = useState(false)
  useEffect(() => { if (!form) setNewFiles([]) }, [form])

  const list = sheet.items.filter((w) =>
    mode === 'pending' ? ['Pending', 'In Process'].includes(w.status) && !w.docsPending
    : mode === 'docs' ? w.docsPending && w.status !== 'Delivered'
    : true)

  // The bill of a work shows the same status as the work: finishing a work in Pending Work must not leave the bill 'Pending' in Bill History.
  const billStatusOf = (status) => (status === 'Completed' || status === 'Delivered' ? 'Completed' : status === 'In Process' ? 'In Progress' : 'Pending')
  const syncBill = async (w, status) => {
    const bill = w.billId && bills.items.find((b) => b.id === w.billId)
    const next = billStatusOf(status)
    if (bill && bill.status !== 'Reject' && (bill.status || 'Pending') !== next) await save(api.bills.update({ ...bill, status: next }))
  }
  const changeStatus = async (w, status) => {
    if (await save(api.works.update({ ...w, status }), `Status changed to ${status}`)) await syncBill(w, status)
  }

  const del = async (w) => {
    if (!confirm('Delete this work order?')) return
    if (await save(api.works.remove(w.id), 'Work order deleted')) w.files.forEach((f) => delFile(f.id))
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const onService = (e) => {
    const s = services.find((x) => x.name === e.target.value)
    setForm({ ...form, service: e.target.value, docsPending: form.docsPending || (s ? s.docs.join(', ') : '') })
  }
  const pickFiles = (e) => {
    const added = [...e.target.files].map((file) => ({ key: nanoid(), file, url: file.type.startsWith('image/') ? URL.createObjectURL(file) : null }))
    setNewFiles((p) => [...p, ...added])
    e.target.value = ''
  }

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const docs = await storeFiles(newFiles.map((f) => f.file))
      const row = { ...form, files: [...form.files, ...docs] }
      const ok = await save(form.id ? api.works.update(row) : api.works.create({ ...row, id: nanoid(), createdAt: today() }), form.id ? 'Work order updated' : 'Work order saved')
      if (ok) {
        if (form.id) await syncBill(row, row.status)
        setForm(null)
      }
    } catch (err) {
      toast.error(err.message)
    }
    setSaving(false)
  }

  const exportExcel = () =>
    downloadCSV('work-orders.csv', [
      ['Customer', 'Mobile', 'Service', 'Due Date', 'Status', 'Docs Pending', 'Files Uploaded', 'File Names', 'Notes', 'Created'],
      ...list.map((w) => [w.customerName, w.mobile, w.service, w.dueDate, w.status, w.docsPending, w.files.length, w.files.map((f) => f.name).join('; '), w.notes, w.createdAt]),
    ])

  return (
    <>
      <div className="head">
        <h1 className="title">{title}</h1>
        {mode !== 'pending' && <span className="actions"><button className="btn" onClick={exportExcel}><Icon name="download" />Export Excel</button><button className="btn primary" onClick={() => setForm(blank())}>+ New Work Order</button></span>}
      </div>
      <SyncBanner sheets={[sheet, bills]} />
      <div className="card">
        <table>
          <thead><tr><th>Actions</th><th>Customer</th><th>Service</th><th>Due</th><th>Docs Pending</th><th>Uploads</th><th>Status</th></tr></thead>
          <tbody>
            {list.map((w) => (
              <tr key={w.id}>
                <td className="actions">
                  <button className="btn sm" onClick={() => setForm({ ...w })}>Edit</button>
                  <button className="btn sm danger" aria-label="Delete" title="Delete" onClick={() => del(w)}><Icon name="trash" /></button>
                </td>
                <td><b>{w.customerName}</b><br /><small className="muted">{w.mobile}</small></td>
                <td>{w.service}<br /><small className="muted">{w.notes}</small></td>
                <td>{w.dueDate}</td>
                <td>{w.docsPending ? <><small>{w.docsPending}</small><br /><button className="btn sm" onClick={() => save(api.works.update({ ...w, docsPending: '' }), 'Documents marked as received')}><Icon name="check" />Received</button></> : <span className="muted">—</span>}</td>
                <td><button className="btn sm" onClick={() => setDocsFor(w.id)}><Icon name="paperclip" />{w.files.length ? `${w.files.length} file(s)` : 'Upload'}</button></td>
                <td>
                  <select className={'pill ' + w.status.replace(' ', '')} value={w.status} onChange={(e) => changeStatus(w, e.target.value)}>
                    {statuses.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.length === 0 && <p className="muted center">Nothing here</p>}
      </div>
      {docsFor && <DocsModal workId={docsFor} onClose={() => setDocsFor(null)} />}
      {form && (
        <Modal title={form.id ? 'Edit Work Order' : 'New Work Order'} onClose={() => setForm(null)}>
          <form onSubmit={submit}>
            <div className="form2">
              <label>Customer Name<input required value={form.customerName} onChange={set('customerName')} /></label>
              <label>Mobile<input maxLength={10} value={form.mobile} onChange={set('mobile')} /></label>
            </div>
            <label>Service<input required list="svc" value={form.service} onChange={onService} /></label>
            <datalist id="svc">{services.map((s) => <option key={s.id} value={s.name} />)}</datalist>
            <div className="form2">
              <label>Due Date<input type="date" value={form.dueDate} onChange={set('dueDate')} /></label>
              <label>Status<select value={form.status} onChange={set('status')}>{statuses.map((s) => <option key={s}>{s}</option>)}</select></label>
            </div>
            <label>Documents Pending (comma separated)<input value={form.docsPending} onChange={set('docsPending')} /></label>
            <label>Notes<input value={form.notes} onChange={set('notes')} /></label>
            <label className="drop">
              <Icon name="camera" /> Click to upload photos / PDF (multiple allowed)
              <input type="file" multiple accept="image/*,application/pdf" hidden onChange={pickFiles} />
            </label>
            {form.files.length > 0 && <small className="muted">Already uploaded: {form.files.length} file(s) — manage them with the "Uploads" button</small>}
            {newFiles.length > 0 && (
              <div className="thumbs">
                {newFiles.map((f) => (
                  <div className="thumb" key={f.key}>
                    {f.url ? <img src={f.url} alt={f.file.name} /> : <div className="pdf"><Icon name="file" /> PDF</div>}
                    <small title={f.file.name}>{f.file.name}</small>
                    <button type="button" className="x" onClick={() => setNewFiles((p) => p.filter((x) => x.key !== f.key))} aria-label="Remove file"><Icon name="x" /></button>
                  </div>
                ))}
              </div>
            )}
            <button className="btn primary full" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
          </form>
        </Modal>
      )}
    </>
  )
}
