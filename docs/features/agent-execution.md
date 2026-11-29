# 功能：执行能力与安全（skills / code / sandbox / 授权）

> 当前版本：v0.2.0（2026-11-30）

## 概述

让 agent 真正「干活」的能力：技能（skill）、代码执行、轻量沙箱、授权。这是「工具调用 + 权限」路线图项的具体化。

## 目录隔离

每个能力独立目录、自含类型与实现，通过 `src/agent/index.ts` 统一导出，能力之间靠接口解耦：

```
src/agent/
├── skills/        # 技能模型 + 自动安装
├── tools/         # 工具定义（exec 等）
├── sandbox/       # 轻量沙箱
└── permission/    # 授权判定（高危黑名单）
```

## Skill 模型 + 自动安装

skill 分两个来源层级：

| 来源 | 位置 | 特点 |
| --- | --- | --- |
| 系统自带（builtin） | 安装目录 `Resources/skills/` | 随代码仓 + 安装走，刚需技能 |
| 用户安装（user） | `~/.muniu/skills/<name>/` | 用户自己装，跨版本保留 |

```
<skill 目录>/
├── SKILL.md        # 指令：技能干啥、何时触发、怎么做
└── scripts/        # 代码（可选）
```

- 一个 skill = **指令 + 可选脚本**。agent 读 `SKILL.md` 决定何时触发，需要执行时跑脚本。
- 加载时两个来源都读，每个 skill 标记 `source: builtin | user`；**同名冲突 user 优先**（用户可覆盖系统行为）。
- **用户 skill 自动安装**：`install_skill(name)` → 从 registry（git/url/index）拉取 → sha256 校验 → 解压到 `~/.muniu/skills/` → 记录元数据（来源/版本/时间）。
- **首次安装弹一次确认**（防恶意），之后自动；支持更新、卸载。
- 系统 skill 随安装目录，不可变、升级整体替换。
- MCP / Plugin 暂不做。

## Code 能力（exec 工具）

- 提供 `exec(cmd, cwd, timeout)` → `{ stdout, stderr, exitCode }`。
- skills 的脚本通过它执行；也是 agent「真正干活」的起点。

## 轻量沙箱

| 层 | 做法 | 优先级 | 平台 |
| --- | --- | --- | --- |
| 超时 | 到点 kill，防死循环 | 必做 | 跨平台 |
| 目录限定 | cwd 锁在 workspace | 必做 | 跨平台 |
| 受控 env | 不注入 API key 等敏感变量 | 必做 | 跨平台 |
| 文件写限制 | 平台硬化 | v2 可选 | mac: sandbox-exec / win: Job Object |

不上容器/VM，保持轻量。核心（子进程 + 超时 + cwd + env）**跨平台**；文件级硬化是平台特定的，目录结构预留：

```
sandbox/
├── types.ts      # 跨平台接口
├── exec.ts       # 跨平台核心
├── platform/     # 平台硬化（预留）
│   ├── darwin.ts # macOS
│   └── win32.ts  # Windows
└── index.ts
```

## 授权模型（高危 ask，其余 allow）

- **高危 → 弹确认**：`rm -rf`、`rm -r`、`sudo`、`chmod/chown`、`git push`、`curl/wget` 到非白名单、`shutdown/reboot/dd`、写 workspace 之外。
- **低危 → 默认允许**：`ls/cat/grep/find/head/tail`、workspace 内的 `mkdir/cp/mv`、运行 workspace 内脚本。
- 实现 = 命令分类器（高危黑名单 + 默认允许）+ 沙箱边界兜底。

> 取舍提醒：默认允许方便，但黑名单须维护好；沙箱（cwd + env）是漏判时的第二道保险。

## 可观测

- exec / tool-call 走 AG-UI `TOOL_CALL_*` 事件，全程留痕。
- 授权决策记录日志，可诊断。

## 版本记录

| 版本 | 日期 | 变更 |
| --- | --- | --- |
| v0.1.0 | 2026-11-30 | 初始版本：确立 skill 模型与自动安装、exec 工具、轻量沙箱、高危授权/默认允许。 |
| v0.2.0 | 2026-11-30 | skill 区分「系统自带（安装目录）/ 用户安装（~/.muniu）」，同名用户优先。 |
