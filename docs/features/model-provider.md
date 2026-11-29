# 功能：模型提供商抽象层

> 当前版本：v0.1.2（2026-11-29）

## 概述

把「调用哪个大模型」抽象成可插拔的 provider 层。当前只接入 DeepSeek，未来可接入更多提供商（OpenAI、Claude、本地模型等）而不改动上层调用逻辑。

## 设计

### 接口（`src/agent/provider/types.ts`）

- `ModelProvider`：`id` / `label` / `streamChat(request, signal)`（返回 `AsyncGenerator<string>`）。
- `StreamRequest`：`messages` / `model` / `temperature?`。
- `ProviderCredentials`：`apiKey` / `baseUrl`。

上层（main 进程）只依赖接口，不感知具体厂商；流式行为由各提供商自行实现。

### 注册表与工厂（`src/agent/provider/index.ts`）

- 注册表 `providers`：`id → { info, factory }`。
- `getProvider(id, credentials)`：按 id 取工厂并实例化。
- `listProviders()`：返回 `[{ id, label }]`，供设置界面渲染「提供商」下拉。

### DeepSeek 实现（`src/agent/provider/deepseek.ts`）

- 类 `DeepSeekProvider implements ModelProvider`，凭证由构造注入（不再依赖 storage），流式 SSE 解析逻辑保持不变。

## 接入新提供商

1. 在 `src/agent/provider/` 下新增实现类，`implements ModelProvider`；
2. 在 `index.ts` 注册表登记 `{ info, factory }`；
3. 设置界面的提供商下拉会自动出现新选项（来源于 `listProviders()`）。

## 配置

- `config.activeProvider` 决定当前使用哪个提供商（默认 `deepseek`）。
- 凭证目前仍是扁平的 `apiKey/baseUrl/model`（单提供商够用）；接入第二个提供商时，再下沉为 `providers` 嵌套结构（届时在此追加版本）。

## 版本记录

| 版本 | 日期 | 变更 |
| --- | --- | --- |
| v0.1.0 | 2026-11-29 | 初始版本：抽出 `ModelProvider` 接口 + 注册表，DeepSeek 迁入 provider 层，配置增加 `activeProvider`。 |
| v0.1.1 | 2026-11-29 | 目录随前后端分离调整：`src/provider/` → `src/main/provider/`。 |
| v0.1.2 | 2026-11-29 | 目录随 agent 核心独立调整：`src/main/provider/` → `src/agent/provider/`。 |
