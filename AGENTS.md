# GlonetX 版本号与 Changelog 规范

本仓库属于 **GlonetX** 多仓库生态，遵循统一的 **按月对齐（CalVer `YY.MM.z`）+ Patch 独立 + 上游溯源标注** 规范。

## 1. 版本号规则

- **格式**：`YY.MM.z`（例如 `26.12.0`、`26.12.1`）。
  - `YY.MM`：对外统一车次，全端（core / android / desktop / macos）齐头并进。
  - `z`：补丁号，各仓库独立递增（单端 bug 修复或热修不强制其他端跟着发版）。
- **与上游彻底解耦**：GlonetX 自身版本号独立迭代，不跟随上游仓库版本号；上游版本仅作为溯源信息标注。
- **Android `versionCode` 特殊约束**：
  - 必须严格单调递增，且高于历史值 `121200300`。
  - 统一使用 9 位整数：`YYMM` + 3 位补丁号 + 2 位迭代号 01（例如 `26.12.13` → `261201301`）。

## 2. 各仓库当前版本位置与上游关系

| 仓库 | 版本号位置 | 初始基线 | 上游来源 |
| :--- | :--- | :--- | :--- |
| `GlonetX/glonetx-core` | `constant/version.go` (`Version`) | `26.12.0` | `MetaCubeX/mihomo` (`Alpha`) |
| `GlonetX/glonetx-desktop` | `package.json` (`version`) | `26.12.0` | `xishang0128/sparkle` (`1.26.11`) |
| `GlonetX/glonetx-android` | `build.gradle.kts` (`versionName` / `versionCode`) | `26.12.0` / `261200000` | CMFA + 子模块 `glonetx-core` |
| `GlonetX/glonetx-macos` | `project.yml` (`MARKETING_VERSION` / `CURRENT_PROJECT_VERSION`) | `26.12.0` / `122` | 原生自研，构建依赖 `glonetx-core` |

## 3. Changelog 编写规范

每次提交都要递增本仓库的版本号，同时在 `ChangeLog.md` 顶部新增同版本章节，用列表说明本次具体变更。保留已有章节。示例

```markdown
## YY.MM.z（同步自上游 <上游项目> <上游版本>）

### Features
- 新增功能说明

### Bug Fixes
- 问题修复说明

### Core / Dependencies
- 内核或依赖更新说明（如 `glonetx-core 26.12.0`）
```

- 如果本次版本未同步上游，可省略括号或标注 `（内部迭代）`。
- 为兼容旧版客户端，桌面正式 Release 使用纯数字标签 `YY.MM.z`。

## Commit checks

- Run `git config --local core.hooksPath .githooks` once in a fresh clone.
- Run `python3 .github/scripts/changelog.py --staged` to check the exact staged files.
- Run `python3 .github/scripts/changelog.py --notes` to preview the committed release entry.
