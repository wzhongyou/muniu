import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as crypto from 'crypto';
import type {
  Account,
  Config,
  ConfigFull,
  ConfigPatch,
  Message,
  Project,
  Role,
  Session,
  SessionSummary,
} from './types';

// 用户数据根目录：一切可变数据都放这里，跨版本保留、可整体备份。
// 测试可注入：设 MUNIU_HOME 指向临时目录，避免污染真实 ~/.muniu
const MUNIU_DIR = process.env.MUNIU_HOME || path.join(os.homedir(), '.muniu');
const CONFIG_PATH = path.join(MUNIU_DIR, 'config.json');

// 数据分区。程序代码/二进制属于「安装目录」，不在这里。
const ACCOUNTS_DIR = path.join(MUNIU_DIR, 'accounts');
const MEMORY_DIR = path.join(MUNIU_DIR, 'memory');
const SKILLS_DIR = path.join(MUNIU_DIR, 'skills');
const WORKSPACE_DIR = path.join(MUNIU_DIR, 'workspace');
const LOGS_DIR = path.join(MUNIU_DIR, 'logs');
const CACHE_DIR = path.join(MUNIU_DIR, 'cache');

const DEFAULTS: ConfigFull = {
  activeProvider: 'deepseek',
  activeAccountId: '',
  activeProjectId: '',
  apiKey: '',
  baseUrl: 'https://api.deepseek.com',
  model: 'deepseek-v4-flash',
};

function ensureDirs(): void {
  for (const d of [ACCOUNTS_DIR, MEMORY_DIR, SKILLS_DIR, WORKSPACE_DIR, LOGS_DIR, CACHE_DIR]) {
    fs.mkdirSync(d, { recursive: true });
  }
}

function readJson<T>(file: string): T | null {
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as T;
  } catch {
    return null;
  }
}

function writeJson(file: string, data: unknown): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
}

/* ---------- 路径 ---------- */

function accountDir(id: string): string {
  return path.join(ACCOUNTS_DIR, id);
}
function accountPath(id: string): string {
  return path.join(accountDir(id), 'account.json');
}
function projectsDir(accountId: string): string {
  return path.join(accountDir(accountId), 'projects');
}
function projectDir(accountId: string, projectId: string): string {
  return path.join(projectsDir(accountId), projectId);
}
function projectPath(accountId: string, projectId: string): string {
  return path.join(projectDir(accountId, projectId), 'project.json');
}
function sessionsDir(accountId: string, projectId: string): string {
  return path.join(projectDir(accountId, projectId), 'sessions');
}
function sessionPath(accountId: string, projectId: string, sessionId: string): string {
  return path.join(sessionsDir(accountId, projectId), `${sessionId}.json`);
}

/* ---------- 配置 ---------- */

export function getConfigFull(): ConfigFull {
  ensureDirs();
  let stored: Partial<ConfigFull> = {};
  if (fs.existsSync(CONFIG_PATH)) {
    try {
      stored = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')) as Partial<ConfigFull>;
    } catch {
      stored = {};
    }
  }
  return {
    ...DEFAULTS,
    ...stored,
    apiKey: (stored && stored.apiKey) || process.env.DEEPSEEK_API_KEY || '',
  };
}

// 渲染进程安全视图 —— 绝不暴露真实 key。
export function getConfig(): Config {
  const c = getConfigFull();
  return {
    activeProvider: c.activeProvider,
    activeAccountId: c.activeAccountId,
    activeProjectId: c.activeProjectId,
    baseUrl: c.baseUrl,
    model: c.model,
    hasApiKey: !!c.apiKey,
    apiKeyMasked: c.apiKey ? '••••••••' + c.apiKey.slice(-4) : '',
    storagePath: MUNIU_DIR,
  };
}

export function setConfig(patch: ConfigPatch): Config {
  ensureDirs();
  const next: ConfigFull = { ...getConfigFull() };
  if (typeof patch.activeProvider === 'string' && patch.activeProvider.trim()) {
    next.activeProvider = patch.activeProvider.trim();
  }
  if (typeof patch.activeAccountId === 'string' && patch.activeAccountId.trim()) {
    next.activeAccountId = patch.activeAccountId.trim();
  }
  if (typeof patch.activeProjectId === 'string' && patch.activeProjectId.trim()) {
    next.activeProjectId = patch.activeProjectId.trim();
  }
  if (typeof patch.baseUrl === 'string' && patch.baseUrl.trim()) {
    next.baseUrl = patch.baseUrl.trim().replace(/\/+$/, '');
  }
  if (typeof patch.model === 'string' && patch.model.trim()) {
    next.model = patch.model.trim();
  }
  if (typeof patch.apiKey === 'string' && patch.apiKey.trim()) {
    next.apiKey = patch.apiKey.trim();
  }
  writeJson(CONFIG_PATH, next);
  return getConfig();
}

/* ---------- 账户 ---------- */

export function listAccounts(): Account[] {
  ensureDirs();
  const accounts: Account[] = [];
  for (const id of fs.readdirSync(ACCOUNTS_DIR)) {
    const a = readJson<Account>(accountPath(id));
    if (a) accounts.push(a);
  }
  accounts.sort((x, y) => (x.createdAt || 0) - (y.createdAt || 0));
  return accounts;
}

export function createAccount(name: string): Account {
  ensureDirs();
  const now = Date.now();
  const account: Account = {
    id: crypto.randomUUID(),
    name: String(name || '').trim() || '新账户',
    createdAt: now,
    updatedAt: now,
  };
  writeJson(accountPath(account.id), account);
  return account;
}

