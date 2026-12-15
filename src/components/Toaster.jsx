import { useEffect, useState } from 'react'
import { dismiss, subscribe } from '../toast'

import Icon from './Icon.jsx'

const icon = { success: 'check', error: 'alert', info: 'info' }

export default function Toaster() {
  const [list, setList] = useState([])
  useEffect(() => subscribe(setList), [])
  return (
    <div className="toasts" role="status" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className={'toast ' + t.type} onClick={() => dismiss(t.id)}>
          <span className="toast-icon"><Icon name={icon[t.type]} /></span>
          <span className="toast-msg">{t.message}</span>
          <button className="toast-x" aria-label="Close"><Icon name="x" /></button>
        </div>
      ))}
    </div>
  )
}
