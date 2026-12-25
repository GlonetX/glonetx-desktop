import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { createTrafficDisplay } from '../src/main/core/traffic-display.ts'

test('idle hidden windows skip traffic frames and redundant tooltip updates', () => {
  const sample = createTrafficDisplay()
  const tray = {}
  const minute = Array.from({ length: 60 }, () =>
    sample({ up: 0, down: 0 }, tray, false, false, '')
  )
  assert.equal(minute.filter((frame) => frame.sendMain).length, 0)
  assert.equal(minute.filter((frame) => frame.updateTooltip).length, 1)
  assert.equal(sample({ up: 0, down: 0 }, {}, false, false, '').updateTooltip, true)
})

test('retain the graph and update a macOS speed icon when hidden', () => {
  const sample = createTrafficDisplay()
  const tray = {}
  for (let i = 0; i < 12; i++) {
    assert.equal(sample({ up: i, down: 1 }, tray, false, true, '').sendMain, true)
  }
  const idle = { up: 11, down: 1 }
  assert.equal(sample(idle, tray, false, true, '').sendMain, false)
  assert.equal(sample(idle, tray, false, true, 'custom').sendMain, true)
  assert.equal(sample(idle, tray, false, false, 'custom').sendMain, true)
  assert.deepEqual(
    sample(idle, tray, true, false, '').history,
    [7, 8, 9, 10, 11, 12, 12, 12, 12, 12]
  )
})
