import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { stageLocalCore } from './local-core.ts'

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
