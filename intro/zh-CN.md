从 Cindy 左侧导航或全局侧边栏打开 **DSH 插件管理**，即可浏览 `dsh` 公开插件市场、管理本机 `dsh` 引擎（`acp`）插件与补丁，并一键在右侧栏内置浏览器打开 `dsh web` 使用全部网页 UI 插件。

- **市场**：从 `cdn.jsdelivr.net`（备选 `dshmarket.com`）拉取公开目录，支持搜索、分类、排序与一键安装；未安装 `pnpm` 或 `dsh-market` 时顶部提供一键安装前置与市场按钮。
- **已安装**：查看 `acp` 引擎已安装插件，支持手动添加 npm / GitHub / 本地路径插件或移除。
- **Web UI 侧栏预览**：点击右上角 **Web UI** 自动启动本机 `dsh web`（仅监听 `127.0.0.1`）并用 Cindy 右侧栏内置浏览器打开，原样运行 `dsh-context`、`dsh-better-sidebar`、`dsh-market` 等全部网页 UI 插件。
- **设置**：集中整合环境状态、`dsh-market` 管理、`dsh web` 启停与端口配置、可选「安装插件时同步到 `web` profile」开关、路径与安装源偏好，以及全局 / `acp` `cordis.patch.yml` 编辑（自动备份 `.bak`）。

**说明**
- 需本机已安装 `dsh` CLI；仅在点击按钮时执行本机命令或启停 `dsh web`。
- 预览仅限 `127.0.0.1` / `localhost`；目录读取仅访问 `cdn.jsdelivr.net` 和 `dshmarket.com`。
- 改动需新开/重启对应的 `dsh` 会话生效；受沙箱隔离限制，不读取 `workbuddy-dsh` 等其他插件的私有账号目录。
