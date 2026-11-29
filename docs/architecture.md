# 整体架构

> 当前版本：v0.5.0（2026-11-29）

## 定位

Muniu 是**个人 AI agent**：用来处理日常工作的私人助手。核心理念是「可被观察地工作」——它自己干活，但每一步都流淌在你眼前，没有黑盒。

当前阶段（v0.1.0）先落地最小可用形态：一个 Electron 桌面壳，能输入问题、调用 DeepSeek 获取回答，并在本地 `~/.muniu` 持久化对话，支持多会话管理。后续在这个骨架上逐步长出更多 agent 能力（工具调用、任务编排、定时任务等）。

## 技术选型

- **Electron**：桌面壳与多进程模型。
- **TypeScript**：全栈使用 TS（主进程、preload、渲染层）。
- **tsc** 编译：直接用 TypeScript 编译器（运行在 Node 上）产出 JS，不引入 bundler，保持依赖最小。
- **DeepSeek API**：OpenAI 兼容协议，流式返回。

## 目录结构

```
muniu/
├── src/
│   ├── agent/             # agent 核心（对话系统，框架无关）
│   │   ├── index.ts       # 对外出口（public API）
│   │   ├── types.ts       # 域类型
│   │   ├── storage.ts     # ~/.muniu 持久化
│   │   ├── session.ts     # 会话编排
│   │   └── provider/      # 模型提供商抽象层
│   │       ├── types.ts   # ModelProvider 接口
│   │       ├── deepseek.ts
│   │       └── index.ts   # 注册表 / 工厂
│   ├── main/              # Electron 宿主（薄层）
│   │   ├── main.ts        # 窗口 + IPC 转发
│   │   └── preload.ts     # contextBridge 桥接
│   └── renderer/          # 前端（UI）
│       ├── index.html
│       ├── style.css
│       ├── renderer.ts
│       └── global.d.ts    # window.muniu 类型声明
├── scripts/
│   ├── build.mjs          # 静态资源复制
│   └── clean.mjs          # 清理 dist
├── tsconfig.main.json     # agent + main 编译
├── tsconfig.renderer.json # 前端编译
└── dist/                  # tsc 编译产物（git 忽略）
```

分层清晰：`src/agent/` 是对话系统核心（**不依赖 Electron**，未来可直接套 HTTP server 或打成二进制）；`src/main/` 只是 Electron 宿主（窗口 + IPC 转发）；`src/renderer/` 是前端。`npm run build` 一条命令统一编译，输出到 `dist/`。

## 进程模型

| 进程 | 职责 | 权限 |
| --- | --- | --- |
| main | Electron 宿主：创建窗口、注册 IPC，请求转发给 agent 核心（agent 核心在 main 进程内运行） | Node 全量 |
| preload | 用 contextBridge 暴露最小 API 给渲染层 | 受限 |
| renderer | 纯 UI，无 Node 能力 | 无（`contextIsolation: true`） |

渲染层不直接碰文件系统、不直接持有 API Key，全部通过 IPC 到主进程完成，密钥只在主进程内存与 `~/.muniu/config.json` 中。

## 数据流

```
用户输入
  → renderer（renderer.ts）
  → IPC invoke('chat:send')
  → main.ts 转发到 agent 核心（runChat）：持久化 → 经 provider 抽象层流式读取
  → 主进程逐 chunk 通过 event.sender.send('chat:chunk') 回推
  → renderer 边收边渲染（caret 动画 = 「看着它干活」）
  → 完成：main 持久化 assistant 消息，回推 chat:done
```

## IPC 通道

| 通道 | 方向 | 说明 |
| --- | --- | --- |
| `sessions:list` / `get` / `create` / `rename` / `delete` | invoke | 会话管理 |
| `config:get` / `config:set` | invoke | 配置（不暴露真实 key） |
| `provider:list` | invoke | 列出可用模型提供商 |
| `chat:send` | invoke | 发起对话，内部流式回推 |
| `chat:abort` | invoke | 中止进行中的请求 |
| `chat:chunk` / `done` / `error` / `aborted` | main → renderer | 流式事件 |
| `shell:openExternal` | invoke | 打开外部链接 |

