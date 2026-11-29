import type { ModelProvider, StreamRequest } from './types';

export class DeepSeekProvider implements ModelProvider {
  readonly id = 'deepseek';
  readonly label = 'DeepSeek';

  constructor(private readonly credentials: { apiKey: string; baseUrl: string }) {}

  async *streamChat(request: StreamRequest, signal: AbortSignal): AsyncGenerator<string> {
    if (!this.credentials.apiKey) {
      throw new Error('缺少 DeepSeek API Key，请在设置中填写');
    }

    const baseUrl = (this.credentials.baseUrl || 'https://api.deepseek.com').replace(/\/+$/, '');
    const url = `${baseUrl}/chat/completions`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.credentials.apiKey}`,
      },
      body: JSON.stringify({
        model: request.model,
        messages: request.messages,
        stream: true,
        temperature: request.temperature ?? 0.7,
      }),
      signal,
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new Error(`DeepSeek API 错误（HTTP ${response.status}）：${text.slice(0, 500)}`);
    }

    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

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
            choices?: Array<{ delta?: { content?: string } }>;
          };
          const delta = json.choices?.[0]?.delta?.content;
          if (delta) yield delta;
        } catch {
          // 忽略无法解析的行，继续读。
        }
      }
    }
  }
}
