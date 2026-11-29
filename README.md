# Muniu 木牛

> A professional AI worker you can watch at work.
> 会自己干活的机器，而且每一步都流淌在你眼前。

**木牛（Muniu）** 是个人 AI agent，用来处理日常工作。它不是「只给建议」的对话框，而是会自己干活、并且**每一步都流淌在你眼前**的机器——没有黑盒。

> 命名灵感来自诸葛亮的「木牛流马」——传说中会自动运粮的机关，寓意「会自己干活、过程透明可见」。

## 特性（v0.1.0）

- 🖥️ **Electron 桌面应用**（macOS），全栈 TypeScript、`tsc` 编译（无 bundler）
- 💬 **DeepSeek 流式对话**——答案逐字生成、可中止；支持 `deepseek-v4-flash` / `deepseek-v4-pro`
- 🔌 **多模型提供商抽象层**——预留接入 OpenAI / Claude / 本地模型
- 📁 **账户 → 项目 → 会话** 三级数据模型，数据本地存 `~/.muniu`（完全归你）
- 🎨 **暖色极简 UI** + 可爱小马 logo
- 📦 **mac 打包**（`.dmg` / `.zip` / `.app`）

## 快速开始

```bash
npm install
npm start
```

首次运行在「设置」里填入 DeepSeek API Key（或导出环境变量 `DEEPSEEK_API_KEY`）。

## 打包

```bash
npm run dist
```

产出在 `release/`：`.dmg`（双击拖到 Applications 安装）、`.zip`、`.app`。

## 架构

```
src/
├── agent/      # agent 核心（框架无关，不依赖 Electron）：storage / session / provider
├── main/       # Electron 宿主（薄层）：窗口 + IPC
└── renderer/   # 前端 UI
```

对话数据、记忆、技能、任务产物都本地持久化到 `~/.muniu`。详见 [docs/architecture.md](docs/architecture.md)。

## 文档

- [docs/](docs/) —— 设计文档（一个功能一份文档，版本在文档内演进）
- [CHANGELOG.md](CHANGELOG.md) —— 版本变更
- [AGENTS.md](AGENTS.md) —— 面向 AI 编码代理的项目说明

## License

[MIT](./LICENSE) © 2026 Wang Zhongyou
