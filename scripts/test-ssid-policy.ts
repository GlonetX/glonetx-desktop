import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { createSSIDPolicy, parseCurrentSSID } from '../src/main/sys/ssid-policy.ts'

function harness(initial: OutboundMode) {
  let mode = initial
  const writes: OutboundMode[] = []
  const sync = createSSIDPolicy(
    async () => mode,
    async (value) => {
      mode = value
      writes.push(value)
    }
  )
  return {
    sync,
    writes,
    manual: (value: OutboundMode) => {
      mode = value
    }
  }
}

test('editing the exception list on the same Wi-Fi updates direct mode once', async () => {
  const { sync, writes } = harness('rule')
  await sync('office', ['office'])
  await sync('office', ['office', 'other'])
  await sync('office', ['home'])
  await sync('office', ['office'])
  await sync(undefined, [])
  await sync(undefined, [])
  assert.deepEqual(writes, ['direct', 'rule', 'direct', 'rule'])
})

test('clearing exceptions preserves manual selections and restores the prior mode', async () => {
  const { sync, writes, manual } = harness('global')
  await sync('office', ['office'])
  await sync(undefined, [])
  await sync('office', ['office'])
  manual('global')
  await sync(undefined, [])
  manual('direct')
  await sync('office', ['office'])
  await sync(undefined, [])
  assert.deepEqual(writes, ['direct', 'global', 'direct'])
})

test('zero rules and unknown initial Wi-Fi are idle, roaming off the list selects rule mode', async () => {
  const { sync, writes } = harness('global')
  await sync(undefined, [])
  await sync(undefined, ['office'])
  await sync('office', ['office', 'home'])
  await sync('home', ['office', 'home'])
  await sync('other', ['office', 'home'])
  assert.deepEqual(writes, ['direct', 'rule'])
})

test('macOS reports the active network, never a preferred or redacted name', () => {
  assert.equal(parseCurrentSSID('Current Wi-Fi Network: Work: East\n'), 'Work: East')
  assert.equal(parseCurrentSSID('Current AirPort Network: Home'), 'Home')
  assert.equal(parseCurrentSSID('Preferred networks on en0:\n\tHome'), undefined)
  assert.equal(parseCurrentSSID('Current Wi-Fi Network: <redacted>'), undefined)
  assert.equal(parseCurrentSSID('You are not associated with an AirPort network.'), undefined)
})
