// Loaded only in demo/local mode. These rows are never sent to Google Sheets.
import { DEFAULT_PROFILE } from './defaults'

const dateAtOffset = (offset) => {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const TODAY = dateAtOffset(0)
const YESTERDAY = dateAtOffset(-1)
const THREE_DAYS_AGO = dateAtOffset(-3)
const TOMORROW = dateAtOffset(1)
const IN_THREE_DAYS = dateAtOffset(3)

export const DEMO_DATA = {
  customers: [
    { id: 'demo-customer-1', name: 'Rahul Verma', mobile: '9876543210', createdAt: THREE_DAYS_AGO, address: 'Shankar Nagar, Raipur' },
    { id: 'demo-customer-2', name: 'Pooja Sahu', mobile: '9987654321', createdAt: YESTERDAY, address: 'Birgaon, Raipur' },
    { id: 'demo-customer-3', name: 'Aman Khan', mobile: '9123456780', createdAt: TODAY, address: 'Mowa, Raipur' },
  ],
  services: [
    { id: 'demo-service-1', name: 'PAN Card Apply', category: 'Government', portalFee: 107, rate: 150, docs: ['Aadhaar Card', 'Photo'], ackRequired: true },
    { id: 'demo-service-2', name: 'Aadhaar Print', category: 'Print', portalFee: 0, rate: 30, docs: ['Aadhaar Number'], ackRequired: false },
    { id: 'demo-service-3', name: 'Income Certificate', category: 'Certificate', portalFee: 30, rate: 100, docs: ['Aadhaar Card', 'Income Proof'], ackRequired: true },
    { id: 'demo-service-4', name: 'Electricity Bill Payment', category: 'Recharge', portalFee: 0, rate: 20, docs: ['Consumer Number'], ackRequired: false },
  ],
  bills: [
    { id: 'demo-bill-1', no: 'SP-0003', date: TODAY, customerName: 'Aman Khan', mobile: '9123456780', customerAddress: 'Mowa, Raipur', items: [{ id: 'demo-service-4', name: 'Electricity Bill Payment', qty: 1, rate: 20, portalFee: 0, acknowledgement: '' }], discount: 0, gst: 0, mode: 'Card', subtotal: 20, discountAmt: 0, gstAmt: 0, total: 20, paid: 20, payments: [{ amt: 20, mode: 'Card', date: TODAY }], profit: 20, status: 'Paid' },
    { id: 'demo-bill-2', no: 'SP-0002', date: YESTERDAY, customerName: 'Pooja Sahu', mobile: '9987654321', customerAddress: 'Birgaon, Raipur', items: [{ id: 'demo-service-3', name: 'Income Certificate', qty: 1, rate: 100, portalFee: 30, acknowledgement: 'INC-45821' }], discount: 0, gst: 0, mode: 'UPI', subtotal: 100, discountAmt: 0, gstAmt: 0, total: 100, paid: 100, payments: [{ amt: 100, mode: 'UPI', date: YESTERDAY }], profit: 70, status: 'Paid' },
    { id: 'demo-bill-3', no: 'SP-0001', date: THREE_DAYS_AGO, customerName: 'Rahul Verma', mobile: '9876543210', customerAddress: 'Shankar Nagar, Raipur', items: [{ id: 'demo-service-1', name: 'PAN Card Apply', qty: 1, rate: 150, portalFee: 107, acknowledgement: 'PAN-10234' }, { id: 'demo-service-2', name: 'Aadhaar Print', qty: 1, rate: 30, portalFee: 0, acknowledgement: '' }], discount: 0, gst: 0, mode: 'Cash', subtotal: 180, discountAmt: 0, gstAmt: 0, total: 180, paid: 100, payments: [{ amt: 100, mode: 'Cash', date: THREE_DAYS_AGO }], profit: 73, status: 'Due' },
  ],
  works: [
    { id: 'demo-work-1', customerName: 'Aman Khan', mobile: '9123456780', service: 'Income Certificate', dueDate: IN_THREE_DAYS, status: 'In Progress', docsPending: 'Income proof', notes: 'Customer will bring documents tomorrow.', files: [], createdAt: YESTERDAY },
    { id: 'demo-work-2', customerName: 'Rahul Verma', mobile: '9876543210', service: 'PAN Card Apply', dueDate: TOMORROW, status: 'Completed', docsPending: '', notes: 'Acknowledgement shared.', files: [], createdAt: THREE_DAYS_AGO },
    { id: 'demo-work-3', customerName: 'Pooja Sahu', mobile: '9987654321', service: 'Electricity Bill Payment', dueDate: TOMORROW, status: 'Pending', docsPending: '', notes: 'Application submitted for processing.', files: [], createdAt: TODAY },
  ],
  enquiries: [
    { id: 'demo-enquiry-1', date: TODAY, name: 'Neha Patel', mobile: '9001122334', service: 'Ration Card', note: 'Asked about documents.', done: false },
    { id: 'demo-enquiry-2', date: THREE_DAYS_AGO, name: 'Vijay Yadav', mobile: '9898989898', service: 'Insurance Premium', note: 'Follow up next week.', done: true },
  ],
  expenses: [
    { id: 'demo-expense-1', date: TODAY, category: 'Shop Rent', item: 'Shop premises rent', amount: 5000, note: 'Current month rent' },
    { id: 'demo-expense-2', date: YESTERDAY, category: 'Stationery', item: 'A4 paper and printer ink', amount: 350, note: 'Office supplies' },
  ],
  collegeForms: [
    { id: 'demo-college-1', name: 'Anjali Sharma', fatherName: 'Rakesh Sharma', motherName: 'Sunita Sharma', userId: 'anjali.sharma26', password: 'Demo@123', class10Board: 'CBSE', class10Percentage: 88.4, class10School: 'Kendriya Vidyalaya Raipur', class12Board: 'CBSE', class12Percentage: 84.2, class12School: 'Kendriya Vidyalaya Raipur', createdAt: TODAY },
    { id: 'demo-college-2', name: 'Rohan Patel', fatherName: 'Mahesh Patel', motherName: 'Kavita Patel', userId: 'rohan.patel26', password: 'Demo@456', class10Board: 'CGBSE', class10Percentage: 79.6, class10School: 'Government Higher Secondary School', class12Board: 'CGBSE', class12Percentage: 76.8, class12School: 'Government Higher Secondary School', createdAt: YESTERDAY },
  ],
  profile: [{ ...DEFAULT_PROFILE, id: 'main' }],
}
