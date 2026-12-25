export type MihomoLogEntry = ControllerLog & { id: string; seq?: number }

export type MihomoIncomingLog = ControllerLog & { id?: string; seq?: number }
let nextLogId = 0

function createLogId(log: MihomoIncomingLog): string {
  if (log.id) return log.id
  if (typeof log.seq === 'number') return `seq:${log.seq}`

  nextLogId += 1
  return `log:${nextLogId}`
}

function normalizeLog(log: MihomoIncomingLog): MihomoLogEntry {
  if (log.id && log.time) return log as MihomoLogEntry

  return {
    ...log,
    id: createLogId(log),
    time: log.time || new Date().toLocaleString()
  }
}

function isSameLog(left: MihomoLogEntry, right: MihomoLogEntry): boolean {
  return (
    left.id === right.id &&
    left.seq === right.seq &&
    left.type === right.type &&
    left.payload === right.payload &&
    left.time === right.time
  )
}

function mergeLogs(
  current: MihomoLogEntry[],
  incoming: MihomoIncomingLog[],
  limit: number
): MihomoLogEntry[] {
  // Normal controller batches have strictly increasing sequence numbers.
  // Retain the suffix directly instead of indexing and sorting all history.
  let last = current.length ? current[current.length - 1].seq : -Infinity
  let ordered = last !== undefined
  for (const { seq } of incoming) {
    if (last === undefined || seq === undefined || seq <= last) {
      ordered = false
      break
    }
    last = seq
  }
  if (ordered) {
    const keep = Math.max(0, limit - incoming.length)
    const rows = keep ? current.slice(-keep) : []
    for (let i = Math.max(0, incoming.length - limit); i < incoming.length; i++) {
      rows.push(normalizeLog(incoming[i]))
    }
    return rows
  }

  // A late history read can overlap live IPC frames or contain legacy entries.
  const withSeq = new Map<number, MihomoLogEntry>()
  const withoutSeq = new Map<string, MihomoLogEntry>()

  current.forEach((log) => {
    if (typeof log.seq === 'number') {
      withSeq.set(log.seq, log)
      return
    }

    withoutSeq.set(log.id, log)
  })

  incoming.forEach((log) => {
    const normalized = normalizeLog(log)
    if (typeof normalized.seq !== 'number') {
      const existing = withoutSeq.get(normalized.id)
      withoutSeq.set(
        normalized.id,
        existing && isSameLog(existing, normalized) ? existing : normalized
      )
      return
    }

    const existing = withSeq.get(normalized.seq)
    withSeq.set(normalized.seq, existing && isSameLog(existing, normalized) ? existing : normalized)
  })

  const merged = [
    ...Array.from(withSeq.values()).sort((a, b) => (a.seq || 0) - (b.seq || 0)),
    ...Array.from(withoutSeq.values())
  ]

  return merged.length > limit ? merged.slice(-limit) : merged
}

export function createLogHistory() {
  let rows: MihomoLogEntry[] = []
  let limit = 500
  let generation = 0

  return {
    snapshot: (): MihomoLogEntry[] => rows.slice(),
    append(batch: MihomoIncomingLog[]): void {
      rows = mergeLogs(rows, batch, limit)
    },
    async load(history: Promise<MihomoIncomingLog[]>): Promise<boolean> {
      const started = generation
      const batch = await history
      if (started !== generation) return false
      rows = mergeLogs(rows, batch, limit)
      return true
    },
    clear(): void {
      generation++
      rows = []
    },
    setLimit(value: number): boolean {
      limit = Math.max(1, Math.floor(value) || 1)
      if (rows.length <= limit) return false
      rows = rows.slice(-limit)
      return true
    }
  }
}
