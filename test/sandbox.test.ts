import { describe, it, expect, afterAll } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execSandbox } from '../src/agent/sandbox';

describe('sandbox', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'sandbox-'));

  afterAll(() => {
    rmSync(cwd, { recursive: true, force: true });
  });

  it('执行命令返回 stdout', async () => {
    const res = await execSandbox({ cmd: 'echo hello', cwd });
    expect(res.stdout.trim()).toBe('hello');
    expect(res.exitCode).toBe(0);
    expect(res.timedOut).toBe(false);
  });

  it('超时被杀', async () => {
    const res = await execSandbox({ cmd: 'sleep 2', cwd, timeoutMs: 100 });
    expect(res.timedOut).toBe(true);
  });

  it('只透传白名单 env，不泄漏敏感变量', async () => {
    process.env.MY_SECRET_VAR = 'secret-value';
    const res = await execSandbox({ cmd: 'echo "$MY_SECRET_VAR"', cwd });
    expect(res.stdout.trim()).toBe('');
    delete process.env.MY_SECRET_VAR;
  });
});
