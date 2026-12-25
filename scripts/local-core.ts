import { createHash, randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'

export function stageLocalCore(source: string, sha256: string, folder: string): string {
  if (!isAbsolute(source) || !statSync(source).isFile()) {
    throw new Error('GLONETX_LOCAL_CORE must be an absolute file path')
  }
  const bytes = readFileSync(source)
  if (
    bytes.length === 0 ||
    createHash('sha256').update(bytes).digest('hex') !== sha256.toLowerCase()
  ) {
    throw new Error('GLONETX_LOCAL_CORE_SHA256 must match the selected binary')
  }

  mkdirSync(folder, { recursive: true })
  const target = join(folder, process.platform === 'win32' ? 'mihomo.exe' : 'mihomo')
  const temporary = target + '.' + randomUUID()
  try {
    writeFileSync(temporary, bytes, { flag: 'wx', mode: 0o755 })
    renameSync(temporary, target)
  } finally {
    rmSync(temporary, { force: true })
  }
  return target
}

/** Cross-builds must use the core from the approved Android run for this exact target. */
export function stagePackageCore(
  directory: string,
  revision: string,
  arch: string,
  folder: string
): string {
  const info = JSON.parse(readFileSync(join(directory, 'build.json'), 'utf8'))
  if (
    !/^[0-9a-f]{40}$/.test(revision) ||
    info.revision !== revision ||
    info.platform !== process.platform ||
    info.arch !== arch ||
    !/^[0-9a-f]{64}$/.test(info.sha256)
  ) {
    throw new Error('Core revision, platform, architecture or digest does not match')
  }
  return stageLocalCore(join(directory, 'mihomo'), info.sha256, folder)
}
