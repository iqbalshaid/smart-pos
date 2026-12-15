import { useEffect, useState } from 'react'
import { paymentQrDataUrl } from '../paymentQr'

export default function InvoiceUpiCard({ bill, profile }) {
  const [src, setSrc] = useState('')
  const amount = Math.max(0, Number(bill.total || 0) - Number(bill.paid || 0)) || Number(bill.total || 0)
  useEffect(() => {
    let active = true
    paymentQrDataUrl({ ...bill, total: amount, paid: 0 }, profile).then((url) => { if (active) setSrc(url) }).catch(() => { if (active) setSrc('') })
    return () => { active = false }
  }, [bill, profile, amount])
  if (!profile.upiId) return <div className="invoice-upi-card muted">Add receiving UPI ID in Profile & Invoice to show payment QR.</div>
  return <div className="invoice-upi-card"><div><b>Scan & Pay via UPI</b><span>UPI ID: <strong>{profile.upiId}</strong></span><span>Pay Due: <strong>₹{amount.toFixed(2)}</strong></span></div>{src && <img src={src} alt="UPI payment QR" />}</div>
}
