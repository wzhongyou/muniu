import type { ModelProvider, ProviderChunk, StreamRequest, ToolCall } from './types';

export class DeepSeekProvider implements ModelProvider {
  readonly id = 'deepseek';
  readonly label = 'DeepSeek';

  constructor(private readonly credentials: { apiKey: string; baseUrl: string }) {}

  async *streamChat(request: StreamRequest, signal: AbortSignal): AsyncGenerator<ProviderChunk> {
    if (!this.credentials.apiKey) {
      throw new Error('缺少 DeepSeek API Key，请在设置中填写');
    }

    const baseUrl = (this.credentials.baseUrl || 'https://api.deepseek.com').replace(/\/+$/, '');
    const url = `${baseUrl}/chat/completions`;

    const body: Record<string, unknown> = {
      model: request.model,
      messages: request.messages,
      stream: true,
      temperature: request.temperature ?? 0.7,
    };
    if (request.tools && request.tools.length > 0) {
      body.tools = request.tools;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.credentials.apiKey}`,
      },
      body: JSON.stringify(body),
      signal,
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new Error(`DeepSeek API 错误（HTTP ${response.status}）：${text.slice(0, 500)}`);
    }

    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    // 按 index 累积工具调用（arguments 分片到达）
    const toolCalls = new Map<number, { id: string; name: string; args: string }>();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;

        try {
          const json = JSON.parse(payload) as {
            choices?: Array<{
              delta?: {
                content?: string;
                tool_calls?: Array<{
                  index?: number;
                  id?: string;
                  function?: { name?: string; arguments?: string };
                }>;
              };
            }>;
          };
          const delta = json.choices?.[0]?.delta;
          if (!delta) continue;

          if (delta.content) yield { type: 'text', delta: delta.content };

          if (delta.tool_calls) {
            for (const tc of delta.tool_calls) {
              const index = tc.index ?? 0;
              const cur = toolCalls.get(index) ?? { id: '', name: '', args: '' };
              if (tc.id) cur.id = tc.id;
              if (tc.function?.name) cur.name = tc.function.name;
              if (tc.function?.arguments) cur.args += tc.function.arguments;
              toolCalls.set(index, cur);
            }
          }
        } catch {
          // 忽略无法解析的行，继续读。
        }
      }
    }

    if (toolCalls.size > 0) {
      const calls: ToolCall[] = [...toolCalls.values()].map((c) => ({
        id: c.id,
        type: 'function',
        function: { name: c.name, arguments: c.args },
      }));
      yield { type: 'tool-calls', calls };
    }
  }
}
