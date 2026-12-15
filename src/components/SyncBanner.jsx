import { useEffect } from 'react'
import { toast } from '../toast'
import Icon from './Icon.jsx'

/** Turns the raw error from the sheet script into a message the shop owner can act on. */
function friendly(name, raw) {
  const e = String(raw || '')
  if (/Illegal spreadsheet id/i.test(e)) return `The Google Sheet ID for “${name}” in Code.gs is wrong. Copy the real ID from the sheet's link (between /d/ and /edit), then deploy a new version.`
  if (/No spreadsheet configured/i.test(e)) return `The Google Sheet ID for “${name}” is empty in Code.gs. Add it, then deploy a new version.`
  if (/Unauthorized/i.test(e)) return 'The token does not match. Use the same TOKEN in Code.gs and in .env.local.'
  if (/DRIVE_FOLDER_ID/i.test(e)) return 'The Drive folder ID is empty in Code.gs. Add it, then deploy a new version.'
  if (/Failed to fetch|NetworkError|Load failed/i.test(e)) return 'Cannot reach the Google Script. Check your internet connection and the web app URL in .env.local.'
  return `Could not load “${name}” sheet: ${e}`
}

/** Small status line under the page title: where the data comes from, loading and errors (errors also pop up as a toast). */
export default function SyncBanner({ sheets }) {
  const list = [].concat(sheets)
  const err = list.find((s) => s.status === 'error')
  const msg = err ? friendly(err.name, err.error) : ''
  useEffect(() => { if (msg) toast.error(msg) }, [msg])
  // Only errors are shown (as a toast, above). While everything is fine the page stays clean.
  if (!err) return null
  return (
    <div className="sync">
      <button className="btn sm" onClick={() => list.forEach((x) => x.reload())}><Icon name="rotate" />Retry loading</button>
    </div>
  )
}
