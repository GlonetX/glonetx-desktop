import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { createConnectionHistory } from '../src/renderer/src/utils/connection-history.ts'

function sample(id: string, download = 0): ControllerConnectionDetail {
  return { id, metadata: { type: 'http' }, upload: 0, download } as ControllerConnectionDetail
}

const deleted = new Set<string>()

test('speed follows elapsed time, empty snapshots close rows after grace period', () => {
  const { update } = createConnectionHistory()
  const first = update([sample('active', 40)], [], deleted, 50)
  assert.equal(first.active[0].downloadSpeed, 0)
  const afterPause = update([sample('active', 3040)], first.all, deleted, 3050)
  assert.equal(afterPause.active[0].downloadSpeed, 1000)
  const empty = update([], afterPause.all, deleted, 3550)
  assert.equal(empty.active.length, 0)
  assert.equal(empty.closed.length, 0)
  const closed = update([], empty.all, deleted, 4050)
  assert.equal(closed.closed.length, 1)
  assert.equal(closed.closed[0].downloadSpeed, 0)
  assert.equal(update([], closed.all, deleted, 4550).closed[0], closed.closed[0])
})

test('preserve active rows while pruning to the latest 200 closed rows', () => {
  const { update } = createConnectionHistory()
  const items = Array.from({ length: 1000 }, (_, i) => sample(String(i)))
  const first = update(items, [], deleted, 0)
  const second = update([items[0], sample('new')], first.all, deleted, 1000)
  assert.equal(second.active.length, 2)
  assert.equal(second.all.length, 202)
  assert.equal(second.all[0].id, '0')
  assert.equal(second.closed[0].id, '800')
})

test('1000 active connections over 120 snapshots', (t) => {
  const { update } = createConnectionHistory()
  const items = Array.from({ length: 1000 }, (_, i) => sample(String(i)))
  let all: ControllerConnectionDetail[] = []
  const start = performance.now()
  for (let i = 0; i < 120; i++) all = update(items, all, deleted, i * 500).all
  t.diagnostic(`120 updates in ${(performance.now() - start).toFixed(1)} ms`)
  assert.equal(all.length, items.length)
})
