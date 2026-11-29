import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as storage from '../src/agent/storage';
import { runChat } from '../src/agent/session';
import { sseResponse, sseData } from './helpers';

describe('runChat', () => {
  let accountId = '';
  let projectId = '';
  let sessionId = '';

  beforeEach(() => {
    storage.setConfig({
      activeProvider: 'deepseek',
      apiKey: 'sk-test',
      baseUrl: 'https://api.deepseek.com',
      model: 'deepseek-v4-flash',
    });
    accountId = storage.createAccount('测试').id;
    projectId = storage.createProject(accountId, '项目').id;
    sessionId = storage.createSession(projectId).id;
  });

  afterEach(() => {
    storage.deleteSession(sessionId);
    storage.deleteProject(accountId, projectId);
    storage.deleteAccount(accountId);
  });

  it('流式生成并持久化 user + assistant', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        sseResponse([
          'data: {"choices":[{"delta":{"content":"你"}}]}\n\n',
          'data: {"choices":[{"delta":{"content":"好"}}]}\n\n',
          'data: [DONE]\n\n',
        ]),
      ),
    );

    const chunks: string[] = [];
    const result = await runChat(sessionId, '问好', (d) => chunks.push(d), new AbortController().signal);

    expect(result.ok).toBe(true);
    expect(chunks.join('')).toBe('你好');

    const s = storage.getSession(sessionId);
    expect(s?.messages.length).toBe(2);
    expect(s?.messages[0].role).toBe('user');
    expect(s?.messages[0].content).toBe('问好');
    expect(s?.messages[1].role).toBe('assistant');
    expect(s?.messages[1].content).toBe('你好');

    vi.unstubAllGlobals();
  });

  it('会话不存在时返回错误', async () => {
    const result = await runChat('nonexistent-id', 'hi', () => {}, new AbortController().signal);
    expect(result.ok).toBe(false);
    expect(result.error).toContain('会话不存在');
  });

  it('注入「木牛」系统人设', async () => {
    const fetchMock = vi.fn().mockResolvedValue(sseResponse(['data: [DONE]\n\n']));
    vi.stubGlobal('fetch', fetchMock);

    await runChat(sessionId, '你好', () => {}, new AbortController().signal);

    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.messages[0].role).toBe('system');
    expect(body.messages[0].content).toContain('木牛');

    vi.unstubAllGlobals();
  });

  it('工具调用：执行 exec 后得到最终回答', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'agent-'));
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(
        sseResponse([
          'data: {"choices":[{"delta":{"content":"我来执行"}}]}\n\n',
          sseData({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'call_1', function: { name: 'exec', arguments: '{"cmd":"echo hello"}' } }] } }] }),
          'data: [DONE]\n\n',
        ]),
      )
      .mockResolvedValueOnce(
        sseResponse([
          'data: {"choices":[{"delta":{"content":"执行完成"}}]}\n\n',
          'data: [DONE]\n\n',
        ]),
      );
    vi.stubGlobal('fetch', fetchMock);

    const chunks: string[] = [];
    const toolNames: string[] = [];
    const result = await runChat(sessionId, '执行', (d) => chunks.push(d), new AbortController().signal, {
      cwd,
      onToolCall: (call) => toolNames.push(call.function.name),
    });

    expect(result.ok).toBe(true);
    expect(result.content).toBe('执行完成');
    expect(toolNames).toEqual(['exec']);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    rmSync(cwd, { recursive: true, force: true });
    vi.unstubAllGlobals();
  });
});
