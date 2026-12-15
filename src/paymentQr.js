import QRCode from 'qrcode'

export const dueAmount = (bill) => Math.max(0, Number(bill.total || 0) - Number(bill.paid || 0))

export const upiPaymentLink = (bill, profile) => {
  const due = dueAmount(bill)
  if (!profile.upiId || due <= 0) return ''
  const params = new URLSearchParams({
    pa: profile.upiId,
    pn: profile.upiName || profile.name || 'Payment',
    am: due.toFixed(2),
    cu: 'INR',
    tn: `Bill ${bill.no}`,
  })
  return `upi://pay?${params.toString()}`
}

export const paymentQrDataUrl = (bill, profile) => {
  const link = upiPaymentLink(bill, profile)
  return link ? QRCode.toDataURL(link, { width: 220, margin: 1, errorCorrectionLevel: 'M' }) : Promise.resolve('')
}

export const paymentQrFile = async (bill, profile) => {
  const dataUrl = await paymentQrDataUrl(bill, profile)
  if (!dataUrl) return null
  const blob = await fetch(dataUrl).then((r) => r.blob())
  return new File([blob], `${bill.no}-payment-qr.png`, { type: 'image/png' })
}
