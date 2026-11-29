# 木牛 设计文档

> Muniu（木牛）—— 一个你能亲眼看着它干活的个人 AI agent。

本目录存放项目的设计文档。目标不是「写完就归档」，而是随项目一起持续演进。

## 文档约定

1. **一个功能一份文档**：每个独立功能对应 `features/` 下的一份文档；跨功能的整体设计放在 `architecture.md`。
2. **版本在文档内管理**：每份文档顶部标注当前版本号与日期；功能演进时**在原文档上更新正文**，并在文末「版本记录」表格**追加一行**。
   - 不要因为一个小改动就新建一份文档；
   - 只有出现**全新的独立功能**时，才新建一份 `features/<name>.md`。
3. **版本号**：语义化 `vX.Y.Z` —— 破坏性设计变更升主版本（X），新增能力升次版本（Y），修正/澄清升补丁版本（Z）。首版一律 `v0.1.0`。

## 文档索引

| 文档 | 说明 | 当前版本 |
| --- | --- | --- |
| [architecture.md](architecture.md) | 整体架构、进程模型、技术选型、能力地图 | v0.6.0 |
| [features/chat.md](features/chat.md) | DeepSeek 对话（流式生成、中止、错误处理） | v0.2.0 |
| [features/chat-protocol.md](features/chat-protocol.md) | 对话协议（agent↔前端，内容块 + 流式事件，v1 仅 Markdown） | v0.1.0 |
| [features/agent-execution.md](features/agent-execution.md) | 执行能力与安全（skills / code / 轻量沙箱 / 授权） | v0.1.0 |
| [features/model-provider.md](features/model-provider.md) | 模型提供商抽象层（可插拔，多模型接入） | v0.1.2 |
| [features/data-layout.md](features/data-layout.md) | 本地数据目录 `~/.muniu`（账户/项目/会话/记忆/技能/任务） | v0.4.0 |
| [features/session-management.md](features/session-management.md) | 会话可视化管理（列表、新建、续聊、重命名、删除） | v0.1.0 |
