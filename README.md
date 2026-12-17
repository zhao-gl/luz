# Lumen Notes

本地优先的 Markdown 笔记工具。原型见 `../lumen-notes-ui/index.html`。

架构：**Tauri 2 + React 19 + TypeScript + Tailwind 4**，重计算放在 Rust 侧，React 只做 UI 与交互。

## 架构分工

```
┌─────────────────────────────────────────────────┐
│  React (UI)                                      │
│   Titlebar / Rail / FileTree / Tabs / Editor     │
│   RightPanel / CommandPalette / Settings         │
│                    │ IPC (invoke)                 │
├────────────────────┼─────────────────────────────┤
│  Rust core (src-tauri/src/core)                  │
│   vault.rs    文件树扫描 / 笔记 CRUD / 缓存        │
│   markdown.rs pulldown-cmark 解析 / 双链 / 大纲    │
│   search.rs   全文搜索 / 上下文摘要                │
├─────────────────────────────────────────────────┤
│  Plugin system (src-tauri/src/plugins)           │
│   manifest / manager / 扩展点贡献                  │
└─────────────────────────────────────────────────┘
```

**为什么把编辑器核心放 Rust**：Markdown 解析、双链提取、全文搜索、文件遍历都是 CPU/IO 密集操作。React 侧把原文通过 `parse_markdown`  command 交给 Rust，拿回结构化 HTML + 大纲 + 链接，主线程只负责渲染，文档再大也不卡 UI。

## 开发命令

```bash
pnpm install
pnpm tauri dev       # 启动桌面应用（需 WebView2 + MSVC Build Tools）
pnpm dev             # 仅在浏览器预览 UI（使用内置 mock 数据，无需 Tauri）
pnpm build           # 仅构建前端
cargo check          # 在 src-tauri/ 下检查 Rust
pnpm tauri build     # 打包
```

`src/core/ipc.ts` 会根据运行环境自动切换：Tauri 内调用真实 Rust 命令，浏览器里用 mock 数据，方便纯前端迭代 UI。

### 编辑模式

「编辑」使用 Vditor 即时渲染，可在同一编辑区直接修改正文；「源码」保留对原始 Markdown 的精确控制，「展示」使用 Rust 解析结果。打开笔记不会自动改写原文；即时编辑后的保存可能按 Vditor 的规则整理部分空行和列表间距。

`pnpm dev` 和 `pnpm build` 会从已安装的 Vditor 包生成本地运行资源，安装包中的编辑器也从应用内加载这些资源。

### 纯本地启动（不依赖 dev server）

`src-tauri/Cargo.toml` 里声明了 `custom-protocol` feature。它让 tauri 的 build script
不再设置 `dev` cfg（`dev = !custom_protocol`），于是 Tauri 会走 `tauri://` 自定义协议
加载**编译进二进制的 `frontendDist` 资源**，而不是去访问 `devUrl`。因此：

```bash
# 完全自包含的可执行文件：不需要 vite，不需要任何网络
cd src-tauri
cargo build --features custom-protocol
./target/debug/lumen-notes.exe
```

`pnpm tauri build` 会自动带上这个 feature，产出的安装包同样不依赖网络。

> WebView2 侧已通过 `tauri.conf.json` 的 `additionalBrowserArgs` 关闭了一切外部网络行为
> （后台网络、组件更新、域可靠性、崩溃上报、安全浏览自动更新、代理自动探测 WPAD/PAC、
> 首次运行检查、默认浏览器检查、翻译/优化提示/媒体路由等边缘功能），保证启动与运行
> 全程不发起外部请求。注意 Chromium 只认最后一个 `--disable-features`，多组 feature
> 必须合并写进同一个参数里。
>
> 窗口另设了 `backgroundColor: "#19191b"`，WebView 首帧到达前窗口就是应用底色，
> 不会出现刺眼的白屏闪烁。

> 环境提示：本工作区的代理会拦截 crates.io 索引请求。`src-tauri/.cargo/config.toml` 已改用 rsproxy 镜像并禁用 HTTP/2 多路复用；如需在此环境重新拉取依赖，请用 `env -u HTTP_PROXY -u HTTPS_PROXY -u http_proxy -u https_proxy cargo ...` 直连镜像。同理，`tauri build` 打包 MSI 时需要从 GitHub 下载 WiX，可能受代理影响；`tauri dev` 与 `cargo build` 不受影响。

## 插件系统（已预留）

插件是 `<Vault>/.lumen/plugins/<id>/manifest.json` 描述的目录。启动时 `PluginManager::discover()` 扫描清单并注册贡献点，首次运行会生成一个示例插件 `lumen.example.hello`。

manifest v1 支持的扩展点（`contributions[].type`）：

| 类型 | 说明 |
| --- | --- |
| `command` | 命令面板命令 |
| `panelView` | 右侧面板自定义视图 |
| `markdownProcessor` | Markdown 后处理钩子 |
| `theme` | 主题（CSS 变量覆盖） |
| `slashCommand` | 编辑器斜杠命令 |

IPC：`list_plugins` / `set_plugin_enabled` / `plugin_contributions` / `rescan_plugins`。前端设置页「插件」中可开关、重新扫描。

> 当前阶段只实现了发现、清单解析、生命周期状态与贡献点注册；真正的第三方代码执行（WASM 沙箱）是下一步，可在 `plugins/manager.rs` 的 hook 注册处接入，不影响现有 IPC 契约。

## 设计系统

`src/index.css` 顶部集中定义 token（明暗两套），与原型一一对应。`data-layout="island|classic"` 与 `data-theme="dark|light"` 挂在 `<html>` 上驱动布局与主题。

## 数据位置

Vault 默认在应用数据目录 `app_data_dir()/vault`。用 `vault_root` command 可查询实际路径。所有笔记为纯 `.md` 文件，可直接用其他编辑器打开。
