import { useEffect, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import { api } from '../store'
import { useSave } from '../hooks'
import { toast } from '../toast'
import { delFile, getFile, storeFiles } from '../docStore'
import Modal from './Modal.jsx'
import Icon from './Icon.jsx'

// Photos / PDFs live on this device (IndexedDB); the works sheet stores only their names in the `files` column.
export default function DocsModal({ workId, onClose }) {
  const save = useSave()
  const work = useSelector((s) => s.works.items.find((w) => w.id === workId))
  const [urls, setUrls] = useState({})
  const [label, setLabel] = useState('')
  const [docSearch, setDocSearch] = useState('')
  const [busy, setBusy] = useState(false)
  const input = useRef()
  const files = work?.files || []
  const pending = (work?.docsPending || '').split(',').map((d) => d.trim()).filter(Boolean)
  const shownPending = pending.filter((d) => d.toLowerCase().includes(docSearch.toLowerCase()))

  useEffect(() => {
    let alive = true
    const made = []
    ;(async () => {
      const m = {}
      for (const f of files) {
        const blob = await getFile(f.id)
        if (blob) { m[f.id] = URL.createObjectURL(blob); made.push(m[f.id]) }
      }
      if (alive) setUrls(m)
    })()
    return () => { alive = false; made.forEach(URL.revokeObjectURL) }
  }, [files.map((f) => f.id).join(',')])

  if (!work) return null

  const upload = async (list) => {
    if (!list.length) return
    setBusy(true)
    try {
      const docs = await storeFiles(list, label)
      const left = label
        ? pending.filter((d) => d.toLowerCase() !== label.toLowerCase()).join(', ')
        : work.docsPending
      if (await save(api.works.update({ ...work, files: [...files, ...docs], docsPending: left }), `${docs.length} file${docs.length > 1 ? 's' : ''} uploaded`)) setLabel('')
      else docs.forEach((d) => delFile(d.id))
    } catch (e) {
      toast.error('Upload failed: ' + e.message)
    }
    setBusy(false)
    if (input.current) input.current.value = ''
  }

  const remove = async (f) => {
    if (!confirm(`Delete ${f.name}?`)) return
    if (await save(api.works.update({ ...work, files: files.filter((x) => x.id !== f.id) }), 'File deleted')) await delFile(f.id)
  }

  return (
    <Modal title={`Documents — ${work.customerName}`} onClose={onClose}>
      <p className="muted" style={{ marginTop: 0 }}>{work.service} · {work.mobile}</p>
      {pending.length > 0 && (
        <div className="docs" style={{ marginBottom: 10 }}><small>Still needed:</small>{pending.map((d) => <span key={d}>{d}</span>)}</div>
      )}

      <label>Document type (the matching item is removed from the "Still needed" list)
        {pending.length > 5 && <input value={docSearch} onChange={(e) => setDocSearch(e.target.value)} placeholder="Search document type..." />}
        <select value={label} onChange={(e) => setLabel(e.target.value)}>
          <option value="">— Other / General —</option>
          {shownPending.map((d) => <option key={d}>{d}</option>)}
        </select>
      </label>

      <label className={'drop' + (busy ? ' busy' : '')}>
        {busy ? 'Uploading…' : <><Icon name="camera" /> Click to select photos / PDF (multiple allowed)</>}
        <input ref={input} type="file" multiple accept="image/*,application/pdf" hidden disabled={busy}
          onChange={(e) => upload([...e.target.files])} />
      </label>

      <div className="thumbs">
        {files.map((f) => (
          <div className="thumb" key={f.id}>
            {f.type.startsWith('image/') ? (
              urls[f.id] ? <img src={urls[f.id]} alt={f.name} onClick={() => window.open(urls[f.id])} /> : <div className="pdf">…</div>
            ) : (
              <div className="pdf" onClick={() => urls[f.id] && window.open(urls[f.id])}><Icon name="file" /> PDF</div>
            )}
            <small title={f.name}>{f.label || f.name}</small>
            <button className="x" aria-label="Delete file" onClick={() => remove(f)}><Icon name="x" /></button>
          </div>
        ))}
      </div>
      {files.length === 0 && <p className="muted center">No documents uploaded yet</p>}
    </Modal>
  )
}
