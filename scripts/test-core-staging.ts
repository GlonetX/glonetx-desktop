import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { stageLocalCore, stagePackageCore } from './local-core.ts'

test('stage only the selected bytes and retain the previous binary on mismatch', () => {
  const root = mkdtempSync(join(tmpdir(), 'gx-stage-'))
  try {
    const source = join(root, 'core')
    const digest = createHash('sha256').update('original').digest('hex')
    writeFileSync(source, 'original')
    const target = stageLocalCore(source, digest, root)
    writeFileSync(source, 'changed')
    assert.throws(() => stageLocalCore(source, digest, root), /SHA256/)
    assert.throws(() => stageLocalCore('relative', digest, root), /absolute/)
    assert.equal(readFileSync(target, 'utf8'), 'original')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('paired builds reject the wrong platform, revision or corrupt payload', () => {
  const root = mkdtempSync(join(tmpdir(), 'gx-pair-'))
  try {
    const sha256 = createHash('sha256').update('paired').digest('hex')
    const revision = 'a'.repeat(40)
    const info = { sha256, revision, platform: process.platform, arch: 'arm64' }
    const output = join(root, 'bin')
    const load = (): string => stagePackageCore(root, revision, 'arm64', output)
    writeFileSync(join(root, 'mihomo'), 'paired')
    for (const bad of [{ arch: 'x64' }, { platform: 'invalid' }, { revision: 'b'.repeat(40) }]) {
      writeFileSync(join(root, 'build.json'), JSON.stringify({ ...info, ...bad }))
      assert.throws(load, /does not match/)
    }
    writeFileSync(join(root, 'build.json'), JSON.stringify(info))
    const binary = load()
    writeFileSync(join(root, 'mihomo'), 'changed')
    assert.throws(load, /SHA256/)
    assert.equal(readFileSync(binary, 'utf8'), 'paired')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
