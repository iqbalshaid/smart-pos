import { useEffect, useState } from 'react'
import { api } from '../store'
import { DEFAULT_PROFILE } from '../api/defaults'
import { useProfile, useResource, useSave } from '../hooks'
import SyncBanner from '../components/SyncBanner.jsx'
import InvoiceUpiCard from '../components/InvoiceUpiCard.jsx'

const fields = [['name', 'Shop Name'], ['address', 'Address'], ['phone', 'Mobile Number'], ['email', 'Email'], ['vle', 'VLE / Operator Name'], ['cscId', 'CSC ID'], ['sevaSetuId', 'Seva Setu ID'], ['gstin', 'GSTIN (optional)'], ['signatory', 'Signatory Label'], ['footer', 'Invoice Footer Note']]

const imageData = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onerror = reject
  reader.onload = () => {
    const image = new Image()
    image.onerror = reject
    image.onload = () => {
      const scale = Math.min(1, 220 / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(image.width * scale)
      canvas.height = Math.round(image.height * scale)
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/jpeg', 0.72))
    }
    image.src = reader.result
  }
  reader.readAsDataURL(file)
})

export default function Profile() {
  const sheet = useResource('profile')
  const save = useSave()
  const current = useProfile()
  const [f, setF] = useState(current)
  const [busy, setBusy] = useState(false)
  const extras = Array.isArray(f.invoiceFields) ? f.invoiceFields : []
  useEffect(() => { if (sheet.status === 'ready') setF({ ...DEFAULT_PROFILE, ...(sheet.items[0] || {}) }) }, [sheet.status]) // eslint-disable-line

  const upload = async (key, event) => {
    const file = event.target.files?.[0]
    if (!file) return
    try { setF({ ...f, [key]: await imageData(file) }) } catch { /* keep existing image */ }
  }
  const saveProfile = async (event) => {
    event.preventDefault()
    setBusy(true)
    await save(api.profile.upsert({ ...f, id: 'main' }), 'Profile saved')
    setBusy(false)
  }
  const changeExtra = (index, key, value) => {
    const next = [...extras]
    next[index] = { ...next[index], [key]: value }
    setF({ ...f, invoiceFields: next })
  }
  const extraText = (field) => `${field.label || ''}${field.label && field.value ? ' - ' : ''}${field.value || ''}`
  const previewBill = { no: 'SP-0001', total: 100, paid: 0 }

  return <>
    <h1 className="title">Profile & Invoice</h1><SyncBanner sheets={sheet} />
    <div className="grid2 pos">
      <div className="card">
        <form className="profile-form" onSubmit={saveProfile}>
          {fields.map(([key, label]) => <label key={key}>{label}<input value={f[key] || ''} onChange={(event) => setF({ ...f, [key]: event.target.value })} /></label>)}
          <h4 className="modal-subtitle">Payment QR Settings</h4>
          <label>Receiving UPI ID<input value={f.upiId || ''} onChange={(event) => setF({ ...f, upiId: event.target.value.trim() })} placeholder="example@upi" /></label>
          <label>UPI Receiver Name<input value={f.upiName || ''} onChange={(event) => setF({ ...f, upiName: event.target.value })} placeholder="Shop / account name" /></label>
          <label>Invoice Logo<input type="file" accept="image/*" onChange={(event) => upload('logoData', event)} /></label>
          {f.logoData && <button type="button" className="btn sm" onClick={() => setF({ ...f, logoData: '' })}>Remove uploaded logo</button>}
          <label style={{ marginTop: 14 }}>Extra Invoice Fields</label>
          {extras.map((field, index) => <div className="row2" key={index}><input placeholder="Field name" value={field.label || ''} onChange={(event) => changeExtra(index, 'label', event.target.value)} /><input placeholder="Value" value={field.value || ''} onChange={(event) => changeExtra(index, 'value', event.target.value)} /><select value={field.position || 'Header'} onChange={(event) => changeExtra(index, 'position', event.target.value)}><option>Header</option><option>Customer Details</option></select><button type="button" className="btn sm danger" onClick={() => setF({ ...f, invoiceFields: extras.filter((_, itemIndex) => itemIndex !== index) })}>×</button></div>)}
          <button type="button" className="btn sm" onClick={() => setF({ ...f, invoiceFields: [...extras, { label: '', value: '', position: 'Header' }] })}>+ Add field</button>
          <label style={{ marginTop: 14 }}>Signature Image<input type="file" accept="image/*" onChange={(event) => upload('signatureData', event)} /></label>
          {f.signatureData && <button type="button" className="btn sm" onClick={() => setF({ ...f, signatureData: '' })}>Remove uploaded signature</button>}
          <button className="btn primary full" disabled={busy}>{busy ? 'Saving…' : 'Save Profile'}</button>
        </form>
      </div>
      <div className="card preview"><h3>Invoice Design Preview <small className="muted">Printed bill format</small></h3>
        <div className="paper invoice-paper size-A4"><div className="invoice-brand"><img className="invoice-logo" src={f.logoData || f.logoUrl || '/logo.png'} alt="" /><h2>{f.name}</h2><p>{f.address}</p><p>{f.phone}</p>{extras.filter((field) => (field.label || field.value) && (!field.position || field.position === 'Header')).map((field, index) => <p key={index}>{extraText(field)}</p>)}</div><div className="invoice-strip">INVOICE</div><div className="invoice-info"><div><b>BILL TO</b><span>Name - Sample Customer</span><span>Address - Customer Address</span><span>Mobile No. - 9876543210</span>{extras.filter((field) => field.position === 'Customer Details').map((field, index) => <span key={index}>{extraText(field)}</span>)}</div><div><span>Date - {new Date().toLocaleDateString('en-IN')}</span><span>Invoice No. - SP-0001</span></div></div><table className="ptable"><thead><tr><th>#</th><th>Service</th><th>Qty</th><th>Rate</th><th className="r">Amount</th></tr></thead><tbody><tr><td>1</td><td>Sample Service</td><td>1</td><td>100</td><td className="r">100.00</td></tr></tbody></table><div className="invoice-bottom"><InvoiceUpiCard bill={previewBill} profile={f} /><div className="invoice-totals"><div className="grand">Grand Total <b>100.00</b></div></div></div><div className="invoice-sign">{f.signatureData && <img src={f.signatureData} alt="Signature" style={{ maxWidth: 100, maxHeight: 36, display: 'block', margin: '0 auto 4px' }} />}{f.signatory}</div></div>
      </div>
    </div>
  </>
}
