import { describe, it, expect, vi } from 'vitest';
import { DeepSeekProvider } from '../src/agent/provider/deepseek';
import type { ProviderChunk } from '../src/agent/provider';
import { sseResponse, sseData } from './helpers';

async function collectText(gen: AsyncGenerator<ProviderChunk>): Promise<string> {
  let out = '';
  for await (const chunk of gen) {
    if (chunk.type === 'text') out += chunk.delta;
  }
  return out;
}

describe('DeepSeekProvider', () => {
  it('解析 SSE 流式文本', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        sseResponse([
          'data: {"choices":[{"delta":{"content":"你"}}]}\n\n',
          'data: {"choices":[{"delta":{"content":"好"}}]}\n\n',
          'data: [DONE]\n\n',
        ]),
      ),
    );

    const p = new DeepSeekProvider({ apiKey: 'sk-test', baseUrl: 'https://api.deepseek.com' });
    const out = await collectText(
      p.streamChat({ messages: [{ role: 'user', content: 'hi' }], model: 'm' }, new AbortController().signal),
    );
    expect(out).toBe('你好');
    vi.unstubAllGlobals();
  });

  it('解析工具调用（tool_calls 分片累积）', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        sseResponse([
          sseData({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'call_1', function: { name: 'exec', arguments: '{"cmd":"' } }] } }] }),
          sseData({ choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: 'ls"}' } }] } }] }),
          'data: [DONE]\n\n',
        ]),
      ),
    );

    const p = new DeepSeekProvider({ apiKey: 'sk-test', baseUrl: 'https://api.deepseek.com' });
    const chunks: ProviderChunk[] = [];
    for await (const c of p.streamChat({ messages: [], model: 'm', tools: [] }, new AbortController().signal)) {
      chunks.push(c);
    }

    const tc = chunks.find((c) => c.type === 'tool-calls');
    expect(tc?.type).toBe('tool-calls');
    if (tc?.type === 'tool-calls') {
      expect(tc.calls[0].function.name).toBe('exec');
      expect(tc.calls[0].function.arguments).toBe('{"cmd":"ls"}');
    }
    vi.unstubAllGlobals();
  });

  it('缺少 apiKey 时抛错', async () => {
    const p = new DeepSeekProvider({ apiKey: '', baseUrl: '' });
    await expect(
      collectText(p.streamChat({ messages: [], model: 'm' }, new AbortController().signal)),
    ).rejects.toThrow('缺少 DeepSeek API Key');
  });
});
