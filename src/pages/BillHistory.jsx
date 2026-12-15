import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { nanoid } from '@reduxjs/toolkit'
import { api, today } from '../store'
import { useProfile, useResource, useSave } from '../hooks'
import { money, printBill } from '../utils'
import { billPdfFile, downloadBillPdf } from '../pdf'
import SyncBanner from '../components/SyncBanner.jsx'
import Modal from '../components/Modal.jsx'
import Icon from '../components/Icon.jsx'
import PaymentQr from '../components/PaymentQr.jsx'
import { paymentQrFile } from '../paymentQr'

const statuses = ['Pending', 'In Progress', 'Reject', 'Completed']

export default function BillHistory() {
  const sheet = useResource('bills')
  const works = useResource('works')
  const save = useSave()
  const profile = useProfile()
  const size = useSelector((s) => s.ui.printSize)
  const [q, setQ] = useState('')
  const [wa, setWa] = useState(null)
  const [qrFile, setQrFile] = useState(null)
  const list = sheet.items.filter((b) => (b.no + b.customerName + b.mobile).toLowerCase().includes(q.toLowerCase()))
  const openWa = (bill) => setWa({ bill, mobile: bill.mobile || '', name: bill.customerName || 'Walk-in', text: `Hello ${bill.customerName || 'Customer'}, please find your bill ${bill.no} from ${profile.name} attached. Total: Rs. ${bill.total}. Thank you!` })
  const pendingBill = (bill) => ['Pending', 'In Progress'].includes(bill.status || 'Pending')
  const createWork = (bill) => api.works.create({
    id: nanoid(), billId: bill.id, customerName: bill.customerName || 'Walk-in Customer', mobile: bill.mobile || '',
    service: bill.items.map((item) => item.name).join(', '), dueDate: bill.date, status: bill.status === 'In Progress' ? 'In Process' : 'Pending',
    docsPending: '', notes: `Created automatically from bill ${bill.no}`, files: [], createdAt: today(),
  })
  const setStatus = async (bill, status) => {
    if (!await save(api.bills.update({ ...bill, status }), `Bill ${bill.no} marked ${status}`)) return
    const linked = works.items.find((work) => work.billId === bill.id)
    if (['Pending', 'In Progress'].includes(status)) {
      if (linked) await save(api.works.update({ ...linked, status: status === 'In Progress' ? 'In Process' : 'Pending' }))
      else await save(createWork({ ...bill, status }), 'Added to Pending Work')
    } else if (linked && ['Pending', 'In Process'].includes(linked.status)) await save(api.works.update({ ...linked, status: 'Completed' }))
  }

  // Existing bills created before this feature are added to Pending Work once.
  useEffect(() => {
    if (sheet.status !== 'ready' || works.status !== 'ready') return
    sheet.items.filter(pendingBill).filter((bill) => !works.items.some((work) => work.billId === bill.id)).forEach((bill) => { save(createWork(bill)) })
  }, [sheet.status, sheet.items, works.status, works.items, save]) // eslint-disable-line react-hooks/exhaustive-deps
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
  const file = wa ? billPdfFile(wa.bill, profile, size) : null
  const shareFiles = file ? [file, ...(qrFile ? [qrFile] : [])] : []
  const canShare = !!(shareFiles.length && navigator.canShare && navigator.canShare({ files: shareFiles }))

  useEffect(() => {
    let active = true
    if (!wa) { setQrFile(null); return undefined }
    paymentQrFile(wa.bill, profile).then((next) => { if (active) setQrFile(next) }).catch(() => { if (active) setQrFile(null) })
    return () => { active = false }
  }, [wa?.bill?.id, profile.upiId, profile.upiName, profile.name])

  const sendWa = (e) => {
    e.preventDefault()
    if (!(isMobile && canShare)) {
      downloadBillPdf(wa.bill, profile, size)
      if (qrFile) { const link = document.createElement('a'); link.href = URL.createObjectURL(qrFile); link.download = qrFile.name; link.click(); URL.revokeObjectURL(link.href) }
    }
    const url = isMobile ? `https://wa.me/91${wa.mobile}?text=${encodeURIComponent(wa.text)}` : `https://web.whatsapp.com/send?phone=91${wa.mobile}&text=${encodeURIComponent(wa.text)}`
    window.open(url, '_blank')
    setWa(null)
  }
  const shareDirect = async () => {
    try { await navigator.share({ files: shareFiles, text: wa.text }); setWa(null) } catch { /* cancelled */ }
  }

  return (
    <>
      <h1 className="title">Bill History</h1>
      <SyncBanner sheets={[sheet, works]} />
      <div className="card"><input className="search" placeholder="Search by bill no, name or mobile..." value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="cards3">
        {list.map((bill) => {
          const status = bill.status || 'Pending'
          const due = Math.max(0, bill.total - bill.paid)
          return <div className="card bill-card" key={bill.id}>
            <div className="between">
              <div><b>{bill.no}</b><small className="muted bill-date">{bill.date}</small></div>
              <select className={'pill bill-status ' + status.replace(' ', '')} value={status} onChange={(e) => setStatus(bill, e.target.value)}>{statuses.map((item) => <option key={item}>{item}</option>)}</select>
            </div>
            <div className="bill-customer"><b>{bill.customerName || 'Walk-in Customer'}</b><small className="muted">{bill.mobile || 'No mobile number'}</small></div>
            <div className="bill-services"><small>Services</small><span>{bill.items.map((item) => item.name).join(', ')}</span></div>
            {bill.items.some((item) => item.acknowledgement) && <div className="bill-services"><small>Acknowledgement Number</small><span>{bill.items.filter((item) => item.acknowledgement).map((item) => `${item.name}: ${item.acknowledgement}`).join(' · ')}</span></div>}
            <div className="bill-payment"><div className="rates bill-rates">
              <div><small>Total</small><b>{money(bill.total)}</b></div>
              <div><small>Paid</small><b className="blue">{money(bill.paid)}</b></div>
              <div><small>Due</small><b className={due > 0 ? 'green' : ''}>{due > 0 ? money(due) : 'Paid'}</b></div>
            </div><PaymentQr bill={bill} profile={profile} /></div>
            <div className="actions end">
              <button className="btn sm" onClick={() => printBill(bill, profile, size)}><Icon name="printer" />Print</button>
              <button className="btn sm" onClick={() => downloadBillPdf(bill, profile, size)}><Icon name="download" />PDF</button>
              <button className="btn sm" onClick={() => openWa(bill)}>WhatsApp</button>
              <button className="btn sm danger" aria-label="Delete" title="Delete" onClick={() => confirm('Delete this bill?') && save(api.bills.remove(bill.id), `Bill ${bill.no} deleted`)}><Icon name="trash" /></button>
            </div>
          </div>
        })}
      </div>
      {list.length === 0 && <div className="card"><p className="muted center">No bills found</p></div>}
      {wa && <Modal title="Send Bill PDF on WhatsApp" onClose={() => setWa(null)}>
        <form onSubmit={sendWa}>
          <label>Send to - {wa.name}<div className="phone"><span>+91</span><input required autoFocus inputMode="numeric" maxLength={10} minLength={10} pattern="[0-9]{10}" placeholder="10-digit WhatsApp number" value={wa.mobile} onChange={(e) => setWa({ ...wa, mobile: e.target.value.replace(/\D/g, '') })} /></div></label>
          <label>Caption (optional)<textarea rows={4} value={wa.text} onChange={(e) => setWa({ ...wa, text: e.target.value })} /></label>
          <div className="pdfchip"><Icon name="file" />{wa.bill.no}.pdf <small>({size})</small></div>
          {isMobile && canShare && <button type="button" className="btn success full" onClick={shareDirect}>Send PDF on WhatsApp</button>}
          <button className={'btn full' + (isMobile && canShare ? '' : ' success')}>{isMobile ? (canShare ? 'Open chat with this number (no PDF)' : 'Open WhatsApp chat') : 'Send via WhatsApp Web'}</button>
          {!isMobile && canShare && <button type="button" className="btn full" onClick={shareDirect}>Send via WhatsApp app (PDF attached)</button>}
        </form>
      </Modal>}
    </>
  )
}
