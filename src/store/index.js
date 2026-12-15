import { configureStore, createAsyncThunk, createSlice, nanoid } from '@reduxjs/toolkit'
import { SCHEMA } from '../api/schema'
import { driver, encode, decode } from '../api/driver'

export const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// One slice + one set of thunks per sheet:  customers, services, bills, works, enquiries, expenses, profile
//   state = { items: [...rows], status: 'idle' | 'loading' | 'ready' | 'error', error }
// A page calls api.<sheet>.fetchAll() for its own sheet only; create / update / remove hit that same sheet only.
const make = (res) => {
  const newestFirst = !!SCHEMA[res].newestFirst
  const dec = (rec) => decode(res, rec)

  const fetchAll = createAsyncThunk(`${res}/fetchAll`, async () => {
    const rows = (await driver.list(res)).map(dec)
    return newestFirst ? rows.reverse() : rows
  })
  const create = createAsyncThunk(`${res}/create`, async (row) => dec(await driver.create(res, encode(res, { ...row, id: row.id || nanoid() }))))
  const createMany = createAsyncThunk(`${res}/createMany`, async (rows) =>
    (await driver.createMany(res, rows.map((r) => encode(res, { ...r, id: r.id || nanoid() })))).map(dec))
  const update = createAsyncThunk(`${res}/update`, async (row) => dec(await driver.update(res, encode(res, row))))
  const upsert = createAsyncThunk(`${res}/upsert`, async (row) => dec(await driver.upsert(res, encode(res, row))))
  const remove = createAsyncThunk(`${res}/remove`, async (id) => { await driver.remove(res, id); return id })

  const add = (s, row) => { newestFirst ? s.items.unshift(row) : s.items.push(row) }
  const replace = (s, row) => { const i = s.items.findIndex((x) => x.id === row.id); if (i >= 0) s.items[i] = row; else add(s, row) }

  const slice = createSlice({
    name: res,
    initialState: { items: [], status: 'idle', error: null },
    reducers: {},
    extraReducers: (b) => {
      b.addCase(fetchAll.pending, (s) => { s.status = s.status === 'ready' ? 'ready' : 'loading'; s.error = null })
        .addCase(fetchAll.fulfilled, (s, a) => { s.items = a.payload; s.status = 'ready' })
        .addCase(fetchAll.rejected, (s, a) => { s.status = 'error'; s.error = a.error.message })
        .addCase(create.fulfilled, (s, a) => add(s, a.payload))
        .addCase(createMany.fulfilled, (s, a) => a.payload.forEach((r) => add(s, r)))
        .addCase(update.fulfilled, (s, a) => replace(s, a.payload))
        .addCase(upsert.fulfilled, (s, a) => replace(s, a.payload))
        .addCase(remove.fulfilled, (s, a) => { s.items = s.items.filter((x) => x.id !== a.payload) })
    },
  })
  return { reducer: slice.reducer, thunks: { fetchAll, create, createMany, update, upsert, remove } }
}

export const api = {}
const reducers = {}
Object.keys(SCHEMA).forEach((res) => {
  const m = make(res)
  api[res] = m.thunks
  reducers[res] = m.reducer
})

// small UI preference (print size) — kept on this device only
const ui = createSlice({
  name: 'ui',
  initialState: { printSize: 'A4' },
  reducers: { setPrintSize: (s, a) => { s.printSize = a.payload } },
})
export const { setPrintSize } = ui.actions

// Reference data (service list + shop profile) is cached on this device so POS and invoices work without
// calling those sheets: the POS page never touches the services sheet unless the cache is empty.
const CACHE = 'smartpos_cache_v2'
const loadCache = () => { try { return JSON.parse(localStorage.getItem(CACHE)) || {} } catch { return {} } }
const cache = loadCache()
const hydrated = (items) => ({ items: items || [], status: 'idle', error: null })

export const store = configureStore({
  reducer: { ...reducers, ui: ui.reducer },
  preloadedState: {
    services: hydrated(cache.services),
    profile: hydrated(cache.profile),
    ui: { printSize: cache.printSize || 'A4' },
  },
})

let last = {}
store.subscribe(() => {
  const s = store.getState()
  if (s.services.items === last.services && s.profile.items === last.profile && s.ui.printSize === last.printSize) return
  last = { services: s.services.items, profile: s.profile.items, printSize: s.ui.printSize }
  localStorage.setItem(CACHE, JSON.stringify(last))
})
