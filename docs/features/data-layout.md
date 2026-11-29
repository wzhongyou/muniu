# 功能：本地数据目录 `~/.muniu`

> 当前版本：v0.5.0（2026-11-30）

## 设计原则：安装目录 vs 数据目录

- **安装目录** = 程序本身（代码、二进制、内置 provider、内置 UI、内置 skill）。不可变，升级整体替换。
- **`~/.muniu`** = 用户数据（可变，跨版本保留，可整体备份）。

| 内容 | 安装目录 | `~/.muniu` |
| --- | --- | --- |
| 程序代码 / 二进制 | ✅ | |
| 内置 provider / 内置 UI / 内置 skill | ✅ | |
| 配置（key / 模型 / 活跃账户项目） | | ✅ |
| 账户 / 项目 / 会话 | | ✅ |
| 记忆 | | ✅ `memory/` |
| 任务产物 | | ✅ `workspace/` |
| 安装的 skill | | ✅ `skills/` |
| 日志 / 缓存 | | ✅ `logs/`、`cache/` |

一句话：**「程序」进安装目录，「你产生的一切数据」进 `~/.muniu`。**

## 目录结构

```
~/.muniu/
├── config.json                          # 全局配置
│
├── accounts/                            # 对话数据：账户 → 项目 → 会话
│   └── <accountId>/
│       ├── account.json                 # { id, name, createdAt, updatedAt }
│       └── projects/
│           └── <projectId>/
│               ├── project.json         # { id, accountId, name, createdAt, updatedAt }
│               └── sessions/
│                   └── <sessionId>.json # { id, projectId, title, messages[], … }
│
├── memory/                              # 分层记忆
│   ├── user.md                          # 用户级：你是谁、长期偏好
│   ├── projects/<projectId>.md          # 项目级：项目上下文（类 CLAUDE.md / AGENTS.md）
│   └── facts/<id>.md                    # 结构化事实（一条一文件，便于检索）
│
├── skills/                              # 用户安装的技能（内置技能在安装目录）
│   └── <skillName>/
│       ├── SKILL.md                     # 指令
│       └── …                            # 附带脚本/资源
│
├── tools/                               # 工具注册与授权（预留）
│   └── permissions.json                 # allow / ask / deny 规则
│
├── mcp/                                 # MCP server 配置（预留）
│   └── servers.json
│
├── workspace/                           # 任务产物（可视化核心，见下）
│   └── <taskId>/ …
│
├── hooks/                               # 生命周期钩子（预留）
├── logs/                                # 运行日志
└── cache/                               # 缓存（可随时清空）
```

## 账户 / 项目 / 会话

- 三级结构，目录名一律用 **uuid**，可读的 `name` 放 `account.json` / `project.json`（改名不动路径）。
- 会话文件记录 `projectId`；按 id 查找会话走树扫描（个人规模足够），按项目列会话直接读目录，快。
- 删除级联：删账户 → 递归删其项目与会话；删项目 → 递归删其会话。
- 首次启动 `ensureWorkspace()` 自动建「默认账户」+「默认项目」，写入 `activeAccountId` / `activeProjectId`。

## 任务产物 workspace/（可视化优先）

设计目标：**目录本身即界面**——列表视图读各 `task.json`，详情视图渲染 `files/` 树 + `run.log` 时间线 + `plan.md` 计划 + `checkpoints` 回滚。结构必须稳定、可预测。

```
workspace/
└── <taskId>/                    # 一个任务 = 一个目录（uuid）
    ├── task.json                # 元数据（列表视图用）
    ├── plan.md                  # 任务计划（plan 模式先产出，确认后执行）
    ├── files/                   # 工作区沙箱：agent 读写的文件（产物树直接可视化）
    ├── checkpoints/             # 快照：删除/覆盖前自动备份，支持回滚
    └── run.log                  # 执行轨迹：JSON Lines，可回放时间线
```

- `task.json`：`{ id, title, mode, status, projectId?, sessionId?, createdAt, updatedAt }`
  - `mode`：`agent`（直接做）/ `plan`（先计划后做）/ `ask`（只答不做）
  - `status`：`pending | running | done | failed | cancelled`
- `run.log` 每行一个步骤事件：`{ ts, type, tool, input, output, status }`（JSON Lines，逐行追加）。
- `files/` 是 agent 干活的沙箱根，产物可控、可清理；交付物可在 `task.json` 里标 `deliverables`。

## 记忆 memory/（分层）

- `user.md`：全局、跨账户，关于「你是谁」。
- `projects/<projectId>.md`：项目级上下文（长期积累的项目知识）。
- `facts/<id>.md`：结构化事实，一条一文件。
- 注入顺序：会话上下文 → 项目记忆 → 用户记忆 → 相关事实。

## 技能 skills/

- **内置技能** → 安装目录（随程序发布，不可改）。
- **用户安装的技能** → `~/.muniu/skills/`（可增删改，跨版本保留）。
- 一个技能一个目录，含 `SKILL.md` 指令与附带脚本。

## 工具 / 权限 / MCP / 钩子 / 插件（预留）

| 分区 | 用途 |
| --- | --- |
| `tools/permissions.json` | 工具白名单 + `allow/ask/deny` 规则 |
| `mcp/servers.json` | 外部 MCP server 接入（扩展工具面） |
| `hooks/` | 生命周期钩子（工具调用前后等） |
| `logs/` / `cache/` | 运行日志 / 可清缓存 |

## 存储选型（file-first + SQLite 索引层）

调研后确定：**混合架构，非二选一**。

- **源真值 = 文件**：会话消息用 JSONL（一条消息一行，append-only），人可读、可版本化、崩溃可重建；记忆用 markdown 源文件。
- **查询/索引 = SQLite**（better-sqlite3 + WAL）：`messages`（per-message 行）、`memories`（FTS5 + trigram 中文检索）、`runs` / `costs`（指标聚合）；**必须能从源文件重建**，不违反「数据归我 + 透明」。
- 当前 v0.1.0 仍是整文件 JSON（过渡态），下一步迁到 JSONL；做记忆 / 检索 / 成本时再加 SQLite 索引层。

## 版本记录

| 版本 | 日期 | 变更 |
| --- | --- | --- |
| v0.1.0 | 2026-11-29 | 初始版本：`~/.muniu` 目录、JSON 文件存储、密钥脱敏、环境变量回退。 |
| v0.1.1 | 2026-11-29 | 默认模型改为 `deepseek-v4-flash`，跟随 DeepSeek V4 命名。 |
| v0.2.0 | 2026-11-29 | 配置增加 `activeProvider` 字段，为多模型提供商预留。 |
| v0.3.0 | 2026-11-29 | 重构为「账户 → 项目 → 会话」三级结构；划分安装目录与数据目录；新增 memory/skills/workspace/logs/cache 分区。 |
| v0.4.0 | 2026-11-29 | workspace 细化为可可视化结构（task.json/plan.md/files/checkpoints/run.log）；记忆分层；新增 tools/mcp/hooks 预留分区。 |
| v0.5.0 | 2026-11-30 | 确定存储选型：file-first（JSONL 源真值）+ SQLite 索引层（FTS5 检索 / 指标），可重建。 |
