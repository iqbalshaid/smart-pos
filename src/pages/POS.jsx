import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { nanoid } from '@reduxjs/toolkit'
import { api, setPrintSize, today } from '../store'
import { useProfile, useResource } from '../hooks'
import { calcBill, money, printBill } from '../utils'
import { toast } from '../toast'
import Icon from '../components/Icon.jsx'
import Modal from '../components/Modal.jsx'
import InvoiceUpiCard from '../components/InvoiceUpiCard.jsx'

const cats = ['All', 'Government', 'Banking', 'Insurance', 'Recharge', 'Certificate', 'Print', 'Other']

// POS talks to the bills sheet only (to create a bill). The service list comes from the cached copy; the
// services sheet is read just once, and only if that cache is still empty.
export default function POS() {
  const dispatch = useDispatch()
  const svc = useSelector((s) => s.services)
  const services = svc.items
  const profile = useProfile()
  const bills = useResource('bills')
  const customers = useResource('customers')
  const size = useSelector((s) => s.ui.printSize)
  const [cat, setCat] = useState('All')
  const [cust, setCust] = useState({ mobile: '', name: '', address: '' })
  const [items, setItems] = useState([])
  const [selected, setSelected] = useState([])
  const [serviceSearch, setServiceSearch] = useState('')
  const [opt, setOpt] = useState({ discount: 0, gst: 0, mode: 'Cash', paid: '' })
  const [held, setHeld] = useState([])
  const [saving, setSaving] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyPage, setHistoryPage] = useState(0)
  const [customerDetails, setCustomerDetails] = useState(null)
  const [newCustomer, setNewCustomer] = useState(null)
  const [customerSaving, setCustomerSaving] = useState(false)

  useEffect(() => { if (!services.length && svc.status === 'idle') dispatch(api.services.fetchAll()) }, []) // eslint-disable-line

  const list = services.filter((s) => cat === 'All' || s.category === cat)
  const shownServices = list.filter((s) => s.name.toLowerCase().includes(serviceSearch.toLowerCase()))
  const customerBills = cust.mobile.length === 10 ? bills.items.filter((bill) => bill.mobile === cust.mobile) : []
  const billsPerPage = 10
  const historyPages = Math.ceil(customerBills.length / billsPerPage)
  const visibleBills = customerBills.slice(historyPage * billsPerPage, (historyPage + 1) * billsPerPage)
  const detailBills = customerDetails ? bills.items.filter((bill) => bill.mobile === customerDetails.mobile) : []
  const detailSales = detailBills.reduce((sum, bill) => sum + bill.total, 0)
  const detailDue = detailBills.reduce((sum, bill) => sum + Math.max(0, bill.total - bill.paid), 0)
  const calc = calcBill(items, opt.discount, opt.gst)
  const paid = opt.paid === '' ? calc.total : Math.min(Number(opt.paid), calc.total)
  const invoiceFields = Array.isArray(profile.invoiceFields) ? profile.invoiceFields.filter((field) => field.label || field.value) : []

  const pick = (id) => {
    const service = services.find((item) => item.id === id)
    if (!service) return
    setSelected((current) => current.some((item) => item.id === id)
      ? current.filter((item) => item.id !== id)
      : [...current, { id, qty: 1, price: service.rate, acknowledgement: '' }])
  }
  const updateSelected = (id, changes) => setSelected((current) => current.map((item) => item.id === id ? { ...item, ...changes } : item))
  const setCustomerMobile = (mobile) => {
    const savedCustomer = mobile.length === 10 ? customers.items.find((customer) => customer.mobile === mobile) : null
    const previous = mobile.length === 10 ? bills.items.find((bill) => bill.mobile === mobile && bill.customerName) : null
    const knownCustomer = savedCustomer
    setCust({ mobile, name: knownCustomer ? knownCustomer.name : '', address: knownCustomer?.address || '' })
    setHistoryPage(0)
    if (knownCustomer) {
      toast.success('This customer already exists.')
      setCustomerDetails(knownCustomer)
    } else if (mobile.length === 10) {
      setNewCustomer({ mobile, name: previous?.customerName || '', address: previous?.customerAddress || '' })
    }
  }
  const saveNewCustomer = async (e) => {
    e.preventDefault()
    setCustomerSaving(true)
    try {
      const saved = await dispatch(api.customers.create({ ...newCustomer, createdAt: today() })).unwrap()
      setCust({ mobile: saved.mobile, name: saved.name, address: saved.address || '' })
      setNewCustomer(null)
      toast.success('Customer added. Continue creating the bill.')
    } catch (err) { toast.error('Could not save customer: ' + (err.message || err)) }
    setCustomerSaving(false)
  }
  const add = () => {
    if (!selected.length) return toast.error('Select at least one service first.')
    const missingAck = selected.find((item) => services.find((service) => service.id === item.id)?.ackRequired && !item.acknowledgement.trim())
    if (missingAck) return toast.error('Enter the acknowledgement number for every required service.')
    const newItems = selected.map((item) => {
      const service = services.find((entry) => entry.id === item.id)
      return { name: service.name, qty: Number(item.qty) || 1, rate: Number(item.price) || 0, portalFee: service.portalFee, acknowledgement: item.acknowledgement.trim() }
    })
    setItems([...items, ...newItems])
    setSelected([])
  }
  const reset = () => { setItems([]); setCust({ mobile: '', name: '', address: '' }); setOpt({ discount: 0, gst: 0, mode: 'Cash', paid: '' }) }

  const generate = async () => {
    if (!items.length) return toast.error('Add at least one service to the bill first.')
    const bill = {
      id: nanoid(), date: today(), customerName: cust.name, mobile: cust.mobile, customerAddress: cust.address, items,
      discount: Number(opt.discount) || 0, gst: Number(opt.gst) || 0, mode: opt.mode, status: 'Pending',
      ...calc, paid, payments: paid > 0 ? [{ date: today(), mode: opt.mode, amt: paid }] : [],
    }
    setSaving(true)
    try {
      const saved = await dispatch(api.bills.create(bill)).unwrap()
      await dispatch(api.works.create({
        id: nanoid(), billId: saved.id, customerName: saved.customerName || 'Walk-in Customer', mobile: saved.mobile || '',
        service: saved.items.map((item) => item.name).join(', '), dueDate: saved.date, status: 'Pending', docsPending: '',
        notes: `Created automatically from bill ${saved.no}`, files: [], createdAt: today(),
      })).unwrap()
      reset()
      toast.success(`Bill ${saved.no} saved.`)
      // The Apps Script assigns the unique invoice number while saving. Print
      // only the returned bill, never the draft preview, so the invoice header
      // always shows that real number.
      printBill(saved, profile, size)
    } catch (e) {
      toast.error('Could not save the bill to the sheet: ' + (e.message || e))
    }
    setSaving(false)
  }

  const hold = () => { if (items.length) { setHeld([...held, { cust, items, opt }]); reset() } }
  const resume = (i) => { const h = held[i]; setCust(h.cust); setItems(h.items); setOpt(h.opt); setHeld(held.filter((_, k) => k !== i)) }

  const preview = { no: 'DRAFT', date: today(), customerName: cust.name, mobile: cust.mobile, customerAddress: cust.address, items, discount: opt.discount, gst: opt.gst, ...calc, paid }

  return (
    <>
      <h1 className="title">POS Billing</h1>
      <div className="toolbar">
        <button className="btn" onClick={hold}><Icon name="pause" />Hold Bill</button>
        {held.map((h, i) => <button key={i} className="btn ghost" onClick={() => resume(i)}>Resume #{i + 1} ({h.cust.name || 'Walk-in'})</button>)}
        <span className="spacer" />
        <label>Print Size: <select value={size} onChange={(e) => dispatch(setPrintSize(e.target.value))}><option value="A4">A4 / Full Page</option><option value="A5">A5</option><option value="Thermal">Thermal 80mm</option></select></label>
      </div>

      <div className="grid2 pos">
        <div>
          <div className="card">
            <h3><span><Icon name="user" />Customer Details</span></h3>
            <div className="customer-form">
              <label>Mobile Number<input maxLength={10} value={cust.mobile} onChange={(e) => setCustomerMobile(e.target.value.replace(/\D/g, ''))} placeholder="10-digit mobile number" /></label>
              <label>Customer Name<input value={cust.name} onChange={(e) => setCust({ ...cust, name: e.target.value })} placeholder="e.g. Ramesh Kumar (or Walk-in)" /></label>
              <label>Address<input value={cust.address} onChange={(e) => setCust({ ...cust, address: e.target.value })} placeholder="Customer address" /></label>
            </div>
            {customerBills.length > 0 && (
              <div className="customer-history">
                <span><b>{cust.name || customerBills[0].customerName || 'Customer'}</b> — {customerBills.length} previous bill{customerBills.length === 1 ? '' : 's'}</span>
                <button className="btn sm" onClick={() => { setHistoryPage(0); setHistoryOpen(true) }}>View Previous Bills</button>
              </div>
            )}
          </div>

          <div className="card">
            <h3><span><Icon name="plus" />Add Services to Bill</span></h3>
            <div className="chips">{cats.map((c) => <button key={c} className={'chip' + (cat === c ? ' on' : '')} onClick={() => setCat(c)}>{c}</button>)}</div>
            <input className="search service-search-input" value={serviceSearch} onChange={(e) => setServiceSearch(e.target.value)} placeholder="Search & select service..." aria-label="Search services" />
            <small className="muted service-search-help">Type a service name, then click its matching service box below.</small>
            <div className="tiles">
              {shownServices.map((s) => (
                <button key={s.id} className={'tile' + (selected.some((item) => item.id === s.id) ? ' on' : '')} onClick={() => pick(s.id)}>
                  <span>{s.name}</span><b>{money(s.rate)}</b>
                </button>
              ))}
              {list.length === 0 && <small className="muted">{services.length ? 'No services in this category' : 'No services yet — add them in Services & Rates'}</small>}
            </div>
            {selected.map((choice) => {
              const service = services.find((item) => item.id === choice.id)
              return <div className="selected-service" key={choice.id}>
                <div className="between"><b>{service.name}</b><button className="x" onClick={() => pick(choice.id)} aria-label={`Remove ${service.name}`}><Icon name="x" /></button></div>
                <div className="form2">
                  <div>
                    <label>Qty<input type="number" min="1" value={choice.qty} onChange={(e) => updateSelected(choice.id, { qty: e.target.value })} /></label>
                    {service.ackRequired && <label>Acknowledgement Number<input value={choice.acknowledgement} onChange={(e) => updateSelected(choice.id, { acknowledgement: e.target.value })} placeholder="Enter acknowledgement number" /></label>}
                  </div>
                  <label>Price (Rs.)<input type="number" value={choice.price} onChange={(e) => updateSelected(choice.id, { price: e.target.value })} placeholder="Enter price" /></label>
                </div>
              </div>
            })}
            <button className="btn primary full" onClick={add}>+ Add Selected Services to Bill</button>
          </div>

          <div className="card">
            <h3><span><Icon name="calculator" />Bill Options</span></h3>
            <div className="form3">
              <label>Discount Amount (₹)<input type="number" min="0" value={opt.discount} onChange={(e) => setOpt({ ...opt, discount: e.target.value })} /></label>
              <label>GST (%)<select value={opt.gst} onChange={(e) => setOpt({ ...opt, gst: e.target.value })}>{[0, 5, 12, 18].map((g) => <option key={g} value={g}>{g}%{g === 0 ? ' (Exempt)' : ''}</option>)}</select></label>
              <label>Payment Mode<select value={opt.mode} onChange={(e) => setOpt({ ...opt, mode: e.target.value })}><option>Cash</option><option>UPI</option><option>Card</option></select></label>
            </div>
            <label>Amount Received (₹) — any balance goes to Pending Dues
              <input type="number" value={opt.paid} onChange={(e) => setOpt({ ...opt, paid: e.target.value })} placeholder={`Full: ${calc.total}`} />
            </label>
            <div className="toolbar">
              <button className="btn success grow" disabled={saving} onClick={generate}>{saving ? 'Saving…' : <><Icon name="receipt" />Generate Bill</>}</button>
              <button className="btn" onClick={reset}><Icon name="rotate" />Reset Form</button>
            </div>
          </div>
        </div>

        <div className="card preview">
          <h3>Bill Preview <small className="muted">Live Format</small></h3>
          <div className={`paper invoice-paper size-${size}`}>
            <div className="invoice-brand"><img className="invoice-logo" src={profile.logoData || profile.logoUrl || '/logo.png'} alt="" /><h2>{profile.name}</h2><p>{profile.address}</p><p>{profile.phone && `Mobile No. - ${profile.phone}`} {profile.email && ` | Email - ${profile.email}`}</p><p>{profile.cscId && `CSC ID ${profile.cscId}`} {profile.sevaSetuId && ` | SEVA SETU ID ${profile.sevaSetuId}`}</p>{invoiceFields.filter((field) => !field.position || field.position === 'Header').map((field, i) => <p key={i}>{field.label}{field.label && field.value ? ' - ' : ''}{field.value}</p>)}</div>
            <div className="invoice-strip">INVOICE</div>
            <div className="invoice-info"><div><b>BILL TO</b><span>Name - {cust.name || 'Walk-in Customer'}</span><span>Address - {cust.address || '—'}</span><span>Mobile No. - {cust.mobile || '—'}</span>{invoiceFields.filter((field) => field.position === 'Customer Details').map((field, i) => <span key={i}>{field.label}{field.label && field.value ? ' - ' : ''}{field.value}</span>)}</div><div><span>Date - {today()}</span><span>Invoice No. - DRAFT</span></div></div>
            <table className="ptable">
              <thead><tr><th>#</th><th>Service</th><th>Qty</th><th>Rate</th><th className="r">Amount</th><th /></tr></thead>
              <tbody>
                {items.length === 0 && <tr><td colSpan="6" className="muted center">No services added yet</td></tr>}
                {items.map((i, n) => (
                  <tr key={n}><td>{n + 1}</td><td>{i.name}{i.acknowledgement && <><br /><small>({i.acknowledgement})</small></>}</td><td>{i.qty}</td><td>{i.rate}</td><td className="r">{(i.qty * i.rate).toFixed(2)}</td>
                    <td><button className="x" onClick={() => setItems(items.filter((_, k) => k !== n))} aria-label="Remove item"><Icon name="x" /></button></td></tr>
                ))}
                {Array.from({ length: Math.max(0, 16 - items.length) }, (_, n) => <tr className="invoice-empty-row" key={`empty-${n}`}><td></td><td></td><td></td><td></td><td></td><td></td></tr>)}
              </tbody>
            </table>
            <div className="invoice-bottom"><InvoiceUpiCard bill={preview} profile={profile} /><div className="invoice-totals"><div>Subtotal <b>{money(calc.subtotal)}</b></div>
            {calc.discountAmt > 0 && <div className="r">Discount: -{money(calc.discountAmt)}</div>}
            {calc.gstAmt > 0 && <div className="r">GST: {money(calc.gstAmt)}</div>}
            <div className="grand">Grand Total <b>{money(calc.total)}</b></div>
            {calc.total - paid > 0 && <div className="due">Due <b>{money(calc.total - paid)}</b></div>}</div></div>
            <div className="invoice-sign">{profile.signatureData && <img src={profile.signatureData} alt="Signature" style={{ maxWidth: 100, maxHeight: 36, display: 'block', margin: '0 auto 4px' }} />}{profile.signatory}</div>
          </div>
          <div className="muted center" style={{ marginBottom: 6 }}><small>Preview size: {size === 'Thermal' ? 'Thermal 80mm' : size}</small></div>
          <button className="btn full" onClick={() => toast.error('First Generate Bill. The invoice number is assigned while saving to Google Sheet.')}><Icon name="printer" />Print after Generate Bill</button>
        </div>
      </div>
      {customerDetails && (
        <Modal title="Existing Customer Details" onClose={() => setCustomerDetails(null)}>
          <div className="customer-summary">
            <div><small>Customer Name</small><b>{customerDetails.name || 'Walk-in Customer'}</b></div>
            <div><small>Mobile Number</small><b>{customerDetails.mobile}</b></div>
            {customerDetails.createdAt && <div><small>Customer Since</small><b>{customerDetails.createdAt}</b></div>}
          </div>
          <div className="customer-totals">
            <div><small>Previous Bills</small><b>{detailBills.length}</b></div>
            <div><small>Total Billing</small><b>{money(detailSales)}</b></div>
            <div><small>Pending Due</small><b>{money(detailDue)}</b></div>
          </div>
          {detailBills.length > 0 && <>
            <h4 className="modal-subtitle">Recent Bills</h4>
            <div className="history-table"><table>
              <thead><tr><th>Bill</th><th>Date</th><th className="r">Total</th><th className="r">Due</th></tr></thead>
              <tbody>{detailBills.slice(0, 5).map((bill) => <tr key={bill.id}><td>{bill.no}</td><td>{bill.date}</td><td className="r">{money(bill.total)}</td><td className="r">{money(Math.max(0, bill.total - bill.paid))}</td></tr>)}</tbody>
            </table></div>
          </>}
          <button className="btn primary full" onClick={() => { setCustomerDetails(null); if (detailBills.length) { setHistoryPage(0); setHistoryOpen(true) } }}>{detailBills.length ? 'View All Previous Bills' : 'Continue Billing'}</button>
        </Modal>
      )}
      {newCustomer && (
        <Modal title="Add New Customer" onClose={() => setNewCustomer(null)}>
          <form onSubmit={saveNewCustomer}>
            <p className="muted">This mobile number is not saved as a customer yet.</p>
            <label>Customer Name<input required autoFocus value={newCustomer.name} onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })} /></label>
            <label>Mobile Number<input required readOnly value={newCustomer.mobile} /></label>
            <label>Address<input value={newCustomer.address} onChange={(e) => setNewCustomer({ ...newCustomer, address: e.target.value })} /></label>
            <button className="btn primary full" disabled={customerSaving}>{customerSaving ? 'Saving…' : 'Save Customer'}</button>
          </form>
        </Modal>
      )}
      {historyOpen && (
        <Modal title={`Previous Bills — ${cust.name || cust.mobile}`} onClose={() => setHistoryOpen(false)}>
          <div className="history-table">
            <table>
              <thead><tr><th>Bill No</th><th>Date</th><th>Services</th><th className="r">Total</th><th className="r">Due</th></tr></thead>
              <tbody>
                {visibleBills.map((bill) => (
                  <tr key={bill.id}>
                    <td><b>{bill.no}</b></td><td>{bill.date}</td><td>{bill.items.map((item) => item.name).join(', ')}</td>
                    <td className="r">{money(bill.total)}</td><td className="r">{money(Math.max(0, bill.total - bill.paid))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="history-pagination">
            <button className="btn sm" disabled={historyPage === 0} onClick={() => setHistoryPage(historyPage - 1)} aria-label="Previous bills">←</button>
            <small>Page {historyPage + 1} of {historyPages}</small>
            <button className="btn sm" disabled={historyPage >= historyPages - 1} onClick={() => setHistoryPage(historyPage + 1)} aria-label="Next bills">→</button>
          </div>
        </Modal>
      )}
    </>
  )
}
