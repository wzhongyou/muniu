import { describe, it, expect, vi, afterAll } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runExec } from '../src/agent/tools';

describe('tools.exec', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'tools-'));

  afterAll(() => {
    rmSync(cwd, { recursive: true, force: true });
  });

  it('低危命令直接执行', async () => {
    const res = await runExec('echo ok', { cwd });
    expect(res.ok).toBe(true);
    expect(res.output).toBe('ok');
  });

  it('高危命令：拒绝授权则不执行', async () => {
    const requestApproval = vi.fn().mockResolvedValue(false);
    const res = await runExec('rm -rf /tmp/foo', { cwd, requestApproval });
    expect(res.ok).toBe(false);
    expect(res.output).toContain('需要授权');
    expect(requestApproval).toHaveBeenCalled();
  });

  it('高危命令：授权通过则执行', async () => {
    const file = join(cwd, 'f.txt');
    writeFileSync(file, 'x');
    const requestApproval = vi.fn().mockResolvedValue(true);
    const res = await runExec(`chmod 644 ${file}`, { cwd, requestApproval });
    expect(res.ok).toBe(true);
    expect(requestApproval).toHaveBeenCalled();
  });
});
