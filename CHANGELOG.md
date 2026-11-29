# Changelog

本文件记录木牛流马（Muniu）的版本变更。格式遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/)，版本号遵循语义化版本。

## [Unreleased]

### 计划（下次继续）

- 工具调用（function calling）+ 权限模型
- 三种工作模式：agent / plan / ask
- 检查点 / 回滚
- 记忆分层（user / project / facts）
- skills、MCP、hooks、plugins
- 自动升级（electron-updater，需先签名 + 公证）
- HTTP 前后端分离（后端独立二进制）
- 账户 / 项目 的重命名、删除 UI（存储层已支持，UI 未暴露）

## [0.1.0] - 2026-11-29

### 新增

- Electron 桌面壳（macOS），全栈 TypeScript，`tsc` 编译（无 bundler）
- DeepSeek 流式对话（生成 / 中止 / 错误处理），支持 `deepseek-v4-flash` / `deepseek-v4-pro`
- 模型提供商抽象层（`ModelProvider` 接口 + 注册表），预留多模型接入
- 账户 → 项目 → 会话 三级数据模型，本地持久化到 `~/.muniu`
- 会话可视化管理：新建 / 续聊 / 重命名 / 删除 / 自动标题
- 数据目录设计：`memory/`、`skills/`、`workspace/`、`logs/`、`cache/` 分区
- 暖色浅色 UI 主题 + 可爱小马 logo（`assets/logo.svg`）
- mac 打包（electron-builder）：`.dmg` / `.zip` / `.app`

### 已知限制

- 未签名（无 Apple Developer 证书），自动更新需签名 + 公证后启用
- 会话消息未做上下文裁剪（超长会话可能超 token）
