import { useEffect, useState } from 'react'
import { api } from '../store'
import { DEFAULT_PROFILE } from '../api/defaults'
import { useProfile, useResource, useSave } from '../hooks'
import SyncBanner from '../components/SyncBanner.jsx'

const fields = [['name', 'Shop Name'], ['address', 'Address'], ['phone', 'Mobile Number'], ['email', 'Email'], ['vle', 'VLE / Operator Name'], ['cscId', 'CSC ID'], ['sevaSetuId', 'Seva Setu ID'], ['gstin', 'GSTIN (optional)'], ['signatory', 'Signatory Label'], ['footer', 'Invoice Footer Note']]
const imageData = (file) => new Promise((resolve, reject) => { const r = new FileReader(); r.onerror = reject; r.onload = () => { const i = new Image(); i.onerror = reject; i.onload = () => { const c = document.createElement('canvas'); const s = Math.min(1, 220 / Math.max(i.width, i.height)); c.width = Math.round(i.width * s); c.height = Math.round(i.height * s); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); resolve(c.toDataURL('image/jpeg', 0.72)) }; i.src = r.result }; r.readAsDataURL(file) })

export default function Profile() {
  const sheet = useResource('profile')
  const save = useSave()
  const current = useProfile()
  const [f, setF] = useState(current)
  const [busy, setBusy] = useState(false)
  const notes = Array.isArray(f.paymentNotes) && f.paymentNotes.length ? f.paymentNotes : [f.paymentNote1, f.paymentNote2].filter(Boolean)
  const extras = Array.isArray(f.invoiceFields) ? f.invoiceFields : []
  useEffect(() => { if (sheet.status === 'ready') setF({ ...DEFAULT_PROFILE, ...(sheet.items[0] || {}) }) }, [sheet.status]) // eslint-disable-line
  const upload = async (key, e) => { const file = e.target.files?.[0]; if (file) try { setF({ ...f, [key]: await imageData(file) }) } catch {} }
  const saveProfile = async (e) => { e.preventDefault(); setBusy(true); await save(api.profile.upsert({ ...f, id: 'main' }), 'Profile saved'); setBusy(false) }
  const line = (x) => `${x.label || ''}${x.label && x.value ? ' - ' : ''}${x.value || ''}`

  return <><h1 className="title">Profile & Invoice</h1><SyncBanner sheets={sheet} />
    <div className="grid2 pos"><div className="card"><form className="profile-form" onSubmit={saveProfile}>
      {fields.map(([k, l]) => <label key={k}>{l}<input value={f[k] || ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>)}
      <h4 className="modal-subtitle">Payment QR Settings</h4><label>Receiving UPI ID<input value={f.upiId || ''} onChange={(e) => setF({ ...f, upiId: e.target.value.trim() })} /></label><label>UPI Receiver Name<input value={f.upiName || ''} onChange={(e) => setF({ ...f, upiName: e.target.value })} /></label>
      <label>Invoice Logo<input type="file" accept="image/*" onChange={(e) => upload('logoData', e)} /></label>{f.logoData && <button type="button" className="btn sm" onClick={() => setF({ ...f, logoData: '' })}>Remove uploaded logo</button>}
      <label>Payment / Instruction Notes</label>{notes.map((note, i) => <div className="row2" key={i}><input value={note} onChange={(e) => { const next = [...notes]; next[i] = e.target.value; setF({ ...f, paymentNotes: next }) }} /><button type="button" className="btn sm danger" onClick={() => setF({ ...f, paymentNotes: notes.filter((_, n) => n !== i) })}>×</button></div>)}<button type="button" className="btn sm" onClick={() => setF({ ...f, paymentNotes: [...notes, ''] })}>+ Add note</button>
      <label style={{ marginTop: 14 }}>Extra Invoice Fields</label>{extras.map((x, i) => <div className="row2" key={i}><input placeholder="Field name" value={x.label || ''} onChange={(e) => { const n = [...extras]; n[i] = { ...n[i], label: e.target.value }; setF({ ...f, invoiceFields: n }) }} /><input placeholder="Value" value={x.value || ''} onChange={(e) => { const n = [...extras]; n[i] = { ...n[i], value: e.target.value }; setF({ ...f, invoiceFields: n }) }} /><select value={x.position || 'Header'} onChange={(e) => { const n = [...extras]; n[i] = { ...n[i], position: e.target.value }; setF({ ...f, invoiceFields: n }) }}><option>Header</option><option>Customer Details</option><option>Notes</option></select><button type="button" className="btn sm danger" onClick={() => setF({ ...f, invoiceFields: extras.filter((_, n) => n !== i) })}>×</button></div>)}<button type="button" className="btn sm" onClick={() => setF({ ...f, invoiceFields: [...extras, { label: '', value: '', position: 'Header' }] })}>+ Add field</button>
      <label style={{ marginTop: 14 }}>Signature Image<input type="file" accept="image/*" onChange={(e) => upload('signatureData', e)} /></label>{f.signatureData && <button type="button" className="btn sm" onClick={() => setF({ ...f, signatureData: '' })}>Remove uploaded signature</button>}
      <button className="btn primary full" disabled={busy}>{busy ? 'Saving…' : 'Save Profile'}</button>
    </form></div>
    <div className="card preview"><h3>Invoice Design Preview <small className="muted">Printed bill format</small></h3><div className="paper invoice-paper size-A4"><div className="invoice-brand"><img className="invoice-logo" src={f.logoData || f.logoUrl || '/logo.png'} alt="" /><h2>{f.name}</h2><p>{f.address}</p><p>{f.phone}</p>{extras.filter((x) => (x.label || x.value) && (!x.position || x.position === 'Header')).map((x, i) => <p key={i}>{line(x)}</p>)}</div><div className="invoice-strip">INVOICE</div><div className="invoice-info"><div><b>BILL TO</b><span>Name - Sample Customer</span><span>Address - Customer Address</span><span>Mobile No. - 9876543210</span>{extras.filter((x) => x.position === 'Customer Details').map((x, i) => <span key={i}>{line(x)}</span>)}</div><div><span>Date - {new Date().toLocaleDateString('en-IN')}</span><span>Invoice No. - SP-0001</span></div></div><table className="ptable"><thead><tr><th>#</th><th>Service</th><th>Qty</th><th>Rate</th><th className="r">Amount</th></tr></thead><tbody><tr><td>1</td><td>Sample Service</td><td>1</td><td>100</td><td className="r">100.00</td></tr></tbody></table><div className="invoice-bottom"><div className="invoice-note"><small>Note :-</small>{notes.map((x, i) => <b key={i}>* {x}</b>)}{extras.filter((x) => x.position === 'Notes').map((x, i) => <b key={i}>* {line(x)}</b>)}</div><div className="invoice-totals"><div className="grand">Grand Total <b>100.00</b></div></div></div><div className="invoice-sign">{f.signatureData && <img src={f.signatureData} alt="Signature" style={{ maxWidth: 100, maxHeight: 36, display: 'block', margin: '0 auto 4px' }} />}{f.signatory}</div></div></div></div>
  </>
}
