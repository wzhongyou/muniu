import { runExec } from './exec';
import type { ToolResult } from './types';

export interface DispatchOptions {
  cwd: string;
  requestApproval?: (cmd: string) => Promise<boolean>;
}

// 按工具名分发到具体实现。新增工具在此登记。
export async function dispatchTool(
  name: string,
  args: unknown,
  opts: DispatchOptions,
): Promise<ToolResult> {
  if (name === 'exec') {
    const cmd = (args as { cmd?: string })?.cmd;
    if (!cmd) return { ok: false, output: 'exec 缺少 cmd 参数', exitCode: null, timedOut: false };
    return runExec(cmd, { cwd: opts.cwd, requestApproval: opts.requestApproval });
  }
  return { ok: false, output: `未知工具：${name}`, exitCode: null, timedOut: false };
}
