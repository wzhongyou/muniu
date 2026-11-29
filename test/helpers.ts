// 构造一条 SSE data 行（自动 JSON 序列化）
export function sseData(obj: unknown): string {
  return `data: ${JSON.stringify(obj)}\n\n`;
}

// 伪造一个 SSE 流式 Response，供 DeepSeek provider 测试使用。
export function sseResponse(chunks: string[]): Response {
  const encoder = new TextEncoder();
  const parts = chunks.map((c) => encoder.encode(c));
  let i = 0;

  return {
    ok: true,
    status: 200,
    body: {
      getReader() {
        return {
          read: async () =>
            i < parts.length
              ? { done: false, value: parts[i++] }
              : { done: true, value: undefined },
        };
      },
    },
    text: async () => chunks.join(''),
  } as unknown as Response;
}
