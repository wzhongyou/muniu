export interface SandboxOptions {
  cmd: string;
  cwd: string;
  timeoutMs?: number;
  env?: Record<string, string>;
}

export interface SandboxResult {
  stdout: string;
  stderr: string;
  exitCode: number | null; // null = 被信号/超时终止
  timedOut: boolean;
}
