# 功能：DeepSeek 对话

> 当前版本：v0.2.0（2026-11-29）

## 概述

用户输入问题，主进程调用 DeepSeek（OpenAI 兼容协议）获取回答，以**流式**方式回推渲染层，让答案一步步「流淌在眼前」，贴合木牛流马「可观察地工作」的核心理念。

## 设计

### 流式客户端（`src/deepseek.ts`）

- `streamChat(messages, signal)` 是一个 `AsyncGenerator<string>`，逐 delta 产出文本。
- 请求体：`{ model, messages, stream: true, temperature: 0.7 }`。
- 解析 SSE：按 `\n` 切行，处理 `data:` 前缀，`[DONE]` 结束。
- 通过 `AbortSignal` 支持中途取消。

### 请求编排（`src/main.ts`）

- `chat:send` handler 内：
  1. 持久化 user 消息；
  2. 组装完整 `messages`（含历史，实现多轮上下文）；
  3. `for await` 消费生成器，每个 delta 通过 `chat:chunk` 回推；
  4. 正常结束 → 持久化 assistant 消息 → `chat:done`；
  5. 异常 → 已生成部分仍落盘 → `chat:error` / `chat:aborted`。
- 同一会话同时只允许一个进行中请求（`activeStreams` map 防重入）。

### 渲染层（`src/renderer/renderer.ts`）

- 收到 `chat:chunk` 累加文本并实时渲染，尾部加闪烁 caret。
- 完成/出错时替换为最终 Markdown。
- 自带轻量 Markdown 渲染（代码块、行内代码、加粗、标题、列表、链接），不引入外部依赖。

## 模型与配置

- 模型字段为**自由文本**（带建议列表），可输入任意模型 ID，默认 `deepseek-v4-flash`。
- 建议模型：`deepseek-v4-flash`（通用对话，1M 上下文）、`deepseek-v4-pro`（更高能力，1M 上下文）。
- 旧别名 `deepseek-chat` / `deepseek-reasoner` 已被 DeepSeek 标记为弃用，建议迁移到 v4 系列。
- V4 通过 `thinking` 参数在同一模型内切换思考模式，本版暂未暴露该开关（当前走非思考模式）。
- `baseUrl` 默认 `https://api.deepseek.com`，可在设置中改（便于切代理/兼容端点）。
- API Key 从 `~/.muniu/config.json` 或环境变量 `DEEPSEEK_API_KEY` 读取。

## 待办 / 已知限制

- [ ] V4 的 `thinking` 思考模式开关暂未暴露（当前仅走非思考模式）。
- [ ] 未做上下文裁剪（超长会话可能超 token 上限）。

## 版本记录

| 版本 | 日期 | 变更 |
| --- | --- | --- |
| v0.1.0 | 2026-11-29 | 初始版本：流式对话、中止、错误处理、轻量 Markdown 渲染。 |
| v0.2.0 | 2026-11-29 | 模型改为自由文本输入，默认 `deepseek-v4-flash`，支持 v4 系列（flash/pro），标注旧别名弃用。 |
