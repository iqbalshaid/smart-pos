import { useCallback, useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { api } from './store'
import { DEFAULT_PROFILE } from './api/defaults'
import { toast } from './toast'

/** Loads ONE sheet when the page opens and returns its state ({ items, status, error, reload }). */
export function useResource(res, fetch = true) {
  const dispatch = useDispatch()
  const state = useSelector((s) => s[res])
  const reload = useCallback(() => dispatch(api[res].fetchAll()), [dispatch, res])
  useEffect(() => { if (fetch) reload() }, [fetch, reload])
  return { ...state, reload, name: res }
}

/** Runs a create / update / delete thunk. Shows a green toast (successMessage) or a red error toast; returns true / false. */
export function useSave() {
  const dispatch = useDispatch()
  return useCallback(async (action, successMessage) => {
    try {
      await dispatch(action).unwrap()
      if (successMessage) toast.success(successMessage)
      return true
    } catch (e) {
      toast.error('Could not save to the sheet: ' + (e.message || e))
      return false
    }
  }, [dispatch])
}

/** Shop profile from the cached copy (falls back to defaults) — used for invoices and the sidebar. */
export function useProfile() {
  const items = useSelector((s) => s.profile.items)
  // Older profile-sheet rows do not have the newer invoice fields.  Do not let
  // their empty cells hide the configured defaults on the printed bill.
  const saved = Object.fromEntries(Object.entries(items[0] || {}).filter(([, value]) => value !== '' && value != null))
  return { ...DEFAULT_PROFILE, ...saved }
}
