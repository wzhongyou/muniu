import { describe, it, expect, afterEach } from 'vitest';
import * as storage from '../src/agent/storage';

const created: Array<{ accountId?: string; projectId?: string; sessionId?: string }> = [];

afterEach(() => {
  for (const c of created.reverse()) {
    if (c.sessionId) storage.deleteSession(c.sessionId);
    if (c.accountId && c.projectId) storage.deleteProject(c.accountId, c.projectId);
    if (c.accountId) storage.deleteAccount(c.accountId);
  }
  created.length = 0;
});

describe('账户', () => {
  it('创建 / 列表 / 重命名 / 删除', () => {
    const a = storage.createAccount('测试账户');
    created.push({ accountId: a.id });
    expect(a.name).toBe('测试账户');
    expect(storage.listAccounts().some((x) => x.id === a.id)).toBe(true);

    storage.renameAccount(a.id, '改名后');
    expect(storage.listAccounts().find((x) => x.id === a.id)?.name).toBe('改名后');

    storage.deleteAccount(a.id);
    expect(storage.listAccounts().some((x) => x.id === a.id)).toBe(false);
  });
});

describe('项目', () => {
  it('创建 / 列表 / 重命名', () => {
    const a = storage.createAccount('A');
    created.push({ accountId: a.id });
    const p = storage.createProject(a.id, '项目');
    created.push({ accountId: a.id, projectId: p.id });

    expect(p.accountId).toBe(a.id);
    expect(storage.listProjects(a.id).some((x) => x.id === p.id)).toBe(true);

    storage.renameProject(a.id, p.id, '新项目名');
    expect(storage.listProjects(a.id).find((x) => x.id === p.id)?.name).toBe('新项目名');
  });
});

describe('会话', () => {
  it('账户→项目→会话 三级结构 + 自动标题 + 消息', () => {
    const a = storage.createAccount('A');
    created.push({ accountId: a.id });
    const p = storage.createProject(a.id, 'P');
    created.push({ accountId: a.id, projectId: p.id });
    const s = storage.createSession(p.id);
    created.push({ accountId: a.id, projectId: p.id, sessionId: s.id });

    expect(s.projectId).toBe(p.id);

    storage.appendMessage(s.id, 'user', '今天天气怎么样');
    storage.appendMessage(s.id, 'assistant', '晴天');

    const got = storage.getSession(s.id);
    expect(got?.messages.length).toBe(2);
    expect(got?.title).toBe('今天天气怎么样'); // 自动取首条用户消息前 40 字

    expect(storage.listSessions(p.id).length).toBe(1);
    expect(storage.listSessions(p.id)[0].messageCount).toBe(2);
  });

  it('重命名会话', () => {
    const a = storage.createAccount('A');
    created.push({ accountId: a.id });
    const p = storage.createProject(a.id, 'P');
    created.push({ accountId: a.id, projectId: p.id });
    const s = storage.createSession(p.id);
    created.push({ accountId: a.id, projectId: p.id, sessionId: s.id });

    storage.renameSession(s.id, '新标题');
    expect(storage.getSession(s.id)?.title).toBe('新标题');
  });
});

describe('配置', () => {
  it('apiKey 脱敏，不暴露明文', () => {
    const key = 'sk-test-1234567890abcdef';
    storage.setConfig({ apiKey: key, model: 'deepseek-v4-flash' });

    const c = storage.getConfig();
    expect(c.hasApiKey).toBe(true);
    expect(c.apiKeyMasked.startsWith('••••••••')).toBe(true);
    expect(c.apiKeyMasked.endsWith('cdef')).toBe(true); // 尾 4 位
    expect(JSON.stringify(c)).not.toContain(key); // 安全视图不含明文
  });

  it('baseUrl 去尾斜杠', () => {
    storage.setConfig({ baseUrl: 'https://api.deepseek.com/' });
    expect(storage.getConfigFull().baseUrl).toBe('https://api.deepseek.com');
  });
});

describe('ensureWorkspace', () => {
  it('自动建默认账户 / 项目', () => {
    const ws = storage.ensureWorkspace();
    expect(ws.accountId).toBeTruthy();
    expect(ws.projectId).toBeTruthy();
    expect(storage.listAccounts().some((a) => a.id === ws.accountId)).toBe(true);
    expect(storage.listProjects(ws.accountId).some((p) => p.id === ws.projectId)).toBe(true);
  });
});
