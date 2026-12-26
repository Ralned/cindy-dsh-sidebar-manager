# DSH 插件管理 / DSH Plugin Manager

<p align="center">
  <img src="assets/icon.png" width="96" alt="DSH Plugin Manager" />
</p>

在 Cindy 主界面整页浏览 **DeepSeek Harness (`dsh`)** 公开插件市场、管理本机 `dsh` 引擎（`acp`）插件与 `cordis.patch.yml` 补丁，并一键启动 `dsh web` 查看全部网页 UI 插件。

A Cindy plugin to browse the public **DeepSeek Harness (`dsh`)** plugin catalog in a full main view, manage local `acp` engine plugins and `cordis.patch.yml` patches, and launch `dsh web` for web UI plugins.

---

## 界面截图 / Screenshots

> 以下截图由本插件真实前端页面配合脱敏示例数据渲染。 / Rendered from the real plugin UI with sanitized sample data.

### 市场浏览 / Market
![DSH 插件市场](screenshots/market.png)

### 已安装插件 / Installed Plugins
![已安装插件](screenshots/plugins.png)

### 环境、Web UI 与 Cordis 补丁设置 / Settings & Patches
![设置与补丁](screenshots/settings.png)

---

## 功能特性 / Features

- **市场（默认首页）**：通过 `cindy.fetch` 拉取官方 Format-1 索引（`cdn.jsdelivr.net/npm/dsh-plugin-catalog/index.json`，回落 `dshmarket.com/index.json`，15 分钟缓存），支持搜索、分类、排序、分页与一键安装。
- **前置检测与安装**：依次检查 **Node.js → `dsh` → `pnpm` → `dsh-market`**；支持通过本机包管理器（`brew` / `winget` / `choco` / `scoop` / `fnm` / `volta`）安装 Node.js LTS，无包管理器时通过 Cindy 受控下载从 `nodejs.org` 官方直下并校验 SHA-256 解压安装（Windows 位于 `%LOCALAPPDATA%\dsh-node`，macOS/Linux 位于 `~/.local/node`），并一键安装 `pnpm` 与启用 `dsh-market`。
- **已安装**：查看 `acp` Profile 插件列表，支持手动输入 npm / GitHub / 本地路径安装或一键移除（附实时日志与失败定位）。
- **同步 `web` profile**：默认勾选「安装插件时同步安装到 `web` profile」（可手动取消并记忆），便于直接体验 `dsh-context` 等网页 UI 插件。
- **Web UI 预览**：点击顶部 **Web UI** 自动启停本机 `dsh web`（仅监听 `127.0.0.1`，默认端口 `3080`）：
  - 在有活跃对话会话的侧栏模式中，通过 `cindy.preview` 在右侧栏内置浏览器打开；
  - 在独立整页模式下，自动展示「在浏览器打开 ↗」与「复制地址」快捷条。
- **设置与补丁管理**：集中管理环境状态、`dsh-market`、`dsh web` 端口与启停、路径与安装源，以及全局 / `acp` `cordis.patch.yml` 可视化启停与原始 YAML 编辑（保存前自动生成 `.bak` 备份）。

---

## 安装 / Installation

1. 前往本仓库 **Releases** 页面下载 `dsh-sidebar-manager-1.0.0.cindy`；
2. 拖入 Cindy Desktop 客户端或通过插件页导入并启用；
3. 要求 Cindy Desktop **`>= 0.1.206`**。

---

## 权限与安全说明 / Permissions & Notes

- **网络域名（`network.hosts`）**：`cdn.jsdelivr.net`、`dshmarket.com`、`nodejs.org`（用于拉取公开插件索引及官方 Node.js LTS 安装包与 SHA-256 校验值）。
- **本地预览域名（`preview.hosts`）**：`127.0.0.1`、`localhost`（仅用于打开本机 `dsh web`）。
- **Node 工作进程**：仅在用户点击按钮时执行本机 `node` / `dsh` / `pnpm` / `npm` 命令或启停 `dsh web`。
- **沙箱隔离**：不会读取 `workbuddy-dsh` 等其他 Cindy 插件的私有账号目录。
- **图标说明**：`assets/icon.png` 与 `assets/nav.svg` 取自官方 `@deepseek-ai/dsh-web-frontend` 包中的图标资源；DeepSeek 商标与图标版权归其各自所有者所有。
- 增删插件后需新开或重启对应的 `dsh` 会话才会生效。

## License

MIT — see [LICENSE](LICENSE).
