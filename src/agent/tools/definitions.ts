import type { ToolDefinition } from '../provider';

export const EXEC_TOOL: ToolDefinition = {
  type: 'function',
  function: {
    name: 'exec',
    description: '在沙箱中执行一条 shell 命令，工作目录限定在任务工作区。返回 stdout/stderr 与退出码。',
    parameters: {
      type: 'object',
      properties: {
        cmd: { type: 'string', description: '要执行的 shell 命令' },
      },
      required: ['cmd'],
    },
  },
};

export function listToolDefinitions(): ToolDefinition[] {
  return [EXEC_TOOL];
}
