type Connection = ControllerConnectionDetail

// Per-page state: the first sample after a remount has no known sampling interval.
export function createConnectionHistory() {
  let previous = new Map<string, Connection>()
  let sampledAt: number | undefined
  const lastSeen = new Map<string, number>()

  function update(
    incoming: Connection[],
    history: Connection[],
    deleted: ReadonlySet<string>,
    now: number
  ): { all: Connection[]; active: Connection[]; closed: Connection[] } {
    const ratio = sampledAt !== undefined && now > sampledAt ? 1000 / (now - sampledAt) : 0
    sampledAt = now
    const current = new Map<string, Connection>()
    const active: Connection[] = []
    for (const connection of incoming) {
      const { id, metadata } = connection
      const before = previous.get(id)
      const row = {
        ...connection,
        metadata:
          metadata.type === 'Inner'
            ? { ...metadata, process: 'mihomo', processPath: 'mihomo' }
            : metadata,
        isActive: true,
        downloadSpeed: before
          ? Math.max(0, Math.round((connection.download - before.download) * ratio))
          : 0,
        uploadSpeed: before
          ? Math.max(0, Math.round((connection.upload - before.upload) * ratio))
          : 0
      }
      active.push(row)
      if (!deleted.has(id)) lastSeen.set(id, now)
      current.set(id, row)
    }

    // Reuse the previous index to identify new rows without another set of IDs.
    previous.clear()
    const all: Connection[] = []
    for (const old of history) {
      const replacement = current.get(old.id)
      if (replacement) {
        previous.set(old.id, replacement)
        all.push(replacement)
        continue
      }
      const isActive = now - (lastSeen.get(old.id) ?? -Infinity) < 1000
      if (!isActive) lastSeen.delete(old.id)
      all.push(
        old.isActive === isActive && !old.downloadSpeed && !old.uploadSpeed
          ? old
          : { ...old, isActive, downloadSpeed: 0, uploadSpeed: 0 }
      )
    }
    for (const row of active) {
      if (!previous.has(row.id) && !deleted.has(row.id)) all.push(row)
    }
    previous = current
    // Never evict a long-lived active connection when short connections churn.
    const closed = all.filter((row) => !row.isActive)
    if (closed.length <= 200) return { all, active, closed }
    let excess = closed.length - 200
    return {
      all: all.filter((row) => row.isActive || excess-- <= 0),
      active,
      closed: closed.slice(-200)
    }
  }

  return { update }
}
