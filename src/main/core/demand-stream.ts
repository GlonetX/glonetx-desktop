import type WebSocket from 'ws'

// The local controller streams are receive-only. Some versions never read the
// close frame, so a graceful ws.close() can keep snapshots running for 30s.
export function disconnectStats(socket: WebSocket): void {
  socket.removeAllListeners()
  socket.on('error', () => {})
  socket.terminate()
}

// Core readiness and UI demand are independent. A reconnect must satisfy both,
// even if the window closes while an authenticated socket is being created.
export function createDemandStream(
  open: () => Promise<WebSocket>,
  close: (socket: WebSocket) => void,
  receive: (data: WebSocket.Data, isCurrent: () => boolean) => void,
  retryDelay: number,
  alwaysRequested = false
) {
  let running = false
  let requested = alwaysRequested
  let generation = 0
  let socket: WebSocket | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let retries = 10
  let opening = false

  function reset(): void {
    generation++
    opening = false
    retries = 10
    clearTimeout(timer)
    timer = undefined
    if (socket) close(socket)
    socket = undefined
  }

  function retry(): void {
    if (!running || !requested || timer) return
    // Recover after extended controller outages without a busy retry loop.
    // The normal 1s retries slow to one probe every 30s after ten failures.
    const delay = retries > 0 ? retryDelay : retryDelay * 30
    if (retries > 0) retries--
    timer = setTimeout(() => {
      timer = undefined
      void connect()
    }, delay)
  }

  async function connect(): Promise<void> {
    if (!running || !requested || opening || socket || timer) return
    const current = generation
    opening = true
    let ws: WebSocket
    try {
      ws = await open()
    } catch {
      if (generation === current) {
        opening = false
        retry()
      }
      return
    }
    if (generation !== current) {
      close(ws)
      return
    }
    opening = false
    socket = ws
    const isCurrent = (): boolean => socket === ws
    ws.onmessage = (event): void => {
      if (socket !== ws) return
      retries = 10
      receive(event.data, isCurrent)
    }
    ws.onclose = (): void => {
      if (socket !== ws) return
      socket = undefined
      retry()
    }
    ws.onerror = (): void => ws.close()
  }

  return {
    start(): Promise<void> {
      running = true
      return connect()
    },
    stop(): void {
      running = false
      reset()
    },
    setDemand(value: boolean): Promise<void> {
      if (requested === value) return connect()
      requested = value
      if (!value) reset()
      return connect()
    },
    restart(): Promise<void> {
      reset()
      return connect()
    }
  }
}
