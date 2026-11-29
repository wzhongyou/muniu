import { execSandbox } from '../sandbox';
import { classifyCommand } from '../permission';
import type { ToolResult } from './types';

export interface ExecOptions {
  cwd: string;
  timeoutMs?: number;
  /** 高危命令时，宿主回调请求授权，返回是否允许 */
  requestApproval?: (cmd: string) => Promise<boolean>;
}

// exec 工具：高危授权（ask）、其余默认允许，执行走轻量沙箱。
export async function runExec(cmd: string, opts: ExecOptions): Promise<ToolResult> {
  if (classifyCommand(cmd) === 'high-risk') {
    const allowed = opts.requestApproval ? await opts.requestApproval(cmd) : false;
    if (!allowed) {
      return { ok: false, output: `命令需要授权但被拒绝：${cmd}`, exitCode: null, timedOut: false };
    }
  }

  const res = await execSandbox({ cmd, cwd: opts.cwd, timeoutMs: opts.timeoutMs });
  const output = (res.stdout + (res.stderr ? '\n' + res.stderr : '')).trim();
  return { ok: res.exitCode === 0 && !res.timedOut, output, exitCode: res.exitCode, timedOut: res.timedOut };
}
