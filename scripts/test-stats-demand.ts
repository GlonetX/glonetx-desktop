import { EventEmitter } from 'node:events'
import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import type WebSocket from 'ws'
import { createDemandStream, disconnectStats } from '../src/main/core/demand-stream.ts'

function harness() {
  const sockets = new Set<WebSocket>()
  let delivered = 0
  const stream = createDemandStream(
    async () => {
      const socket = {} as WebSocket
      sockets.add(socket)
      return socket
    },
    (socket) => sockets.delete(socket),
    () => delivered++,
    1
  )
  const simulateMinute = (): number => {
    const before = delivered
    for (let tick = 0; tick < 120; tick++) {
      for (const socket of sockets) socket.onmessage?.({ data: '{}' } as WebSocket.MessageEvent)
    }
    return delivered - before
  }
  return { stream, sockets, simulateMinute }
}

test('one minute at 500ms: hidden, visible, hidden, restarted', async () => {
  const { stream, sockets, simulateMinute } = harness()
  await stream.start()
  assert.equal(simulateMinute(), 0)
  await Promise.all([stream.setDemand(true), stream.setDemand(true), stream.start()])
  assert.equal(simulateMinute(), 120)
  await stream.setDemand(false)
  await stream.restart()
  assert.equal(simulateMinute(), 0)
  stream.stop()
  await stream.setDemand(true)
  assert.equal(sockets.size, 0)
  await stream.start()
  assert.equal(simulateMinute(), 120)
  stream.stop()
  assert.equal(sockets.size, 0)
})

test('discard sockets opened after cancellation, cancel pending retries', async () => {
  const { stream, sockets, simulateMinute } = harness()
  await stream.start()
  await Promise.all([stream.setDemand(true), stream.setDemand(false), stream.setDemand(true)])
  assert.equal(sockets.size, 1)
  const [socket] = sockets
  sockets.delete(socket)
  socket.onclose?.({} as WebSocket.CloseEvent)
  await delay(10)
  assert.equal(simulateMinute(), 120)
  const [next] = sockets
  sockets.delete(next)
  next.onclose?.({} as WebSocket.CloseEvent)
  await stream.setDemand(false)
  await delay(10)
  assert.equal(sockets.size, 0)
})

test('unsubscribe terminates the read-only transport without waiting for a close reply', () => {
  let terminated = false
  const socket = Object.assign(new EventEmitter(), {
    terminate() {
      terminated = true
    }
  }) as unknown as WebSocket
  disconnectStats(socket)
  assert.equal(terminated, true)
})

test('persistent streams share one transport even for overlapping starts and restarts', async () => {
  const sockets = new Set<WebSocket>()
  const stream = createDemandStream(
    async () => {
      const socket = {} as WebSocket
      sockets.add(socket)
      return socket
    },
    (socket) => sockets.delete(socket),
    () => undefined,
    1,
    true
  )
  await Promise.all([stream.start(), stream.start()])
  assert.equal(sockets.size, 1)
  const restarting = stream.restart()
  stream.stop()
  await restarting
  assert.equal(sockets.size, 0)
  await stream.start()
  assert.equal(sockets.size, 1)
  stream.stop()
  assert.equal(sockets.size, 0)
})

test('a requested stream recovers after the fast retries have run out', async () => {
  let attempts = 0
  const recovered = Promise.withResolvers<void>()
  const stream = createDemandStream(
    async () => {
      if (++attempts <= 11) throw new Error('offline')
      recovered.resolve()
      return {} as WebSocket
    },
    () => undefined,
    () => undefined,
    1
  )
  const timeout = setTimeout(() => recovered.reject(new Error('no slow retry')), 2000)
  try {
    await stream.setDemand(true)
    await stream.start()
    await recovered.promise
    assert.equal(attempts, 12)
  } finally {
    clearTimeout(timeout)
    stream.stop()
  }
})
