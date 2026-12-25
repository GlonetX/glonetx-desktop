import { clearCachedMihomoLogs, getCachedMihomoLogs } from './ipc'

import { createLogHistory, type MihomoLogEntry, type MihomoIncomingLog } from './mihomo-log-history'
export type { MihomoLogEntry } from './mihomo-log-history'

type MihomoLogListener = (logs: MihomoLogEntry[]) => void

const listeners = new Set<MihomoLogListener>()

const history = createLogHistory()
let initialized = false
let pendingLogs: MihomoIncomingLog[] = []
let flushTimer: number | null = null
const flushIntervalMs = 32

function notify(): void {
  if (!listeners.size) return
  const snapshot = history.snapshot()
  listeners.forEach((listener) => listener(snapshot))
}

function flushPendingLogs(): void {
  flushTimer = null
  if (pendingLogs.length === 0) return

  history.append(pendingLogs)
  pendingLogs = []
  notify()
}

function scheduleFlush(): void {
  if (flushTimer) return
  flushTimer = window.setTimeout(() => {
    flushPendingLogs()
  }, flushIntervalMs)
}

function initLogStore(): void {
  if (initialized) return

  initialized = true
  window.electron.ipcRenderer.on(
    'mihomoLogs',
    (_event, log: MihomoIncomingLog | MihomoIncomingLog[]) => {
      if (Array.isArray(log)) pendingLogs.push(...log)
      else pendingLogs.push(log)
      scheduleFlush()
    }
  )

  void history
    .load(getCachedMihomoLogs())
    .then((loaded) => {
      if (loaded) notify()
    })
    .catch(() => {
      // ignore
    })
}

export function getMihomoLogs(): MihomoLogEntry[] {
  initLogStore()
  return history.snapshot()
}

export function subscribeMihomoLogs(listener: MihomoLogListener): () => void {
  initLogStore()
  listeners.add(listener)
  listener(history.snapshot())

  return () => {
    listeners.delete(listener)
  }
}

export function clearMihomoLogs(): void {
  if (flushTimer) {
    window.clearTimeout(flushTimer)
    flushTimer = null
  }
  pendingLogs = []
  history.clear()
  notify()
  void clearCachedMihomoLogs()
}

export function setMihomoLogMaxEntries(value: number): void {
  if (history.setLimit(value)) notify()
}

initLogStore()
