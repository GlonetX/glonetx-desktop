export function packageNames(version: string, platform: string, arch: string): string[] {
  if (platform === 'win32' && ['x64', 'arm64'].includes(arch)) {
    return ['setup.exe', 'portable.7z'].map((suffix) =>
      ['sparkle-windows', version, arch, suffix].join('-')
    )
  }
  if (platform === 'darwin' && arch === 'arm64') return ['sparkle-macos-' + version + '-arm64.pkg']
  const linux: Record<string, string[]> = {
    x64: ['amd64.deb', 'x86_64.rpm', 'x64.pkg.tar.zst'],
    arm64: ['arm64.deb', 'aarch64.rpm', 'aarch64.pkg.tar.zst'],
    loong64: ['loong64.deb', 'loongarch64.rpm', 'loong64.pkg.tar.zst']
  }
  if (platform === 'linux' && Object.hasOwn(linux, arch)) {
    return linux[arch].map((suffix) => 'sparkle-linux-' + version + '-' + suffix)
  }
  throw new Error('Unsupported platform or architecture')
}
