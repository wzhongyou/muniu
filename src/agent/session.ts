import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as storage from './storage';
import { getProvider } from './provider';
import { listToolDefinitions, dispatchTool } from './tools';
import { SYSTEM_PROMPT } from './persona';
import type { ChatResult } from './types';
import type { ChatMessage, ToolCall } from './provider';
import type { ToolResult } from './tools';

export interface RunChatOptions {
  /** 工具执行的工作目录，默认 <数据目录>/workspace/<sessionId>/files */
  cwd?: string;
  /** 高危命令时，宿主回调请求授权，返回是否允许（缺省则拒绝） */
  requestApproval?: (cmd: string) => Promise<boolean>;
  /** 工具调用回调（可观测：宿主可转发为 AG-UI TOOL_CALL_* 事件 / 写 run.log） */
  onToolCall?: (call: ToolCall, result: ToolResult) => void;
  maxIterations?: number;
}

function defaultWorkspace(sessionId: string): string {
  const base = process.env.MUNIU_HOME || path.join(os.homedir(), '.muniu');
  const dir = path.join(base, 'workspace', sessionId, 'files');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

// 会话编排：提问 → 流式 → 工具调用循环 → 最终回答。不依赖 Electron。
export async function runChat(
  sessionId: string,
  userContent: string,
  onChunk: (delta: string) => void,
  signal: AbortSignal,
  options: RunChatOptions = {},
): Promise<ChatResult> {
  const session = storage.getSession(sessionId);
  if (!session) {
    return { ok: false, error: '会话不存在' };
  }

  storage.appendMessage(sessionId, 'user', userContent);

  const config = storage.getConfigFull();
  const provider = getProvider(config.activeProvider, {
    apiKey: config.apiKey,
    baseUrl: config.baseUrl,
  });

  const tools = listToolDefinitions();
  const cwd = options.cwd ?? defaultWorkspace(sessionId);
  const maxIterations = options.maxIterations ?? 8;

  const messages: ChatMessage[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...(storage.getSession(sessionId)?.messages ?? []).map((m) => ({
      role: m.role,
      content: m.content,
    })),
  ];

  try {
    for (let i = 0; i < maxIterations; i++) {
      let turnText = '';
      let toolCalls: ToolCall[] = [];

      for await (const chunk of provider.streamChat(
        { messages, model: config.model, tools },
        signal,
      )) {
        if (chunk.type === 'text') {
          turnText += chunk.delta;
          onChunk(chunk.delta);
        } else if (chunk.type === 'tool-calls') {
          toolCalls = chunk.calls;
        }
      }

      if (toolCalls.length === 0) {
        storage.appendMessage(sessionId, 'assistant', turnText);
        const s = storage.getSession(sessionId);
        return { ok: true, content: turnText, title: s?.title ?? '' };
      }

      messages.push({ role: 'assistant', content: turnText || null, tool_calls: toolCalls });

      for (const call of toolCalls) {
        let args: unknown = {};
        try {
          args = JSON.parse(call.function.arguments || '{}');
        } catch {
          args = {};
        }
        const result = await dispatchTool(call.function.name, args, {
          cwd,
          requestApproval: options.requestApproval,
        });
        messages.push({ role: 'tool', tool_call_id: call.id, content: result.output });
        options.onToolCall?.(call, result);
      }
    }

    const msg = `达到最大工具调用轮数（${maxIterations}）`;
    storage.appendMessage(sessionId, 'assistant', msg);
    return { ok: false, error: msg };
  } catch (err) {
    if (signal.aborted) {
      return { ok: false, aborted: true, content: '' };
    }
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, error: message, content: '' };
  }
}
