# 功能：对话协议（agent ↔ 前端）

> 当前版本：v0.2.0（2026-11-30）

## 概述

定义 **agent 与前端之间的通信协议**——agent 输出什么、前端怎么渲染。协议独立放在 `src/agent/protocol/`，是前端渲染组件的唯一契约来源。

**方向性决策（已锁定，不返工）**：

1. **协议对齐 AG-UI**（Agent-User Interaction Protocol）——不自造事件模型，采用开放标准；后续直接复用 AG-UI 生态（SDK / 渲染组件）。
2. **传输采用「提交 + 订阅」分离**（类似 opencode 的 `prompt_async` + SSE）——提交后拿 `runId`，单独订阅事件流，可重连、可多端观察，契合「高可用 + 可观测」。

**内容目标**：v1 只支持 Markdown；后续按需扩展更多渲染组件（代码块、表格、图表、工具调用卡片等）。

## 设计

### 事件模型（对齐 AG-UI）

agent → 前端按顺序发出一串事件，事件名与 AG-UI 一致：

| 事件 | 含义 | 载荷 |
| --- | --- | --- |
| `RUN_STARTED` | 运行开始 | `{ threadId, runId }` |
| `TEXT_MESSAGE_START` | 助手消息开始 | `{ messageId, role }` |
| `TEXT_MESSAGE_CONTENT` | 文本增量（markdown） | `{ messageId, delta }` |
| `TEXT_MESSAGE_END` | 助手消息结束 | `{ messageId }` |
| `RUN_FINISHED` | 运行完成 | `{ threadId, runId }` |
| `RUN_ERROR` | 运行出错 | `{ message }` |

预留（AG-UI 已定义，按需启用）：`TOOL_CALL_*`、`REASONING_MESSAGE_*`、`STATE_SNAPSHOT/DELTA`、`MESSAGES_SNAPSHOT`、`STEP_*`、`INTERRUPT`。

## 前端渲染组件

| 组件 | 内容块 | 状态 |
| --- | --- | --- |
| Markdown 渲染器 | `markdown` | ✅ 已实现（`renderer.ts` 内的轻量 markdown 渲染） |
| 代码块 | `code` | 📋 预留 |
| 表格 | `table` | 📋 预留 |
| 图表 | `chart` | 📋 预留 |
| 工具调用卡片 | `tool-call` | 📋 预留（配合「可观测执行」） |

## 扩展方式（新增一个渲染组件）

1. 在 `src/agent/protocol/types.ts` 的 `ContentBlock` 联合类型追加成员（如 `CodeBlock`）。
2. 在 `session.ts` 让 agent 能产出该块类型。
3. 前端新增对应渲染组件，并注册到 `renderBlock(block)` 分发器。
4. 同步本文件版本记录，不新建文档。

## 与现有实现的关系（过渡态）

当前 `main.ts` 仍用 Electron IPC（`chat:chunk` / `chat:done` / …）作为**临时传输**。下一步迁移到 HTTP「提交 + 订阅」：

```
POST /sessions/:id/prompt   →  { runId }            # 提交，异步启动
GET  /runs/:runId/events    →  SSE（AG-UI 事件流）    # 订阅
```

- 提交立即返回 `runId`，run 在后台跑，连接可断、可重连、可多端观察。
- agent 核心（`runChat`）已传输无关，HTTP 只是套一层适配器，不重写。

## 版本记录

| 版本 | 日期 | 变更 |
| --- | --- | --- |
| v0.1.0 | 2026-11-29 | 初始版本：确立内容块 + 流式事件模型，v1 仅 Markdown，预留 code/table/chart/tool-call 等渲染组件扩展点。 |
| v0.2.0 | 2026-11-30 | 方向性决策锁定：协议对齐 AG-UI（RUN_* / TEXT_MESSAGE_*），传输采用「提交 + 订阅」分离（prompt_async + SSE）。 |
