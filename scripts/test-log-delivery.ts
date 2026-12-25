import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { createLogDelivery } from '../src/main/utils/log-delivery.ts'

test('defer inactive log traffic, preserve long history in bounded batches, and clear pending logs', () => {
  const sent: (number | number[])[] = []
  const logs = createLogDelivery<number>(2000, (data) => sent.push(data))
  for (let i = 0; i < 1000; i++) logs.push(i)
  assert.equal(sent.length, 0)
  for (let i = 1000; i < 4500; i++) logs.push(i)
  assert.equal(sent.length, 2)
  logs.setActive(true)
  logs.push(4500)
  assert.equal(sent.length, 4)
  assert.deepEqual(sent.flat(), Array.from({ length: 4501 }, (_, index) => index))
  logs.setActive(false)
  logs.push(4501)
  logs.clear()
  logs.setActive(true)
  assert.equal(sent.length, 4)
})
