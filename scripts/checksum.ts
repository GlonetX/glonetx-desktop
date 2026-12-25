import {
  createReadStream,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { createHash } from 'node:crypto'
import { packageNames } from './package-names.ts'

const args = process.argv.slice(2)
const collect = args[0] === '--packages'
const version = JSON.parse(readFileSync('package.json', 'utf8')).version
const files = collect
  ? packageNames(version, process.platform, process.env.ARCH || process.arch)
  : readdirSync('dist').filter((file) => args.some((ext) => file.endsWith(ext)))
if (collect) mkdirSync('packages', { recursive: true })

async function checksum(): Promise<void> {
  for (const file of files) {
    const source = 'dist/' + file
    if (!statSync(source).size) throw new Error('Empty package ' + file)
    const hash = createHash('sha256')
    for await (const chunk of createReadStream(source)) hash.update(chunk)
    const output = collect ? 'packages/' + file : source
    if (collect) renameSync(source, output)
    writeFileSync(output + '.sha256', hash.digest('hex'))
    console.log('Verified', file)
  }
}
checksum().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
