import { contextBridge, ipcRenderer } from 'electron';

const PORT = process.env.MUNIU_PORT || '8787';
const BASE = `http://127.0.0.1:${PORT}`;

async function request(path: string, init?: RequestInit): Promise<unknown> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  return res.json();
}

export interface ToolCallEvent {
  type: 'TOOL_CALL_START' | 'TOOL_CALL_ARGS' | 'TOOL_CALL_RESULT' | 'TOOL_CALL_END';
  toolCallId: string;
  toolName?: string;
  args?: string;
  result?: string;
}

export interface RunHandlers {
  onTextContent?: (delta: string) => void;
  onToolCall?: (event: ToolCallEvent) => void;
  onFinished?: () => void;
  onError?: (message: string) => void;
}

const api = {
  ensureWorkspace: (): Promise<unknown> => request('/workspace'),
  listAccounts: (): Promise<unknown> => request('/accounts'),
  createAccount: (name: string): Promise<unknown> =>
    request('/accounts', { method: 'POST', body: JSON.stringify({ name }) }),
  renameAccount: (id: string, name: string): Promise<unknown> =>
    request(`/accounts/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ name }) }),
  deleteAccount: (id: string): Promise<unknown> =>
    request(`/accounts/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  listProjects: (accountId: string): Promise<unknown> =>
    request(`/accounts/${encodeURIComponent(accountId)}/projects`),
  createProject: (accountId: string, name: string): Promise<unknown> =>
    request(`/accounts/${encodeURIComponent(accountId)}/projects`, { method: 'POST', body: JSON.stringify({ name }) }),
  renameProject: (accountId: string, id: string, name: string): Promise<unknown> =>
    request(`/accounts/${encodeURIComponent(accountId)}/projects/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ name }) }),
  deleteProject: (accountId: string, id: string): Promise<unknown> =>
    request(`/accounts/${encodeURIComponent(accountId)}/projects/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  listSessions: (projectId: string): Promise<unknown> =>
    request(`/sessions?projectId=${encodeURIComponent(projectId)}`),
  getSession: (id: string): Promise<unknown> => request(`/sessions/${encodeURIComponent(id)}`),
  createSession: (projectId: string): Promise<unknown> =>
    request('/sessions', { method: 'POST', body: JSON.stringify({ projectId }) }),
  renameSession: (id: string, title: string): Promise<unknown> =>
    request(`/sessions/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ title }) }),
  deleteSession: (id: string): Promise<unknown> =>
    request(`/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getConfig: (): Promise<unknown> => request('/config'),
  setConfig: (patch: Record<string, unknown>): Promise<unknown> =>
    request('/config', { method: 'PUT', body: JSON.stringify(patch) }),
  listProviders: (): Promise<unknown> => request('/providers'),
  send: (sessionId: string, content: string): Promise<unknown> =>
    request(`/sessions/${encodeURIComponent(sessionId)}/prompt`, { method: 'POST', body: JSON.stringify({ content }) }),
  abort: (runId: string): Promise<unknown> =>
    request(`/runs/${encodeURIComponent(runId)}/abort`, { method: 'POST' }),
  openExternal: (url: string): Promise<boolean> => ipcRenderer.invoke('shell:openExternal', url),

  // 订阅 run 的事件流（SSE），返回取消订阅函数。
  subscribeToRun: (runId: string, handlers: RunHandlers): (() => void) => {
    const es = new EventSource(`${BASE}/runs/${encodeURIComponent(runId)}/events`);
    let closed = false;
    const close = (): void => {
      if (!closed) {
        closed = true;
        es.close();
      }
    };

    es.onmessage = (e) => {
      const event = JSON.parse(e.data);
      switch (event.type) {
        case 'TEXT_MESSAGE_CONTENT':
          handlers.onTextContent?.(event.delta);
          break;
        case 'TOOL_CALL_START':
        case 'TOOL_CALL_ARGS':
        case 'TOOL_CALL_RESULT':
        case 'TOOL_CALL_END':
          handlers.onToolCall?.(event);
          break;
        case 'RUN_FINISHED':
          close();
          handlers.onFinished?.();
          break;
        case 'RUN_ERROR':
          close();
          handlers.onError?.(event.message);
          break;
      }
    };
    es.onerror = () => {
      close();
      handlers.onError?.('连接中断');
    };
    return close;
  },
};

contextBridge.exposeInMainWorld('muniu', api);

export type MuniuApi = typeof api;
