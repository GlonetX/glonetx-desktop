### 功能与性能

- 隐藏或最小化主窗口时，暂停连接详情和侧栏内存统计，保留托盘网速、最近 10 秒的流量曲线和日志记录。恢复窗口后按需重新订阅。
- 连接列表按实际采样间隔计算速率，保留全部活动连接和最近 200 条已关闭记录。无流量时暂停悬浮窗旋转动画。
- 日志页打开时即时追加新记录，离开后改为分批同步。未设置 Wi-Fi 直连规则时停止定时查询网络名称。
- 新增 Tailscale 页面，可复制出站配置模板、重启内核并打开日志或覆写设置。

### 问题修复

- 修复内核长时间断开后网速或连接统计无法恢复的问题，避免快速切换窗口时重复订阅日志和流量。
- 修复清空日志后旧记录再次出现的问题，保留用户设置的日志条数上限。
- 在同一 Wi-Fi 下修改直连名单后立即重新判断，保留手动选择的模式。修复 macOS 把已保存的网络误当成当前网络的问题。
- 关闭连接或内存统计后及时释放订阅，避免内核继续发送已不需要的数据。

### 内核更新

- 本次正式构建的稳定内核为 GlonetX Core 26.12.4，改进空闲流量采样、控制器重启和 UDP 连接关闭时的资源回收。保留可选的上游 Alpha 内核。

### 安装提示

本次 macOS 版本仅支持 Apple 芯片，未使用 Developer ID 签名或进行 Apple 公证。Windows 安装包未使用 Authenticode 签名。

### 下载安装

安装包沿用 Sparkle 文件名。Windows 用户可选择安装版或便携版。Linux 用户请按发行版和处理器架构选择。

| 系统 | 架构 | 下载 |
|---|---|---|
| Windows | x64 | [安装版](https://github.com/GlonetX/glonetx-desktop/releases/download/26.12.1/sparkle-windows-26.12.1-x64-setup.exe) · [便携版](https://github.com/GlonetX/glonetx-desktop/releases/download/26.12.1/sparkle-windows-26.12.1-x64-portable.7z) |
| Windows | ARM64 | [安装版](https://github.com/GlonetX/glonetx-desktop/releases/download/26.12.1/sparkle-windows-26.12.1-arm64-setup.exe) · [便携版](https://github.com/GlonetX/glonetx-desktop/releases/download/26.12.1/sparkle-windows-26.12.1-arm64-portable.7z) |
| macOS | Apple 芯片 | [PKG](https://github.com/GlonetX/glonetx-desktop/releases/download/26.12.1/sparkle-macos-26.12.1-arm64.pkg) |
| Linux | x64 | [DEB](https://github.com/GlonetX/glonetx-desktop/releases/download/26.12.1/sparkle-linux-26.12.1-amd64.deb) · [RPM](https://github.com/GlonetX/glonetx-desktop/releases/download/26.12.1/sparkle-linux-26.12.1-x86_64.rpm) · [Pacman](https://github.com/GlonetX/glonetx-desktop/releases/download/26.12.1/sparkle-linux-26.12.1-x64.pkg.tar.zst) |
| Linux | ARM64 | [DEB](https://github.com/GlonetX/glonetx-desktop/releases/download/26.12.1/sparkle-linux-26.12.1-arm64.deb) · [RPM](https://github.com/GlonetX/glonetx-desktop/releases/download/26.12.1/sparkle-linux-26.12.1-aarch64.rpm) · [Pacman](https://github.com/GlonetX/glonetx-desktop/releases/download/26.12.1/sparkle-linux-26.12.1-aarch64.pkg.tar.zst) |
| Linux | LoongArch 64 | [DEB](https://github.com/GlonetX/glonetx-desktop/releases/download/26.12.1/sparkle-linux-26.12.1-loong64.deb) · [RPM](https://github.com/GlonetX/glonetx-desktop/releases/download/26.12.1/sparkle-linux-26.12.1-loongarch64.rpm) · [Pacman](https://github.com/GlonetX/glonetx-desktop/releases/download/26.12.1/sparkle-linux-26.12.1-loong64.pkg.tar.zst) |

每个安装文件均附有同名 `.sha256` 校验文件。也可下载 [SHA-256 校验清单](https://github.com/GlonetX/glonetx-desktop/releases/download/26.12.1/SHA256SUMS) 核对。