## 存储

见 [features/data-layout.md](features/data-layout.md)。一句话：所有用户数据都在 `~/.muniu`（账户/项目/会话、记忆、技能、任务产物、日志、缓存），程序代码在安装目录。

## 能力地图（对标 Codex / Claude Code / WorkBuddy）

| 能力 | Codex | Claude Code | WorkBuddy | Muniu |
| --- | --- | --- | --- | --- |
| 会话管理 | ✅ | ✅ | ✅ | ✅ 账户→项目→会话 |
| 多模型 | ✅ | ✅ | — | ✅ provider 抽象层 |
| 分层记忆 | ✅ | ✅ | — | 🧭 `memory/` 已预留 |
| 技能/命令 | ✅ | ✅ | — | 🧭 `skills/` 已预留 |
| 工具调用 | ✅ | ✅ | ✅ | 📋 规划 |
| MCP 扩展 | ✅ | ✅ | — | 📋 规划 |
| 权限/审批 | ✅ | ✅ | ✅ 沙箱 | 📋 规划 |
| 检查点/回滚 | ✅ | ✅ | ✅ 自动备份 | 📋 规划 |
| 子代理/并行 | ✅ | ✅ | ✅ 多任务 | 📋 规划 |
| 生命周期钩子 | — | ✅ | — | 📋 规划 |
| 工作模式（agent/plan/ask） | 部分 | 部分 | ✅ | 📋 规划 |
| 任务交付物（文档/PPT/数据） | — | — | ✅ | 🧭 `workspace/` 已预留 |
| 可观察执行 | 部分 | 部分 | — | ✅ 核心理念 |
| 多端（桌面/CLI/Web） | ✅ | ✅ | ✅ | 📋 HTTP 分离 |

### 从标杆提炼的关键设计

- **工作模式 `mode`**：`agent`（直接做）/ `plan`（先计划后做）/ `ask`（只答不做），任务级可切换。
- **执行内核（Harness 式）**：任务拆解 → 工具选择 → 上下文管理 → 异常处理 → 结果校验。
- **安全三件套**：沙箱执行 + 删除保护（checkpoints）+ 自动备份。
- **记忆分层**：用户级 / 项目级 / 会话级（对标 CLAUDE.md / AGENTS.md）。
- **扩展面**：skills（命令）、MCP（外部工具）、hooks（钩子）、plugins（插件）。

> 实现顺序建议：工具调用+权限 → 三模式+plan → 检查点/回滚 → 记忆分层 → skills → MCP → 子代理/并行 → 钩子。

## 版本记录

| 版本 | 日期 | 变更 |
| --- | --- | --- |
| v0.1.0 | 2026-11-29 | 初始版本：确立 Electron + TS + tsc 骨架、进程模型、IPC 与存储设计，明确个人 agent 演进方向。 |
| v0.2.0 | 2026-11-29 | 抽出 provider 抽象层（`ModelProvider` 接口 + 注册表），配置增加 `activeProvider`，为多模型接入预留扩展点。 |
| v0.3.0 | 2026-11-29 | 前端与 server 目录分离（`src/renderer` / `src/main` / `src/shared`），统一 `npm run build` 编译；路线图补充 HTTP 前后端分离与跨平台打包。 |
| v0.4.0 | 2026-11-29 | agent 核心独立为 `src/agent/`（框架无关，无 Electron 依赖），`main.ts` 收敛为薄宿主；为 HTTP server / 二进制化铺路。 |
| v0.5.0 | 2026-11-29 | 新增「能力地图」，对标 Codex / Claude Code / WorkBuddy 补齐设计：工作模式、执行内核、安全三件套、记忆分层、MCP/hooks/plugins 等扩展面。 |
