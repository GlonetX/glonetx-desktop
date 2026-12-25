import { strict as assert } from 'node:assert'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import WebSocket from 'ws'
import { stageLocalCore } from './local-core.ts'
import { createDemandStream, disconnectStats } from '../src/main/core/demand-stream.ts'

if (process.platform === 'win32') throw new Error('This check requires Unix sockets')
const [source, digest] = process.argv.slice(2)
const folder = mkdtempSync(join(tmpdir(), 'gx-'))
const socketPath = join(folder, 'api.sock')

async function check(path: string, field?: string): Promise<void> {
  const persistent = path === '/traffic' || path.startsWith('/logs')
  let samples = 0
  let socket: WebSocket | undefined
  let payload: WebSocket.Data | undefined
  const stream = createDemandStream(
    async () => {
      socket = new WebSocket(`ws+unix:${socketPath}:${path}`)
      return socket
    },
    disconnectStats,
    (data) => {
      payload = data
      samples++
    },
    200,
    persistent
  )
  try {
    if (!persistent) await stream.start()
    for (let round = 0; round < 2; round++) {
      const before = samples
      if (persistent) await stream.start()
      else await stream.setDemand(true)
      for (let i = 0; i < 80; i++) {
        if (field ? samples > before : socket?.readyState === WebSocket.OPEN) break
        await delay(100)
      }
      if (field) {
        assert.ok(samples > before, `No samples for ${path}`)
        assert.equal(typeof JSON.parse(String(payload))[field], 'number')
      }
      assert.ok(socket)
      assert.equal(socket.readyState, WebSocket.OPEN, `${path} did not open`)
      const current = socket
      if (persistent) stream.stop()
      else await stream.setDemand(false)
      const stopped = samples
      await delay(1100)
      assert.equal(current.readyState, WebSocket.CLOSED, `${path} transport still open`)
      assert.equal(samples, stopped)
    }
    console.log(path, 'two subscribe/unsubscribe cycles passed')
  } finally {
    stream.stop()
  }
}

try {
  assert.throws(() => stageLocalCore(source, 'incorrect', folder), /SHA256/)
  const binary = stageLocalCore(source, digest, folder)
  writeFileSync(
    join(folder, 'config.yaml'),
    'mode: direct\ntun:\n  enable: false\ndns:\n  enable: false\n'
  )
  const core = spawn(binary, ['-d', folder, '-ext-ctl-unix', socketPath], {
    stdio: 'inherit',
    env: { HOME: folder, PATH: process.env.PATH }
  })
  const exited = once(core, 'exit')
  try {
    await Promise.race([
      exited.then(() => {
        throw new Error('Core exited before checks')
      }),
      Promise.all([
        check('/connections?interval=500', 'uploadTotal'),
        check('/memory', 'inuse'),
        check('/traffic', 'up'),
        check('/logs?level=info')
      ])
    ])
  } finally {
    core.kill()
    await exited
  }
} finally {
  rmSync(folder, { recursive: true, force: true })
}
