import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { createLogHistory } from '../src/renderer/src/utils/mihomo-log-history.ts'

function item(seq: number): ControllerLog & { seq: number } {
  return { seq, type: 'info', time: '12:00', payload: String(seq) }
}

test('clearing logs cancels a pending snapshot without dropping newer frames', async () => {
  const history = createLogHistory()
  const pending = history.load(Promise.resolve([item(1)]))
  history.clear()
  history.append([item(2)])
  assert.equal(await pending, false)
  assert.deepEqual(
    history.snapshot().map((entry) => entry.seq),
    [2]
  )
})

test('overlapping live and cached logs merge once, in sequence order', async () => {
  const history = createLogHistory()
  const pending = history.load(Promise.resolve([item(2), item(1)]))
  history.append([item(2), item(3)])
  assert.equal(await pending, true)
  history.append([item(4), item(4)])
  assert.deepEqual(
    history.snapshot().map((entry) => entry.seq),
    [1, 2, 3, 4]
  )
})

test('bulk and single-frame updates retain the configured number of recent entries', () => {
  const history = createLogHistory()
  history.append(Array.from({ length: 2000 }, (_, i) => item(i)))
  history.append([item(2000)])
  assert.equal(history.snapshot().length, 500)
  assert.equal(history.snapshot()[0].seq, 1501)
  history.setLimit(2)
  history.append([item(2001)])
  assert.deepEqual(
    history.snapshot().map((entry) => entry.seq),
    [2000, 2001]
  )
})

test('legacy logs without a sequence remain deduplicated by ID after live updates', () => {
  const history = createLogHistory()
  const old = { type: 'info' as const, payload: 'old', time: '12:00', id: 'old' }
  history.append([old, old])
  history.append([item(2), item(3)])
  assert.deepEqual(
    history.snapshot().map((entry) => entry.id),
    ['seq:2', 'seq:3', 'old']
  )
})
