import { useCallback, useEffect, useState } from 'react'
import { api } from './api.js'
import { updates } from './socket.js'

export function useResource(path, { live = false } = {}) {
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState(null)
  const reload = useCallback(() => setRevision((previous) => previous + 1), [])

  useEffect(() => {
    const controller = new AbortController()
    api(path, { signal: controller.signal }).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ path, revision, data })
      },
      (error) => {
        if (error.name !== 'AbortError' && !controller.signal.aborted) setResult({ path, revision, error })
      },
    )
    return () => controller.abort()
  }, [path, revision])

  useEffect(() => {
    if (!live) return undefined
    updates.addEventListener('refresh', reload)
    return () => updates.removeEventListener('refresh', reload)
  }, [live, reload])

  const current = result?.path === path ? result : null
  return { data: current?.data, error: current?.error, loading: !current || (!current.data && current.revision !== revision), reload }
}
