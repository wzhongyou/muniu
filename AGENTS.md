# AGENTS.md

木牛流马（Muniu）—— 一个「可被观察地工作」的个人 AI agent：Electron 桌面应用，全栈 TypeScript，`tsc` 编译（无 bundler），DeepSeek 大模型，数据本地存 `~/.muniu`。

## 常用命令

- `npm run build` —— 编译 TS（`tsconfig.main.json` + `tsconfig.renderer.json`）到 `dist/`
- `npm start` —— 编译并以 dev 模式启动 Electron
- `npm run icon` —— 由 `assets/logo.svg` 生成 `build/icon.icns`
- `npm run dist` —— 编译 + 生成图标 + electron-builder 打包 mac app（产出 `release/`）

依赖走 npmmirror 镜像（见 `.npmrc`：registry + electron mirror）。

## 架构分层

- `src/agent/` —— **agent 核心**，框架无关、不 import electron：
  - `types.ts` 域类型、`storage.ts` 持久化、`session.ts` 会话编排（`runChat`）、`provider/` 模型提供商抽象层（`index.ts` 注册表 + `deepseek.ts` 实现）
- `src/main/` —— Electron 宿主（薄层）：`main.ts`（窗口 + IPC 转发到 agent）、`preload.ts`（contextBridge 暴露 `window.muniu`）
- `src/renderer/` —— 前端 UI：`renderer.ts` + `index.html` + `style.css` + `global.d.ts`（声明 `window.muniu` 类型）

渲染层是独立编译的浏览器全局脚本（`tsconfig.renderer.json`，DOM lib），**不 import** agent 类型，靠 `global.d.ts` 声明桥接 API。

## 数据布局（`~/.muniu/`）

- `accounts/<账户>/projects/<项目>/sessions/<会话>.json` —— 对话数据（账户→项目→会话三级）
- `memory/` 记忆、`skills/` 技能、`workspace/` 任务产物、`logs/`、`cache/`
- `config.json` —— `apiKey`、`activeProvider`、`activeAccountId`、`activeProjectId`、`model`

## 约定

- **全栈 TypeScript**，只用 `tsc` 编译，不引入 bundler。
- **文档版本管理**（`docs/`）：一个功能一份文档；演进时在原文档改正文 + 文末「版本记录」追加一行，**不新建文档**；只有全新独立功能才新建 `features/<name>.md`。
- **UI 极简**：暖色浅色主题（奶油底 / 暖棕文字 / 焦糖点缀），面向个人办公，功能强但界面简洁。
- **logo**：`assets/logo.svg`（可爱小马，暖木奶油配色），改后 `npm run icon`。
- **发版更新 CHANGELOG.md**：每次发版在 `CHANGELOG.md` 记录变更（Keep a Changelog 格式），并递增 `package.json` 的 `version`。

## 关键坑

- Electron 渲染层**不支持 `window.prompt()`**（会抛错）；需要输入时用渲染层自绘的 `promptInput()` 弹窗。
- macOS 会缓存 app 图标（Dock/Finder）；改图标后需 `killall Dock; killall Finder` 刷新。
- 当前**未签名**（无 Apple Developer 证书）；自动更新（electron-updater）在 macOS 上要求签名 + 公证，签了才能用。
- 运行时依赖（如 `electron-updater`）要放 `dependencies`，构建期工具（electron/tsc/electron-builder/sharp）放 `devDependencies`。