export function renameAccount(id: string, name: string): Account | null {
  const a = readJson<Account>(accountPath(id));
  if (!a) return null;
  a.name = String(name || '').trim() || a.name;
  a.updatedAt = Date.now();
  writeJson(accountPath(id), a);
  return a;
}

export function deleteAccount(id: string): boolean {
  const dir = accountDir(id);
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  return true;
}

/* ---------- 项目 ---------- */

export function listProjects(accountId: string): Project[] {
  const dir = projectsDir(accountId);
  if (!fs.existsSync(dir)) return [];
  const projects: Project[] = [];
  for (const id of fs.readdirSync(dir)) {
    const p = readJson<Project>(projectPath(accountId, id));
    if (p) projects.push(p);
  }
  projects.sort((x, y) => (x.createdAt || 0) - (y.createdAt || 0));
  return projects;
}

export function createProject(accountId: string, name: string): Project {
  const now = Date.now();
  const project: Project = {
    id: crypto.randomUUID(),
    accountId,
    name: String(name || '').trim() || '新项目',
    createdAt: now,
    updatedAt: now,
  };
  writeJson(projectPath(accountId, project.id), project);
  return project;
}

export function renameProject(accountId: string, id: string, name: string): Project | null {
  const p = readJson<Project>(projectPath(accountId, id));
  if (!p) return null;
  p.name = String(name || '').trim() || p.name;
  p.updatedAt = Date.now();
  writeJson(projectPath(accountId, id), p);
  return p;
}

export function deleteProject(accountId: string, id: string): boolean {
  const dir = projectDir(accountId, id);
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  return true;
}

/* ---------- 定位辅助 ---------- */

function findProjectAccount(projectId: string): string | null {
  if (!fs.existsSync(ACCOUNTS_DIR)) return null;
  for (const accountId of fs.readdirSync(ACCOUNTS_DIR)) {
    if (fs.existsSync(projectPath(accountId, projectId))) return accountId;
  }
  return null;
}

function findSessionLocation(
  id: string,
): { accountId: string; projectId: string; session: Session } | null {
  if (!fs.existsSync(ACCOUNTS_DIR)) return null;
  for (const accountId of fs.readdirSync(ACCOUNTS_DIR)) {
    const pd = projectsDir(accountId);
    if (!fs.existsSync(pd)) continue;
    for (const projectId of fs.readdirSync(pd)) {
      const file = sessionPath(accountId, projectId, id);
      if (fs.existsSync(file)) {
        const session = readJson<Session>(file);
        if (session) return { accountId, projectId, session };
      }
    }
  }
  return null;
}

/* ---------- 会话 ---------- */

export function listSessions(projectId: string): SessionSummary[] {
  const accountId = findProjectAccount(projectId);
  if (!accountId) return [];
  const dir = sessionsDir(accountId, projectId);
  if (!fs.existsSync(dir)) return [];
  const sessions: SessionSummary[] = [];
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith('.json')) continue;
    const id = f.slice(0, -5);
    const data = readJson<Session>(path.join(dir, f));
    if (!data) continue;
    sessions.push({
      id: data.id || id,
      projectId: data.projectId || projectId,
      title: data.title || '新对话',
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      messageCount: Array.isArray(data.messages) ? data.messages.length : 0,
    });
  }
  sessions.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  return sessions;
}

export function getSession(id: string): Session | null {
  return findSessionLocation(id)?.session ?? null;
}

export function createSession(projectId: string): Session {
  const accountId = findProjectAccount(projectId);
  if (!accountId) throw new Error('项目不存在');
  const now = Date.now();
  const session: Session = {
    id: crypto.randomUUID(),
    projectId,
    title: '',
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
  writeJson(sessionPath(accountId, projectId, session.id), session);
  return session;
}

export function appendMessage(id: string, role: Role, content: string): Session | null {
  const loc = findSessionLocation(id);
  if (!loc) return null;
  const session = loc.session;
  if (!Array.isArray(session.messages)) session.messages = [];
  const message: Message = { role, content, createdAt: Date.now() };
  session.messages.push(message);
  session.updatedAt = Date.now();
  if (!session.title && role === 'user') {
    session.title = String(content).replace(/\s+/g, ' ').trim().slice(0, 40);
  }
  writeJson(sessionPath(loc.accountId, loc.projectId, id), session);
  return session;
}

export function renameSession(id: string, title: string): Session | null {
  const loc = findSessionLocation(id);
  if (!loc) return null;
  loc.session.title = String(title || '').trim() || loc.session.title;
  writeJson(sessionPath(loc.accountId, loc.projectId, id), loc.session);
  return loc.session;
}

export function deleteSession(id: string): boolean {
  const loc = findSessionLocation(id);
  if (!loc) return false;
  fs.unlinkSync(sessionPath(loc.accountId, loc.projectId, id));
  return true;
}

/* ---------- 工作区引导 ---------- */

// 确保有一个可用的账户 + 项目，避免首次启动卡在空状态。
export function ensureWorkspace(): { accountId: string; projectId: string } {
  ensureDirs();
  const cfg = getConfigFull();

  let accountId = cfg.activeAccountId;
  if (!accountId || !readJson(accountPath(accountId))) {
    const accounts = listAccounts();
    accountId = accounts.length ? accounts[0].id : createAccount('默认账户').id;
  }

  let projectId = cfg.activeProjectId;
  if (!projectId || !readJson(projectPath(accountId, projectId))) {
    const projects = listProjects(accountId);
    projectId = projects.length ? projects[0].id : createProject(accountId, '默认项目').id;
  }

  setConfig({ activeAccountId: accountId, activeProjectId: projectId });
  return { accountId, projectId };
}
