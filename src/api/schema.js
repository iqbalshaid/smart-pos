// One entry per spreadsheet ("stage"). `cols` is the header row of the sheet — the first column is always `id`.
//   num  -> read back as numbers      json -> stored as JSON text in one cell      bool -> stored as true/false
//   newestFirst -> sheet keeps rows in the order they were added; the app shows the latest first
export const SCHEMA = {
  users: { cols: ['id', 'username', 'password'] },
  customers: { cols: ['id', 'name', 'mobile', 'createdAt', 'address'] },
  services: { cols: ['id', 'name', 'category', 'portalFee', 'rate', 'docs', 'ackRequired'], num: ['portalFee', 'rate'], json: ['docs'], bool: ['ackRequired'] },
  bills: {
    cols: ['id', 'no', 'date', 'customerName', 'mobile', 'items', 'discount', 'gst', 'mode', 'subtotal', 'discountAmt', 'gstAmt', 'total', 'paid', 'payments', 'profit', 'status', 'customerAddress'],
    num: ['discount', 'gst', 'subtotal', 'discountAmt', 'gstAmt', 'total', 'paid', 'profit'],
    json: ['items', 'payments'],
    newestFirst: true,
  },
  works: {
    cols: ['id', 'customerName', 'mobile', 'service', 'dueDate', 'status', 'docsPending', 'notes', 'files', 'createdAt', 'billId'],
    json: ['files'],
    newestFirst: true,
  },
  enquiries: { cols: ['id', 'date', 'name', 'mobile', 'service', 'note', 'done'], bool: ['done'], newestFirst: true },
  expenses: { cols: ['id', 'date', 'category', 'amount', 'note', 'item'], num: ['amount'], newestFirst: true },
  collegeForms: { cols: ['id', 'name', 'fatherName', 'motherName', 'userId', 'password', 'class10Board', 'class10Percentage', 'class10School', 'class12Board', 'class12Percentage', 'class12School', 'createdAt', 'mobile'], num: ['class10Percentage', 'class12Percentage'], newestFirst: true },
  // New fields stay at the end so existing Google Sheet profile rows keep their values.
  profile: { cols: ['id', 'name', 'address', 'phone', 'vle', 'cscId', 'gstin', 'footer', 'email', 'sevaSetuId', 'logoUrl', 'paymentNote1', 'paymentNote2', 'signatory', 'logoData', 'paymentNotes', 'signatureData', 'invoiceFields', 'upiId', 'upiName'], json: ['paymentNotes', 'invoiceFields'] },
}

// Which sheet(s) each page talks to. A page never calls any other sheet.
export const PAGE_SHEETS = {
  dashboard: ['bills', 'works', 'customers', 'services', 'expenses'], // read-only summary
  pos: ['bills', 'customers'], // customer lookup plus bill history; service list comes from the cached copy
  history: ['bills', 'works'],
  works: ['works', 'files'], // `files` = the private Google Drive folder with this page's photos / PDFs
  'pending-work': ['works', 'files'],
  'pending-docs': ['works', 'files'],
  dues: ['bills'],
  enquiries: ['enquiries'],
  customers: ['customers'],
  services: ['services'],
  expenses: ['expenses'],
  'college-forms': ['collegeForms', 'enquiries'],
  reports: ['bills', 'expenses'], // read-only
  profile: ['profile'],
}
