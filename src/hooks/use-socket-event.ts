"use client"

import { useEffect, useRef } from "react"
import { appSocket } from "@/lib/sockets/socket"
import type { SocketEventConstants } from "@/lib/sockets/socket-constants"

/**
 * Listen to one AirSend socket event while the component is mounted. It adds its own listener next to the ones
 * SocketContext attaches for the whole app (socket.io keeps every listener), and removes only that one on unmount.
 * The latest `handler` is called, so callers may pass a new closure on every render.
 *
 *   useSocketEvent(SocketEventConstants.AUTHZ_UPDATED, () => recheckAccess())
 */
export function useSocketEvent<T = unknown>(event: SocketEventConstants | string, handler: (payload: T) => void): void {
  const handlerRef = useRef(handler)
  useEffect(() => {
    handlerRef.current = handler
  })
  useEffect(() => {
    const listener = (payload: T) => handlerRef.current(payload)
    appSocket.on(event, listener)
    return () => {
      appSocket.off(event, listener)
    }
  }, [event])
}
