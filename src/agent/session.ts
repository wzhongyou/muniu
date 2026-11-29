import * as storage from './storage';
import { getProvider } from './provider';
import type { ChatResult } from './types';

// 会话编排：把「用户提问 → 流式回答 → 持久化」收口在 agent 核心，不依赖 Electron。
// 宿主（Electron 主进程 / 未来的 HTTP server）只负责接入与转发。
export async function runChat(
  sessionId: string,
  userContent: string,
  onChunk: (delta: string) => void,
  signal: AbortSignal,
): Promise<ChatResult> {
  const session = storage.getSession(sessionId);
  if (!session) {
    return { ok: false, error: '会话不存在' };
  }

  storage.appendMessage(sessionId, 'user', userContent);
  const updated = storage.getSession(sessionId);
  const messages = (updated?.messages ?? []).map((m) => ({ role: m.role, content: m.content }));

  const config = storage.getConfigFull();
  const provider = getProvider(config.activeProvider, {
    apiKey: config.apiKey,
    baseUrl: config.baseUrl,
  });

  let full = '';
  try {
    for await (const delta of provider.streamChat({ messages, model: config.model }, signal)) {
      full += delta;
      onChunk(delta);
    }

    storage.appendMessage(sessionId, 'assistant', full);
    const s = storage.getSession(sessionId);
    return { ok: true, content: full, title: s?.title ?? '' };
  } catch (err) {
    if (signal.aborted) {
      if (full) storage.appendMessage(sessionId, 'assistant', full);
      return { ok: false, aborted: true, content: full };
    }

    if (full) storage.appendMessage(sessionId, 'assistant', full);
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, error: message, content: full };
  }
}
