import yaml from 'yaml'
import { readFileSync, writeFileSync } from 'node:fs'
import { releaseNotes } from './release-notes.ts'

const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const tag = process.env.RELEASE_TAG || version
const changelog = releaseNotes(version)
writeFileSync('latest.yml', yaml.stringify({ version, tag, changelog }))
