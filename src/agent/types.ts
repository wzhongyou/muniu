export type Role = 'user' | 'assistant';

export interface Message {
  role: Role;
  content: string;
  createdAt: number;
}

export interface Account {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}

export interface Project {
  id: string;
  accountId: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}

export interface Session {
  id: string;
  projectId: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
}

export interface SessionSummary {
  id: string;
  projectId: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messageCount: number;
}

export interface Config {
  activeProvider: string;
  activeAccountId: string;
  activeProjectId: string;
  baseUrl: string;
  model: string;
  hasApiKey: boolean;
  apiKeyMasked: string;
  storagePath: string;
}

export interface ConfigFull {
  activeProvider: string;
  activeAccountId: string;
  activeProjectId: string;
  apiKey: string;
  baseUrl: string;
  model: string;
}

export interface ConfigPatch {
  activeProvider?: string;
  activeAccountId?: string;
  activeProjectId?: string;
  apiKey?: string;
  baseUrl?: string;
  model?: string;
}

export interface ProviderInfo {
  id: string;
  label: string;
}

export interface ChatResult {
  ok: boolean;
  content?: string;
  title?: string;
  error?: string;
  aborted?: boolean;
}

export interface ChunkPayload {
  sessionId: string;
  delta: string;
}

export interface DonePayload {
  sessionId: string;
  content: string;
  title: string;
}

export interface ErrorPayload {
  sessionId: string;
  message: string;
}

export interface AbortedPayload {
  sessionId: string;
  content: string;
}
