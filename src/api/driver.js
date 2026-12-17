import { track } from '../loading'
import { SCHEMA } from './schema'
import { DEMO_DATA } from './demoData'

const URL = import.meta.env.VITE_SHEETS_URL || import.meta.env.SHEETS_URL
const TOKEN = import.meta.env.VITE_SHEETS_TOKEN || import.meta.env.SHEETS_TOKEN || ''

/** true once VITE_SHEETS_URL is set in .env.local — otherwise the app runs on a local copy of the "sheets". */
export const sheetsEnabled = Boolean(URL)

// ---- every cell in a sheet is text, so rows are converted to/from plain strings ----
export const encode = (res, row) => {
  const s = SCHEMA[res]
  const out = {}
  s.cols.forEach((c) => {
    let v = row[c]
    if (s.json?.includes(c)) v = JSON.stringify(v ?? [])
    else if (s.bool?.includes(c)) v = v ? 'true' : 'false'
    out[c] = v == null ? '' : String(v)
  })
  return out
}

export const decode = (res, rec) => {
  const s = SCHEMA[res]
  const out = {}
  s.cols.forEach((c) => {
    let v = rec[c]
    if (s.json?.includes(c)) {
      try { v = v === '' || v == null ? [] : JSON.parse(v) } catch { v = [] }
    } else if (s.num?.includes(c)) v = Number(v) || 0
    else if (s.bool?.includes(c)) v = String(v).toLowerCase() === 'true'
    else v = v == null ? '' : String(v)
    out[c] = v
  })
  return out
}

// ---- Google Sheets (Apps Script web app) ----
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function postOnce(body) {
  const r = await fetch(URL, {
    method: 'POST',
    // text/plain keeps this a "simple" request, so the browser does not need a CORS preflight
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ token: TOKEN, ...body }),
  })
  if (!r.ok) throw new Error(`Google request failed (${r.status})`)
  const j = await r.json()
  if (!j.ok) throw new Error(j.error || 'Google error')
  return j.data
}

// A short Apps Script lock can occur when two staff members save at once.
// Retry only before surfacing it; other errors should be shown immediately.
async function postWithRetry(body) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await postOnce(body)
    } catch (err) {
      const temporaryLock = /lock timeout|sheet is busy|another process was holding the lock/i.test(String(err?.message || err))
      if (!temporaryLock || attempt >= 2) throw err
      await delay(400 * (attempt + 1))
    }
  }
}

// every request goes through track(): the page loader stays up until it has succeeded or failed
const post = (body) => track(postWithRetry(body))

const call = (res, action, extra = {}) => post({ resource: res, action, cols: SCHEMA[res].cols, ...extra })

/** Photos / PDFs in the private Google Drive folder (uploadFile, getFile, deleteFile). */
export const driveCall = (action, extra = {}) => post({ resource: 'files', action, ...extra })

const sheets = {
  list: (res) => call(res, 'list'),
  create: (res, row) => call(res, 'create', { row }),
  createMany: (res, rows) => call(res, 'createMany', { rows }),
  update: (res, row) => call(res, 'update', { row }),
  upsert: (res, row) => call(res, 'upsert', { row }),
  remove: (res, id) => call(res, 'delete', { id }),
}

// ---- local stand-in that behaves exactly like the sheets (used until the sheet URL is added) ----
const key = (r) => `smartpos_sheet_${r}`
const read = (r) => JSON.parse(localStorage.getItem(key(r)) || '[]')
const write = (r, a) => localStorage.setItem(key(r), JSON.stringify(a))
const nextBillNo = (rows) => 'SP-' + String(Math.max(0, ...rows.map((x) => parseInt(String(x.no).replace(/\D/g, ''), 10) || 0)) + 1).padStart(4, '0')

// Seed once in local mode. As soon as a Google Sheet URL is supplied, this is
// skipped and the client data is read exclusively from that Sheet.
;(function seedDemoData() {
  if (sheetsEnabled || localStorage.getItem('smartpos_demo_seeded')) return
  const hasAnyData = Object.keys(SCHEMA).some((resource) => read(resource).length > 0)
  if (!hasAnyData) Object.entries(DEMO_DATA).forEach(([resource, rows]) => write(resource, rows.map((row) => encode(resource, row))))
  localStorage.setItem('smartpos_demo_seeded', '1')
})()

// Demo installations created before College Form Records was added need just
// this new sample collection, without resetting any other local demo changes.
;(function seedCollegeFormDemo() {
  if (sheetsEnabled || localStorage.getItem('smartpos_college_forms_demo_seeded')) return
  if (read('collegeForms').length === 0) write('collegeForms', DEMO_DATA.collegeForms.map((row) => encode('collegeForms', row)))
  localStorage.setItem('smartpos_college_forms_demo_seeded', '1')
})()

;(function migrateOldData() {
  // data saved by the first version of the app (one big localStorage object) is moved into the per-sheet copies
  if (localStorage.getItem('smartpos_sheet_migrated')) return
  localStorage.setItem('smartpos_sheet_migrated', '1')
  try {
    const old = JSON.parse(localStorage.getItem('smartpos_pos_state_v1'))
    if (!old) return
    const oldestFirst = (a) => [...(a || [])].reverse()
    write('services', (old.services || []).map((x) => encode('services', x)))
    write('customers', (old.customers || []).map((x) => encode('customers', x)))
    write('bills', oldestFirst(old.bills?.list).map((x) => encode('bills', x)))
    write('works', oldestFirst(old.works).map((x) => encode('works', x)))
    write('enquiries', oldestFirst(old.enquiries).map((x) => encode('enquiries', x)))
    write('expenses', oldestFirst(old.expenses).map((x) => encode('expenses', x)))
    if (old.profile) {
      write('profile', [encode('profile', { ...old.profile, id: 'main' })])
      if (old.profile.printSize) {
        const c = JSON.parse(localStorage.getItem('smartpos_cache_v2') || '{}')
        localStorage.setItem('smartpos_cache_v2', JSON.stringify({ ...c, printSize: old.profile.printSize }))
      }
    }
  } catch { /* nothing to migrate */ }
})()

const local = {
  async list(res) {
    return read(res)
  },
  async create(res, rec) {
    const a = read(res)
    if (res === 'bills') rec.no = nextBillNo(a)
    a.push(rec)
    write(res, a)
    return rec
  },
  async createMany(res, recs) {
    const a = read(res)
    a.push(...recs)
    write(res, a)
    return recs
  },
  async update(res, rec) {
    const a = read(res)
    const i = a.findIndex((x) => x.id === rec.id)
    if (i < 0) throw new Error('Row not found')
    a[i] = rec
    write(res, a)
    return rec
  },
  async upsert(res, rec) {
    const a = read(res)
    const i = a.findIndex((x) => x.id === rec.id)
    if (i < 0) a.push(rec)
    else a[i] = rec
    write(res, a)
    return rec
  },
  async remove(res, id) {
    write(res, read(res).filter((x) => x.id !== id))
    return true
  },
}

export const driver = sheetsEnabled ? sheets : local
