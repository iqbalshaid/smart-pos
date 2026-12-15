import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'

// jsPDF's built-in fonts have no rupee glyph, so the PDF uses "Rs."
const rs = (n) => 'Rs. ' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function billPdf(bill, profile, size = 'A4') {
  const thermal = size === 'Thermal'
  const format = thermal ? [80, 110 + bill.items.length * 9] : size === 'A5' ? 'a5' : 'a4'
  const doc = new jsPDF({ unit: 'mm', format })
  const W = doc.internal.pageSize.getWidth()
  const m = thermal ? 4 : 12
  const fs = thermal ? 7 : 10
  let y = m + 4

  doc.setTextColor(14, 112, 186)
  doc.setFont('helvetica', 'bold').setFontSize(thermal ? 12 : 18)
  doc.text(profile.name, W / 2, y, { align: 'center' })
  y += thermal ? 5 : 7

  doc.setTextColor(90).setFont('helvetica', 'normal').setFontSize(fs)
  const head = [
    profile.address,
    [profile.phone && `Mob: ${profile.phone}`, profile.cscId && `CSC ID: ${profile.cscId}`, profile.gstin && `GSTIN: ${profile.gstin}`].filter(Boolean).join('  |  '),
  ].filter(Boolean)
  head.forEach((line) => {
    const rows = doc.splitTextToSize(line, W - 2 * m)
    doc.text(rows, W / 2, y, { align: 'center' })
    y += rows.length * (fs * 0.45)
  })

  y += 2
  doc.setDrawColor(59, 47, 209).setLineDashPattern([1.2, 1.2], 0).line(m, y, W - m, y)
  y += 6

  doc.setTextColor(20).setFontSize(fs + 1)
  doc.text(`Bill No: ${bill.no}`, m, y)
  doc.text(`Date: ${bill.date}`, W - m, y, { align: 'right' })
  y += fs * 0.6
  doc.text(`Customer: ${bill.customerName || 'Walk-in Customer'}${bill.mobile ? ` (${bill.mobile})` : ''}`, m, y + 2)
  y += 6

  autoTable(doc, {
    startY: y,
    head: [['#', 'Service', 'Qty', 'Rate', 'Amount']],
    body: bill.items.map((i, n) => [n + 1, i.acknowledgement ? `${i.name}\n(${i.acknowledgement})` : i.name, i.qty, i.rate.toFixed(2), (i.qty * i.rate).toFixed(2)]),
    theme: 'striped',
    headStyles: { fillColor: [14, 112, 186] },
    styles: { fontSize: fs, cellPadding: thermal ? 1 : 2 },
    columnStyles: { 0: { cellWidth: thermal ? 5 : 10 }, 2: { halign: 'center' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
    margin: { left: m, right: m },
  })
  y = doc.lastAutoTable.finalY + 6

  const line = (label, value, bold) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(bold ? fs + 3 : fs + 1)
    doc.text(`${label}: ${value}`, W - m, y, { align: 'right' })
    y += bold ? 7 : 5
  }
  line('Subtotal', rs(bill.subtotal))
  if (bill.discountAmt) line(`Discount (${bill.discount}%)`, '- ' + rs(bill.discountAmt))
  if (bill.gstAmt) line(`GST (${bill.gst}%)`, rs(bill.gstAmt))
  doc.setTextColor(14, 112, 186)
  line('GRAND TOTAL', rs(bill.total), true)
  doc.setTextColor(20)
  line('Paid', rs(bill.paid))
  if (bill.total - bill.paid > 0) {
    doc.setTextColor(217, 112, 11)
    line('Due', rs(bill.total - bill.paid), true)
  }

  doc.setTextColor(110).setFont('helvetica', 'italic').setFontSize(fs)
  doc.text(profile.footer || 'Thank you for your business!', W / 2, y + 6, { align: 'center' })
  return doc
}

export const billPdfFile = (bill, profile, size) =>
  new File([billPdf(bill, profile, size).output('blob')], `${bill.no}.pdf`, { type: 'application/pdf' })

export const downloadBillPdf = (bill, profile, size) => billPdf(bill, profile, size).save(`${bill.no}.pdf`)
