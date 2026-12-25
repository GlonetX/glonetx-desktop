// Keep the renderer's configured history (which may exceed the main cache)
// without sending one IPC message per entry while the log page is inactive.
export function createLogDelivery<T>(limit: number, send: (value: T | T[]) => void) {
  let pending: T[] = []
  let active = false
  function flush(): void {
    if (!pending.length) return
    const batch = pending
    pending = []
    send(batch)
  }
  return {
    setActive(enabled: boolean): void {
      active = enabled
      if (enabled) flush()
    },
    push(entry: T): void {
      if (active) {
        send(entry)
        return
      }
      pending.push(entry)
      if (pending.length >= limit) flush()
    },
    clear(): void {
      pending = []
    }
  }
}
