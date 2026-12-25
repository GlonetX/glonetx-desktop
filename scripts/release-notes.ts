import { readFileSync } from 'node:fs'

export function releaseNotes(version: string): string {
  const path = process.env.RELEASE_NOTES_FILE
  const full = readFileSync(path || 'ChangeLog.md', 'utf8')
  if (path && full.trim()) return full.trim()
  const section = full.split(/^##[ \t]+/m)[1]?.trim()
  if (!section || section.split(/[ （(\n]/)[0] !== version) {
    throw new Error('The first ChangeLog.md entry must match package.json')
  }
  return '## ' + section
}
