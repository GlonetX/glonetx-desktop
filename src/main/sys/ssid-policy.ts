// SSID membership can change while the device remains on the same network.
// Only undo a direct-mode override that this monitor actually applied.
export function createSSIDPolicy(
  readMode: () => Promise<OutboundMode>,
  applyMode: (mode: OutboundMode) => Promise<void>
) {
  let previous: { ssid: string | undefined; matches: boolean; restore?: OutboundMode } | undefined

  return async (ssid: string | undefined, rules: readonly string[]): Promise<void> => {
    const matches = Boolean(ssid && rules.includes(ssid))
    if (rules.length === 0) {
      if (previous?.restore && (await readMode()) === 'direct') {
        await applyMode(previous.restore)
      }
      previous = undefined
      return
    }
    if (!previous && !ssid) return
    const sameNetwork = previous?.ssid === ssid
    if (sameNetwork && previous?.matches === matches) return

    const mode = await readMode()
    let restore: OutboundMode | undefined
    if (matches) {
      restore = mode === 'direct' ? previous?.restore : mode
      if (mode !== 'direct') await applyMode('direct')
    } else if (sameNetwork) {
      if (previous?.restore && mode === 'direct') await applyMode(previous.restore)
    } else if (mode !== 'rule') {
      // Preserve the existing network-change behavior outside the exception list.
      await applyMode('rule')
    }
    previous = { ssid, matches, restore }
  }
}

export function parseCurrentSSID(output: string): string | undefined {
  const name = /^Current (?:Wi-Fi|AirPort) Network: (.+)$/m.exec(output)?.[1]
  return name && name !== '<redacted>' ? name : undefined
}
