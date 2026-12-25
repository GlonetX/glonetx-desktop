import { exec, execFile } from 'child_process'
import { promisify } from 'util'
import { createSSIDPolicy, parseCurrentSSID } from './ssid-policy'
import { getAppConfig, getControledMihomoConfig, patchControledMihomoConfig } from '../config'
import { patchMihomoConfig } from '../core/mihomoApi'
import { mainWindow } from '..'
import { ipcMain, net } from 'electron'
import { getDefaultDevice } from '../core/network'

export async function getCurrentSSID(): Promise<string | undefined> {
  if (process.platform === 'win32') {
    try {
      return await getSSIDByNetsh()
    } catch {
      return undefined
    }
  }
  if (process.platform === 'linux') {
    try {
      return await getSSIDByIwconfig()
    } catch {
      return undefined
    }
  }
  if (process.platform === 'darwin') {
    try {
      return await getSSIDByAirport()
    } catch {
      return await getSSIDByNetworksetup()
    }
  }
  return undefined
}

const syncPolicy = createSSIDPolicy(
  async () => (await getControledMihomoConfig()).mode ?? 'rule',
  async (mode) => {
    await patchControledMihomoConfig({ mode })
    // A stopped controller will read the saved mode on its next startup.
    await patchMihomoConfig({ mode }).catch(() => {})
    mainWindow?.webContents.send('controledMihomoConfigUpdated')
    ipcMain.emit('updateTrayMenu')
  }
)

let timer: NodeJS.Timeout | undefined
let generation = 0
let pending = Promise.resolve()

export async function startSSIDCheck(): Promise<void> {
  const current = ++generation
  clearTimeout(timer)
  const { pauseSSID = [] } = await getAppConfig()

  async function check(): Promise<void> {
    if (current !== generation) return
    try {
      const ssid = pauseSSID.length ? await getCurrentSSID() : undefined
      if (current !== generation) return
      // A rule edit during an in-flight mode change must be applied last.
      pending = pending
        .then(() => {
          if (current === generation) return syncPolicy(ssid, pauseSSID)
          return undefined
        })
        .catch(() => {})
      await pending
    } finally {
      if (current === generation && pauseSSID.length) {
        timer = setTimeout(() => void check().catch(() => {}), 30000)
      }
    }
  }
  await check()
}

async function getSSIDByAirport(): Promise<string | undefined> {
  const execPromise = promisify(exec)
  const { stdout } = await execPromise(
    '/System/Library/PrivateFrameworks/Apple80211.framework/Versions/Current/Resources/airport -I'
  )
  if (stdout.trim().startsWith('WARNING')) {
    throw new Error('airport cannot be used')
  }
  for (const line of stdout.split('\n')) {
    if (line.trim().startsWith('SSID')) {
      return line.split(': ')[1].trim()
    }
  }
  return undefined
}

async function getSSIDByNetworksetup(): Promise<string | undefined> {
  if (!net.isOnline()) return undefined
  const device = await getDefaultDevice()
  const { stdout } = await promisify(execFile)('networksetup', ['-getairportnetwork', device])
  return parseCurrentSSID(stdout)
}

async function getSSIDByNetsh(): Promise<string | undefined> {
  const execPromise = promisify(exec)
  const { stdout } = await execPromise('netsh wlan show interfaces')
  for (const line of stdout.split('\n')) {
    if (line.trim().startsWith('SSID')) {
      return line.split(': ')[1].trim()
    }
  }
  return undefined
}

async function getSSIDByIwconfig(): Promise<string | undefined> {
  const execPromise = promisify(exec)
  const { stdout } = await execPromise(
    `iwconfig 2>/dev/null | grep 'ESSID' | awk -F'"' '{print $2}'`
  )
  if (stdout.trim() !== '') {
    return stdout.trim()
  }
  return undefined
}
