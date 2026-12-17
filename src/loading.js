import { useSyncExternalStore } from 'react'

// Counts the requests (Google Sheet / Drive) that are still waiting for an answer.
// The Loader shows in the middle of the page while the count is above zero – for page data and for every save / delete / upload.
let pending = 0
const listeners = new Set()
const emit = () => listeners.forEach((f) => f())

/** Wrap a promise: the loader stays up until it succeeds OR fails. */
export const track = async (promise) => {
  pending += 1
  emit()
  try { return await promise } finally { pending -= 1; emit() }
}

export const usePending = () => useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, () => pending)
