import { useEffect, useState } from 'react'
import { dueAmount, paymentQrDataUrl } from '../paymentQr'

export default function PaymentQr({ bill, profile }) {
  const [src, setSrc] = useState('')
  const due = dueAmount(bill)
  useEffect(() => {
    let active = true
    paymentQrDataUrl(bill, profile).then((url) => { if (active) setSrc(url) }).catch(() => { if (active) setSrc('') })
    return () => { active = false }
  }, [bill, profile])
  if (!due || !profile.upiId) return null
  return <div className="payment-qr"><img src={src} alt={`Pay Rs. ${due.toFixed(2)} by UPI`} /><small>Pay ₹{due.toFixed(2)}</small></div>
}
