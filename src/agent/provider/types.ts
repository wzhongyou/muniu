export interface ChatMessage {
  role: string;
  content: string;
}

export interface StreamRequest {
  messages: ChatMessage[];
  model: string;
  temperature?: number;
}

export interface ProviderCredentials {
  apiKey: string;
  baseUrl: string;
}

// 所有模型提供商都要实现的统一接口。
// 接入新提供商 = 实现此接口 + 在 index.ts 注册表登记。
export interface ModelProvider {
  readonly id: string;
  readonly label: string;
  streamChat(request: StreamRequest, signal: AbortSignal): AsyncGenerator<string>;
}
