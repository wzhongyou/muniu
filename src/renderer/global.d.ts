// 渲染进程的环境类型声明（本文件无任何运行时输出）。
// 描述 preload.ts 通过 contextBridge 暴露到 window.muniu 的桥接 API。

interface MuniuMessage {
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
}

interface MuniuAccount {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}

interface MuniuProject {
  id: string;
  accountId: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}

interface MuniuSession {
  id: string;
  projectId: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: MuniuMessage[];
}

interface MuniuSessionSummary {
  id: string;
  projectId: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messageCount: number;
}

interface MuniuConfig {
  activeProvider: string;
  activeAccountId: string;
  activeProjectId: string;
  baseUrl: string;
  model: string;
  hasApiKey: boolean;
  apiKeyMasked: string;
  storagePath: string;
}

interface ProviderInfo {
  id: string;
  label: string;
}

interface WorkspaceInfo {
  accountId: string;
  projectId: string;
}

interface ChunkPayload {
  sessionId: string;
  delta: string;
}

interface DonePayload {
  sessionId: string;
  content: string;
  title: string;
}

interface ErrorPayload {
  sessionId: string;
  message: string;
}

interface AbortedPayload {
  sessionId: string;
  content: string;
}

interface MuniuApi {
  ensureWorkspace(): Promise<WorkspaceInfo>;
  listAccounts(): Promise<MuniuAccount[]>;
  createAccount(name: string): Promise<MuniuAccount>;
  renameAccount(id: string, name: string): Promise<MuniuAccount | null>;
  deleteAccount(id: string): Promise<boolean>;
  listProjects(accountId: string): Promise<MuniuProject[]>;
  createProject(accountId: string, name: string): Promise<MuniuProject>;
  renameProject(accountId: string, id: string, name: string): Promise<MuniuProject | null>;
  deleteProject(accountId: string, id: string): Promise<boolean>;
  listSessions(projectId: string): Promise<MuniuSessionSummary[]>;
  getSession(id: string): Promise<MuniuSession | null>;
  createSession(projectId: string): Promise<MuniuSession>;
  renameSession(id: string, title: string): Promise<MuniuSession | null>;
  deleteSession(id: string): Promise<boolean>;
  getConfig(): Promise<MuniuConfig>;
  setConfig(patch: {
    activeProvider?: string;
    activeAccountId?: string;
    activeProjectId?: string;
    apiKey?: string;
    baseUrl?: string;
    model?: string;
  }): Promise<MuniuConfig>;
  listProviders(): Promise<ProviderInfo[]>;
  send(sessionId: string, content: string): Promise<unknown>;
  abort(sessionId: string): Promise<boolean>;
  openExternal(url: string): Promise<boolean>;
  onChunk(cb: (d: ChunkPayload) => void): void;
  onDone(cb: (d: DonePayload) => void): void;
  onError(cb: (d: ErrorPayload) => void): void;
  onAborted(cb: (d: AbortedPayload) => void): void;
}

interface Window {
  muniu: MuniuApi;
}
