// The sidebar renders the last ten seconds. Retain these samples while hidden
// so restoring the window does not show a gap or require background rendering.
export function createTrafficDisplay() {
  const history: number[] = Array(10).fill(0)
  let lastTray: object | null = null
  let lastUp: number | undefined
  let lastDown: number | undefined
  let lastTrayIcon: string | undefined
  let trayEnabled = false

  return function sample(
    { up, down }: ControllerTraffic,
    tray: object | null,
    visible: boolean,
    showTrayTraffic: boolean,
    trayIcon: string
  ) {
    const changed = lastTray !== tray || lastUp !== up || lastDown !== down
    const updateIcon =
      showTrayTraffic !== trayEnabled || (showTrayTraffic && (changed || trayIcon !== lastTrayIcon))
    lastTray = tray
    lastUp = up
    lastDown = down
    lastTrayIcon = trayIcon
    trayEnabled = showTrayTraffic
    history.shift()
    history.push(up + down)
    return { history, updateTooltip: Boolean(tray) && changed, sendMain: visible || updateIcon }
  }
}
