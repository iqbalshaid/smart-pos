import { useEffect, useState } from 'react'
import { usePending } from '../loading'

/** Spinner in the middle of the page while any sheet / Drive request is running. Waits a moment first, so instant answers do not flash it. */
export default function Loader() {
  const pending = usePending()
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (!pending) { setShow(false); return undefined }
    const t = setTimeout(() => setShow(true), 150)
    return () => clearTimeout(t)
  }, [pending > 0])
  if (!pending || !show) return null
  return (
    <div className="app-loader" role="status" aria-live="polite" aria-label="Loading">
      <div className="app-loader-box"><i /><span>Loading…</span></div>
    </div>
  )
}
