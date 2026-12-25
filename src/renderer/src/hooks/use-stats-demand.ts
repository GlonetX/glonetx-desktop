import { useEffect } from 'react'

const consumers = { connections: 0, memory: 0, logs: 0 }

export function useStatsDemand(kind: keyof typeof consumers, enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return
    let subscribed = false
    const update = (visible: boolean): void => {
      if (subscribed === visible) return
      subscribed = visible
      consumers[kind] += visible ? 1 : -1
      if (consumers[kind] === (visible ? 1 : 0)) {
        window.electron.ipcRenderer.send('stats-demand', kind, visible)
      }
    }
    const sync = (): void => update(!document.hidden)
    document.addEventListener('visibilitychange', sync)
    sync()
    return (): void => {
      document.removeEventListener('visibilitychange', sync)
      update(false)
    }
  }, [kind, enabled])
}
