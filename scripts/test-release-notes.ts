import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { releaseNotes } from './release-notes.ts'
import { packageNames } from './package-names.ts'

test('the committed changelog selects exactly the current version', () => {
  const version = JSON.parse(readFileSync('package.json', 'utf8')).version
  const notes = releaseNotes(version)
  assert.equal(notes.split(/^## /m).length, 2)
  assert.ok(notes.startsWith('## ' + version))
  assert.match(notes, /^- .+/m)
  assert.throws(() => releaseNotes('99.12.99999'), /ChangeLog/)
})

test('six builds cover all fourteen supported installers exactly once', () => {
  const files = [
    ...packageNames('26.12.1', 'darwin', 'arm64'),
    ...['arm64', 'x64'].flatMap((arch) => packageNames('26.12.1', 'win32', arch)),
    ...['arm64', 'x64', 'loong64'].flatMap((arch) => packageNames('26.12.1', 'linux', arch))
  ]
  assert.equal(files.length, 14)
  assert.equal(new Set(files).size, 14)
  assert.ok(files.includes('sparkle-windows-26.12.1-arm64-portable.7z'))
  assert.ok(files.includes('sparkle-linux-26.12.1-loongarch64.rpm'))
  assert.ok(files.includes('sparkle-linux-26.12.1-aarch64.pkg.tar.zst'))
  assert.throws(() => packageNames('26.12.1', 'darwin', 'x64'))
})
