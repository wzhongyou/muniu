import { spawn } from 'child_process';
import type { SandboxOptions, SandboxResult } from './types';

// 轻量沙箱核心：子进程 + 超时 + cwd 限定 + 受控 env。
// 此实现跨平台（Node child_process mac/win 通用）。
// 文件级硬化（写 workspace 外拦截）是平台特定的，预留 platform/ 目录：
//   platform/darwin.ts → macOS sandbox-exec；platform/win32.ts → Windows Job Object。

// 只透传安全 env，不泄漏 API key 等敏感变量。
const SAFE_ENV_KEYS = ['PATH', 'HOME', 'USER', 'LANG', 'LC_ALL', 'TMPDIR', 'SHELL', 'TERM'];

function buildEnv(extra?: Record<string, string>): Record<string, string> {
  const env: Record<string, string> = {};
  for (const k of SAFE_ENV_KEYS) {
    if (process.env[k] !== undefined) env[k] = process.env[k] as string;
  }
  return { ...env, ...extra };
}

// 轻量沙箱：子进程 + 超时 + cwd 限定 + 受控 env。不上容器/VM。
export function execSandbox(opts: SandboxOptions): Promise<SandboxResult> {
  const timeoutMs = opts.timeoutMs ?? 30_000;
  return new Promise((resolve) => {
    const child = spawn(opts.cmd, {
      shell: true,
      cwd: opts.cwd,
      env: buildEnv(opts.env),
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeoutMs);

    child.stdout.on('data', (d: Buffer) => (stdout += d.toString()));
    child.stderr.on('data', (d: Buffer) => (stderr += d.toString()));

    child.on('close', (exitCode) => {
      clearTimeout(timer);
      resolve({ stdout, stderr, exitCode, timedOut });
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ stdout, stderr: err.message, exitCode: null, timedOut });
    });
  });
}
