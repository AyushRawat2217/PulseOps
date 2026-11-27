import { useEffect } from 'react'
import { io } from 'socket.io-client'

export const updates = new EventTarget()

const eventNames = ['monitor:checked', 'monitor:status-changed', 'incident:created', 'incident:updated', 'incident:resolved', 'notification:updated']

export function useRealtime(active) {
  useEffect(() => {
    if (!active) return undefined
    const socket = io()
    let timer
    let reconnect

    function refresh() {
      if (timer) return
      timer = setTimeout(() => {
        timer = undefined
        updates.dispatchEvent(new Event('refresh'))
      }, 500)
    }

    for (const event of eventNames) socket.on(event, refresh)
    socket.on('connect', refresh)
    socket.on('connect_error', refresh)
    socket.on('disconnect', (reason) => {
      if (reason === 'io server disconnect') reconnect = setTimeout(() => socket.connect(), 800)
    })

    return () => {
      clearTimeout(timer)
      clearTimeout(reconnect)
      socket.disconnect()
    }
  }, [active])
}
