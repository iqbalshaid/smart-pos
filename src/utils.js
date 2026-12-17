import { paymentQrDataUrl } from './paymentQr'
export const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })

export const calcBill = (items, discount, gst) => {
  const subtotal = items.reduce((a, i) => a + i.qty * i.rate, 0)
  const cost = items.reduce((a, i) => a + i.qty * i.portalFee, 0)
  const discountAmt = Math.min(subtotal, Math.max(0, Number(discount) || 0))
  const taxable = subtotal - discountAmt
  const gstAmt = (taxable * (Number(gst) || 0)) / 100
  const total = Math.round((taxable + gstAmt) * 100) / 100
  return { subtotal, discountAmt, gstAmt, total, profit: taxable - cost }
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

const legacyPrintBill = (bill, profile, size = 'A4') => {
  // Hidden iframe instead of a popup window, so browser popup-blockers cannot stop printing.
  const frame = document.createElement('iframe')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  document.body.appendChild(frame)
  setTimeout(() => frame.remove(), 60000)
  const w = frame.contentWindow
  // The centre's standard invoice is always the full-width A4 design. Only
  // thermal printing uses the compact width.
  const width = size === 'Thermal' ? '78mm' : '190mm'
  const fs = size === 'Thermal' ? '11px' : '14px'
  const rows = bill.items
    .map((i, n) => `<tr><td>${n + 1}</td><td>${esc(i.name)}${i.acknowledgement ? `<br><small>(${esc(i.acknowledgement)})</small>` : ''}</td><td>${i.qty}</td><td>${i.rate}</td><td style="text-align:right">${(i.qty * i.rate).toFixed(2)}</td></tr>`)
    .join('')
  w.document.write(`<html><head><title>${esc(bill.no)}</title><style>
  body{font-family:Arial,sans-serif;font-size:${fs};width:${width};margin:10px auto;color:#111}
  h1{text-align:center;margin:0;color:#0e70ba;font-size:1.5em} .c{text-align:center;color:#555;font-size:.85em}
  table{width:100%;border-collapse:collapse;margin:10px 0} th{background:#0e70ba;color:#fff;text-align:left}
  th,td{padding:5px;border-bottom:1px dashed #ccc} .r{text-align:right} .t{font-weight:bold;font-size:1.15em}
  hr{border:0;border-top:2px dashed #0e70ba}</style></head><body>
  <h1>${esc(profile.name)}</h1>
  <div class="c">${esc(profile.address)}</div>
  <div class="c">${profile.phone ? 'Mob: ' + esc(profile.phone) : ''} ${profile.cscId ? '| CSC ID: ' + esc(profile.cscId) : ''} ${profile.gstin ? '| GSTIN: ' + esc(profile.gstin) : ''}</div><hr>
  <div style="display:flex;justify-content:space-between"><span>Bill No: <b>${esc(bill.no)}</b></span><span>Date: ${esc(bill.date)}</span></div>
  <div>Customer: <b>${esc(bill.customerName || 'Walk-in Customer')}</b> ${bill.mobile ? '(' + esc(bill.mobile) + ')' : ''}</div>
  <table><tr><th>#</th><th>Service</th><th>Qty</th><th>Rate</th><th class="r">Amount</th></tr>${rows}</table><hr>
  <div class="r">Subtotal: ${bill.subtotal.toFixed(2)}</div>
  ${bill.discountAmt ? `<div class="r">Discount: -${bill.discountAmt.toFixed(2)}</div>` : ''}
  ${bill.gstAmt ? `<div class="r">GST (${bill.gst}%): ${bill.gstAmt.toFixed(2)}</div>` : ''}
  <div class="r t">GRAND TOTAL: ₹${bill.total.toFixed(2)}</div>
  <div class="r">Paid: ₹${bill.paid.toFixed(2)} ${bill.total - bill.paid > 0 ? `| <b>Due: ₹${(bill.total - bill.paid).toFixed(2)}</b>` : ''}</div>
  <div class="c" style="margin-top:14px">${esc(profile.footer)}</div>
  </body></html>`)
  // Wait for the print document, then add the logo/address and remove the
  // old footer before opening the browser's print dialog.
  let opened = false
  frame.onload = () => {
    if (opened) return
    opened = true
    const doc = frame.contentDocument
    const brand = doc.querySelector('.brand')
    const customer = doc.querySelector('.customer')
    doc.querySelector('.footer')?.remove()
    if (customer && bill.customerAddress) customer.insertAdjacentHTML('beforeend', `<br><b>Address - ${esc(bill.customerAddress)}</b>`)

    // Match the supplied invoice's tall, narrow full-page proportions instead
    // of leaving a large unused part of the A4 page below the bill.
    const style = doc.createElement('style')
    style.textContent = `body{width:170mm!important;font-size:16px!important}.brand h1{font-size:2.55em!important;text-transform:uppercase}.items td{height:27px!important}.items .blank td{height:27px!important}.tail{display:grid;grid-template-columns:1.55fr .85fr}.tail span{height:20px;border-top:1px solid #111;border-right:1px solid #111}.tail span:nth-child(2n+1){border-left:0}.tail span:nth-child(2n){border-right:0}.sign{width:35%;padding-top:30px!important;padding-bottom:8px!important}`
    doc.head.append(style)
    const sign = doc.querySelector('.sign')
    if (sign) {
      const tail = doc.createElement('div')
      tail.className = 'tail'
      tail.innerHTML = '<span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span>'
      sign.before(tail)
    }

    const openPrint = () => { w.focus(); w.print() }
    if (!brand) return openPrint()
    brand.style.position = 'relative'
    const logo = doc.createElement('img')
    logo.src = `${location.origin}/logo.png`
    logo.alt = ''
    logo.style.cssText = 'position:absolute;left:6px;top:5px;width:45px;height:45px;object-fit:contain'
    logo.onload = openPrint
    logo.onerror = openPrint
    brand.prepend(logo)
  }
  w.document.close()
}

// A4 invoice layout matching the centre's printed bill format.
const oldPrintBill = (bill, profile, requestedSize = 'A4') => {
  // Keep the supplied invoice layout full-page. Thermal is the only compact format.
  const size = requestedSize === 'Thermal' ? 'Thermal' : 'A4'
  const frame = document.createElement('iframe')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  document.body.appendChild(frame)
  setTimeout(() => frame.remove(), 60000)

  const w = frame.contentWindow
  const width = size === 'Thermal' ? '78mm' : size === 'A5' ? '140mm' : '190mm'
  const fs = size === 'Thermal' ? '10px' : '13px'
  const rows = bill.items.map((i, n) => `<tr><td class="c">${n + 1}</td><td>${esc(i.name)}${i.acknowledgement ? `<br><small>(${esc(i.acknowledgement)})</small>` : ''}</td><td class="c">${i.qty}</td><td class="r">${Number(i.rate).toFixed(2)}</td><td class="r">${(i.qty * i.rate).toFixed(2)}</td></tr>`).join('')
  // Keep the service grid and signature at the bottom even if A5 was selected
  // earlier. This matches the supplied full-page invoice instead of producing
  // a short, compact receipt.
  const blanks = size === 'Thermal' ? '' : Array.from({ length: Math.max(0, 20 - bill.items.length) }, () => '<tr class="blank"><td></td><td></td><td></td><td></td></tr>').join('')
  const meta = [profile.phone && `Mobile No. - ${profile.phone}`, profile.email && `Email - ${profile.email}`].filter(Boolean).join('  |  ')
  const ids = [profile.cscId && `CSC ID ${profile.cscId}`, profile.sevaSetuId && `SEVA SETU ID ${profile.sevaSetuId}`, profile.gstin && `GSTIN ${profile.gstin}`].filter(Boolean).join('  |  ')
  const rounded = Math.round(Number(bill.total || 0))
  const rounding = rounded - Number(bill.total || 0)

  w.document.write(`<html><head><title>${esc(bill.no)}</title><style>
  @page{size:${size === 'A4' ? 'A4' : 'auto'};margin:7mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;font-size:${fs};width:${width};margin:0 auto;color:#111}.invoice{border:1px solid #111}.brand{text-align:center;border-bottom:1px solid #111;padding:4px 5px 3px}.brand h1{font-family:Georgia,serif;margin:0;font-size:1.9em;letter-spacing:.4px}.brand p{margin:1px 0;font-size:.85em}.bar{background:#062c61;color:#fff;text-align:center;font-weight:bold;padding:3px}.info{display:grid;grid-template-columns:1.55fr .85fr}.info>div{border-bottom:1px solid #111;padding:4px}.info>div+div{border-left:1px solid #111}.billto{padding:2px!important;background:#062c61;color:#fff;text-align:center;font-weight:bold;border-bottom:0!important}.customer{line-height:1.45}.date{line-height:1.7;font-size:.92em}table{width:100%;border-collapse:collapse}th,td{border:1px solid #111;padding:3px;vertical-align:top}th{background:#faedc6;text-align:center;font-size:.9em}.c{text-align:center}.r{text-align:right}.items td{height:22px}.items .blank td{height:20px;background:#f5f5f5}.bottom{display:grid;grid-template-columns:1.55fr .85fr}.note{border-right:1px solid #111;padding:5px;min-height:62px;line-height:1.55}.total div{display:flex;justify-content:space-between;border-bottom:1px solid #111;padding:3px 5px;font-weight:bold}.total div:last-child{border-bottom:0;background:#faedc6;font-size:1.05em}.sign{border-top:1px solid #111;margin-left:auto;width:35%;padding:30px 4px 5px;text-align:center;font-weight:bold}.footer{font-size:.75em;text-align:center;padding:3px}@media print{body{width:100%}}</style></head><body>
  <div class="invoice"><div class="brand"><h1>${esc(profile.name)}</h1><p><b>${esc(profile.address || '')}</b></p><p>${esc(meta)}</p><p>${esc(ids)}</p></div><div class="bar">INVOICE</div><div class="info"><div class="billto">BILL TO</div><div></div><div class="customer"><b>Name - ${esc(bill.customerName || 'Walk-in Customer')}</b><br>${bill.mobile ? `<b>Mobile No. - ${esc(bill.mobile)}</b>` : ''}</div><div class="date"><b>Date</b> &nbsp; ${esc(bill.date)}<br><b>Invoice No.</b> &nbsp; ${esc(bill.no)}</div></div><table class="items"><thead><tr><th style="width:12%">Sr. No.</th><th>Description</th><th style="width:14%">Quantity</th><th style="width:18%">Unit Price</th><th style="width:18%">Amount</th></tr></thead><tbody>${rows}${blanks}</tbody></table><div class="bottom"><div class="note">Note :-<br><b>* Payment must be made within 10 -15 days.</b><br><b>* You Can pay via Cash or online.</b></div><div class="total"><div><span>Total Amount</span><span>${Number(bill.total || 0).toFixed(2)}</span></div><div><span>Rounding off</span><span>${rounding.toFixed(2)}</span></div><div><span>Grand Total</span><span>${rounded.toFixed(2)}</span></div></div></div><div class="sign">Authorized Signatory</div><div class="footer">${esc(profile.footer || '')}</div></div>
  </body></html>`)
  let opened = false
  frame.onload = () => {
    if (opened) return
    opened = true
    const doc = frame.contentDocument
    const brand = doc.querySelector('.brand')
    const customer = doc.querySelector('.customer')
    doc.querySelector('.footer')?.remove()
    if (customer && bill.customerAddress) customer.insertAdjacentHTML('beforeend', `<br><b>Address - ${esc(bill.customerAddress)}</b>`)

    const openPrint = () => { w.focus(); w.print() }
    if (!brand) return openPrint()
    brand.style.position = 'relative'
    const logo = doc.createElement('img')
    logo.src = `${location.origin}/logo.png`
    logo.alt = ''
    logo.style.cssText = 'position:absolute;left:6px;top:4px;width:34px;height:34px;object-fit:contain'
    logo.onload = openPrint
    logo.onerror = openPrint
    brand.prepend(logo)
  }
  w.document.close()
}

/** Fixed full-page invoice matching the supplied printed bill layout. */
export const printBill = async (bill, profile) => {
  const frame = document.createElement('iframe')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  document.body.appendChild(frame)
  setTimeout(() => frame.remove(), 60000)

  // UPI block (QR for the amount still due) – replaces the old 'Note' box
  const due = Math.max(0, Number(bill.total || 0) - Number(bill.paid || 0))
  const qr = profile.upiId && due > 0 ? await paymentQrDataUrl({ ...bill, total: due, paid: 0 }, profile).catch(() => '') : ''
  const upiBlock = profile.upiId
    ? `<div style="display:flex;align-items:center;gap:2.5mm;font-weight:bold">${qr ? `<img src="${qr}" alt="UPI QR" style="width:17mm;height:17mm">` : ''}<div style="line-height:4.3mm"><div>Scan & Pay via UPI</div><div style="font-weight:normal">UPI ID: ${esc(profile.upiId)}</div><div style="font-weight:normal">${due > 0 ? `Amount Due: Rs. ${due.toFixed(2)}` : 'Paid in full'}</div></div></div>`
    : ''
  const w = frame.contentWindow
  const totalRows = 17
  const rows = bill.items.map((item, index) => `<tr><td>${index + 1}</td><td>${esc(item.name)}${item.acknowledgement ? `<br><small>(${esc(item.acknowledgement)})</small>` : ''}</td><td>${item.qty}</td><td>${Number(item.rate).toFixed(2)}</td><td>${(item.qty * item.rate).toFixed(2)}</td></tr>`).join('')
  const emptyRows = Array.from({ length: Math.max(0, totalRows - bill.items.length) }, () => '<tr class="empty"><td></td><td></td><td></td><td></td><td></td></tr>').join('')
  const meta = [profile.phone && `Mobile No. - ${profile.phone}`, profile.email && `Email - ${profile.email}`].filter(Boolean).join('  |  ')
  const ids = [profile.cscId && `CSC ID ${profile.cscId}`, profile.sevaSetuId && `SEVA SETU ID ${profile.sevaSetuId}`].filter(Boolean).join(' | ')
  const rounded = Math.round(Number(bill.total || 0))
  const rounding = rounded - Number(bill.total || 0)

  w.document.write(`<html><head><title>${esc(bill.no)}</title><style>
  @page{size:A4;margin:7mm}*{box-sizing:border-box}body{margin:0;font-family:Arial,sans-serif;color:#111}.invoice{width:150mm;height:244mm;margin:0 auto;border:1px solid #111;font-size:3.1mm}.head{height:36mm;position:relative;text-align:center;padding:2mm 4mm 1mm;border-bottom:1px solid #111}.head img{position:absolute;left:2mm;top:2mm;width:13mm;height:13mm;object-fit:contain}.head h1{font-family:Georgia,serif;font-size:7.2mm;line-height:7mm;margin:0;font-weight:700;text-transform:uppercase}.head p{margin:.4mm 0;font-size:2.8mm;line-height:3mm}.blue{height:7mm;background:#062c61;color:#fff;text-align:center;font-weight:bold;font-size:3.5mm;line-height:7mm}.bill{display:grid;grid-template-columns:1.55fr .85fr;height:22mm}.bill>div{border-bottom:1px solid #111;padding:1.5mm}.bill>div:nth-child(even){border-left:1px solid #111}.billto{height:7mm;background:#062c61;color:#fff;text-align:center;font-weight:bold;line-height:4mm;padding:1.5mm!important;border-bottom:0!important}.bill .blank{padding:0}.customer{font-weight:bold;line-height:4.5mm}.date{font-weight:bold;line-height:4.5mm;font-size:2.8mm}table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1px solid #111;padding:1mm;vertical-align:top}th{height:7mm;background:#faedc6;text-align:center;font-size:3.2mm}td:nth-child(1),td:nth-child(3){text-align:center}td:nth-child(4),td:nth-child(5){text-align:right}.items td{height:7mm}.items .empty td{height:7mm;background:#f5f5f5}.bottom{height:21mm;display:grid;grid-template-columns:1.55fr .85fr}.note{border-right:1px solid #111;padding:1.5mm;line-height:4.3mm;font-weight:bold}.note small{font-weight:normal}.totals div{height:7mm;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #111;padding:0 1.5mm;font-weight:bold}.totals div:last-child{background:#faedc6;border-bottom:0}.tail{height:31mm;display:grid;grid-template-columns:1.55fr .85fr;grid-template-rows:repeat(4,1fr)}.tail div{border-top:1px solid #ccc}.tail div:nth-child(even){border-left:1px solid #ccc}.signature{display:flex;align-items:end;justify-content:center;padding-bottom:2.5mm;font-weight:bold;border-left:1px solid #111!important}@media print{body{width:100%}}</style></head><body>
  <main class="invoice"><header class="head"><img src="${location.origin}/logo.png" alt=""><h1>${esc(profile.name)}</h1><p><b>${esc(profile.address || '')}</b></p><p>${esc(meta)}</p><p>${esc(ids)}</p></header><div class="blue">INVOICE</div><section class="bill"><div class="billto">BILL TO</div><div class="blank"></div><div class="customer">Name - ${esc(bill.customerName || 'Walk-in Customer')}<br>Address - ${esc(bill.customerAddress || '')}<br>Mobile No. - ${esc(bill.mobile || '')}</div><div class="date">Date &nbsp;&nbsp; ${esc(bill.date)}<br>Invoice No. &nbsp;&nbsp; ${esc(bill.no)}</div></section><table class="items"><thead><tr><th style="width:12%">Sr. No.</th><th>Description</th><th style="width:14%">Quantity</th><th style="width:18%">Unit Price</th><th style="width:18%">Amount</th></tr></thead><tbody>${rows}${emptyRows}</tbody></table><section class="bottom"><div class="note">${upiBlock}</div><div class="totals"><div><span>Total Amount</span><span>${Number(bill.total || 0).toFixed(2)}</span></div><div><span>Rounding off</span><span>${rounding.toFixed(2)}</span></div><div><span>Grand Total</span><span>${rounded.toFixed(2)}</span></div></div></section><section class="tail"><div></div><div></div><div></div><div></div><div></div><div></div><div></div><div class="signature">Authorized Signatory</div></section></main><script>window.onload=()=>window.print()</script></body></html>`)
  // Chrome otherwise drops the reference template's navy and cream fills from
  // printed output even when the dialog is set to colour.
  const tail = w.document.querySelector('.tail')
  if (tail) {
    tail.innerHTML = `<div class="signature">${esc(profile.signatory || 'Authorized Signatory')}</div>`
    tail.style.cssText = 'display:block;height:12mm;min-height:12mm;margin:0;border:0;position:relative'
    ;[['display', 'block'], ['height', '12mm'], ['min-height', '12mm'], ['margin-top', '0'], ['border-top', '0']].forEach(([property, value]) => tail.style.setProperty(property, value, 'important'))
    const signature = tail.firstElementChild
    signature.style.cssText = 'position:absolute;right:0;bottom:2mm;width:35%;text-align:center;font-weight:bold;border:0;padding:0'
  }
  const masterLogo = w.document.querySelector('.head img')
  if (masterLogo) masterLogo.src = profile.logoData || profile.logoUrl || `${location.origin}/logo.png`
  const extraHeader = w.document.querySelector('.head')
  if (extraHeader && Array.isArray(profile.invoiceFields)) profile.invoiceFields.filter((field) => (field.label || field.value) && (!field.position || field.position === 'Header')).forEach((field) => { const line = w.document.createElement('p'); line.textContent = `${field.label || ''}${field.label && field.value ? ' - ' : ''}${field.value || ''}`; extraHeader.append(line) })
  const extraCustomer = w.document.querySelector('.customer')
  if (extraCustomer && Array.isArray(profile.invoiceFields)) profile.invoiceFields.filter((field) => field.position === 'Customer Details' && (field.label || field.value)).forEach((field) => extraCustomer.insertAdjacentHTML('beforeend', `<br>${esc(field.label || '')}${field.label && field.value ? ' - ' : ''}${esc(field.value || '')}`))
  const masterNote = w.document.querySelector('.note')
  const masterNotes = Array.isArray(profile.paymentNotes) && profile.paymentNotes.length ? profile.paymentNotes : [profile.paymentNote1 || 'Payment must be made within 10 -15 days.', profile.paymentNote2 || 'You Can pay via Cash or online.']
  const extraNotes = Array.isArray(profile.invoiceFields) ? profile.invoiceFields.filter((field) => field.position === 'Notes' && (field.label || field.value)).map((field) => `${field.label || ''}${field.label && field.value ? ' - ' : ''}${field.value || ''}`) : []
  if (masterNote) masterNote.innerHTML = `<small>Note :-</small>${[...masterNotes.filter(Boolean), ...extraNotes].map((note) => `<br>* ${esc(note)}`).join('')}`
  const masterSignature = w.document.querySelector('.signature')
  if (masterSignature && profile.signatureData) masterSignature.innerHTML = `<img src="${profile.signatureData}" alt="Signature" style="max-width:28mm;max-height:10mm;display:block;margin:0 auto 1mm"><span>${esc(profile.signatory || 'Authorized Signatory')}</span>`
  const printStyle = w.document.createElement('style')
  printStyle.textContent = `html,body{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}.invoice{display:flex!important;flex-direction:column!important;height:244mm!important}.head img{width:17mm!important;height:17mm!important;top:2mm!important}.head h1{font-size:8mm!important;line-height:8mm!important}.head p{font-size:3.4mm!important;line-height:4.2mm!important;margin:.7mm 0!important}.blue,.billto{background:#062c61!important;color:#fff!important}.items th,.totals div:last-child{background:#faedc6!important}.tail{display:block!important;position:relative!important;height:20mm!important;min-height:20mm!important;margin-top:auto!important;border-top:1px solid #ccc!important;flex-shrink:0!important}.tail div:not(:last-child){display:none!important}.tail .signature{position:absolute!important;right:0!important;bottom:2mm!important;width:35%!important;height:auto!important;min-height:0!important;border:0!important;padding:0!important;display:block!important;text-align:center!important}`
  w.document.head.append(printStyle)
  w.document.close()
}

export const downloadCSV = (name, rows) => {
  const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' }))
  a.download = name
  a.click()
}
