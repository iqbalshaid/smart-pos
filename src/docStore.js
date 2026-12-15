import { nanoid } from '@reduxjs/toolkit'
import { driveCall, sheetsEnabled } from './api/driver'

// Customer photos / PDFs.
//   Google Sheet mode : uploaded to the private Google Drive folder through the Apps Script (file id = Drive id)
//   Local mode        : kept in this browser's IndexedDB
// Either way the works sheet only stores the list: work.files = [{ id, name, type, size, label }]

// One photo / PDF must not be bigger than 3 MB. Photos are shrunk first (max 1600px), so normal phone photos pass;
// the limit is checked on the file that would really be uploaded.
export const MAX_FILE_MB = 3
const MAX_BYTES = MAX_FILE_MB * 1024 * 1024

// ---- this browser (IndexedDB) ----
const open = () =>
  new Promise((res, rej) => {
    const r = indexedDB.open('smartpos_docs', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('files')
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })

const run = async (mode, fn) => {
  const db = await open()
  return new Promise((res, rej) => {
    const tx = db.transaction('files', mode)
    const req = fn(tx.objectStore('files'))
    tx.oncomplete = () => res(req?.result)
    tx.onerror = () => rej(tx.error)
  })
}
const idbPut = (id, blob) => run('readwrite', (s) => s.put(blob, id))
const idbGet = (id) => run('readonly', (s) => s.get(id))
const idbDel = (id) => run('readwrite', (s) => s.delete(id))

// ---- Google Drive helpers ----
const toBase64 = (blob) =>
  new Promise((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(String(r.result).split(',')[1])
    r.onerror = () => rej(r.error)
    r.readAsDataURL(blob)
  })
const fromBase64 = (b64, type) => {
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type })
}
const downloaded = new Map() // Drive files already fetched in this session

/** The file as a Blob (or undefined). Files saved on this device are found first, then Google Drive. */
export const getFile = async (id) => {
  const local = await idbGet(id)
  if (local || !sheetsEnabled) return local
  if (downloaded.has(id)) return downloaded.get(id)
  try {
    const f = await driveCall('getFile', { id })
    const blob = fromBase64(f.data, f.type)
    downloaded.set(id, blob)
    return blob
  } catch {
    return undefined
  }
}

export const delFile = async (id) => {
  await idbDel(id)
  downloaded.delete(id)
  if (sheetsEnabled) { try { await driveCall('deleteFile', { id }) } catch { /* not in Drive (saved earlier on this device) */ } }
}

// Shrink big phone photos (max 1600px, JPEG 80%) so uploads are fast and storage lasts long.
export const compressImage = (file) =>
  new Promise((res) => {
    if (!file.type.startsWith('image/')) return res(file)
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * k)
      c.height = Math.round(img.height * k)
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      c.toBlob((b) => res(b && b.size < file.size ? b : file), 'image/jpeg', 0.8)
    }
    img.onerror = () => { URL.revokeObjectURL(url); res(file) }
    img.src = url
  })

/** Saves the picked files (images are compressed first) and returns their metadata. All or nothing. */
export const storeFiles = async (list, label = '') => {
  const docs = []
  try {
    for (const file of list) {
      const blob = await compressImage(file)
      if (blob.size > MAX_BYTES) throw new Error(`"${file.name}" is ${(blob.size / 1024 / 1024).toFixed(1)} MB. Each file must be ${MAX_FILE_MB} MB or smaller.`)
      const type = blob.type || file.type
      let id
      if (sheetsEnabled) {
        id = (await driveCall('uploadFile', { name: file.name, type, data: await toBase64(blob) })).id
        downloaded.set(id, blob)
      } else {
        id = nanoid()
        await idbPut(id, blob)
      }
      docs.push({ id, name: file.name, type, size: blob.size, label })
    }
  } catch (e) {
    await Promise.all(docs.map((d) => delFile(d.id))) // undo the files already saved in this batch
    throw e
  }
  return docs
}
