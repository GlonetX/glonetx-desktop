# 本地内核验证

在与目标架构一致的机器上，使用可信的本地可执行文件以及对应的 SHA-256。以下命令在仓库根目录运行。Unix 测试使用临时配置和 Unix socket，不启用 TUN、DNS 或系统代理，不替换现有应用内核。

```sh
node scripts/test-local-core.ts /absolute/path/to/core YOUR_SHA256
```

如需本地打包，在独立构建目录中运行以下命令。把示例路径和摘要替换成实际值。

```sh
GLONETX_LOCAL_CORE=/absolute/path/to/core GLONETX_LOCAL_CORE_SHA256=YOUR_SHA256 pnpm run prepare
```

该步骤会将校验通过的文件写入当前工作区的 `extra/sidecar/mihomo`（Windows 加 `.exe`），并按原流程准备 Alpha 及其他资源。后续打包沿用此文件。清除这两个环境变量并重新运行 `pnpm run prepare` 可恢复默认上游内核。请勿同时设置 `SKIP_PREPARE=1` 或 Linux 系统内核专用构建选项。
