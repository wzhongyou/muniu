export interface ToolResult {
  ok: boolean;
  output: string;
  exitCode: number | null;
  timedOut: boolean;
}
