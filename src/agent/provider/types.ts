export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_call_id?: string;
  tool_calls?: ToolCall[];
}

export interface StreamRequest {
  messages: ChatMessage[];
  model: string;
  temperature?: number;
  tools?: ToolDefinition[];
}

export interface ProviderCredentials {
  apiKey: string;
  baseUrl: string;
}

export interface ToolFunction {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface ToolDefinition {
  type: 'function';
  function: ToolFunction;
}

export interface ToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

export type ProviderChunk =
  | { type: 'text'; delta: string }
  | { type: 'tool-calls'; calls: ToolCall[] };

export interface ModelProvider {
  readonly id: string;
  readonly label: string;
  streamChat(request: StreamRequest, signal: AbortSignal): AsyncGenerator<ProviderChunk>;
}
