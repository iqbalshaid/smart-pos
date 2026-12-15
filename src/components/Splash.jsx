import { useEffect, useState } from 'react'

/** Opening screen: logo + horizontal progress bar with percentage. Runs once when the site is opened. */
export default function Splash({ onDone }) {
  const [pct, setPct] = useState(0)
  const [hide, setHide] = useState(false)

  useEffect(() => {
    const start = performance.now()
    const total = 1600
    let raf
    const tick = (now) => {
      const t = Math.min(1, (now - start) / total)
      setPct(Math.round(100 * (1 - Math.pow(1 - t, 2))))
      if (t < 1) raf = requestAnimationFrame(tick)
      else {
        setHide(true)
        setTimeout(onDone, 350)
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [onDone])

  return (
    <div className={'splash' + (hide ? ' hide' : '')} role="status" aria-label={`Loading ${pct}%`}>
      <img src="/logo-light.png" alt="SmartPOS" />
      <div className="splash-bar"><i style={{ width: pct + '%' }} /></div>
      <b>{pct}%</b>
    </div>
  )
}
