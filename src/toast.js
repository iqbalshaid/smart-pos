// Tiny toast store: toast.success("Saved"), toast.error("..."), toast.info("...").
// <Toaster /> (mounted once in App) shows them; no library needed.
let nextId = 0
let items = []
const listeners = new Set()
const emit = () => listeners.forEach((l) => l(items))

export const subscribe = (l) => {
  listeners.add(l)
  l(items)
  return () => listeners.delete(l)
}

export const dismiss = (id) => {
  items = items.filter((t) => t.id !== id)
  emit()
}

const push = (type, message, ms) => {
  const t = { id: ++nextId, type, message: String(message) }
  items = [...items, t].slice(-4) // never more than 4 on screen
  emit()
  setTimeout(() => dismiss(t.id), ms)
}

export const toast = {
  success: (m) => push('success', m, 3500),
  info: (m) => push('info', m, 3500),
  error: (m) => push('error', m, 6000), // errors stay a bit longer so they can be read
}
