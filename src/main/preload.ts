import { contextBridge, ipcRenderer } from 'electron';
import type {
  AbortedPayload,
  Account,
  ChatResult,
  ChunkPayload,
  Config,
  ConfigPatch,
  DonePayload,
  ErrorPayload,
  Project,
  ProviderInfo,
  Session,
  SessionSummary,
} from '../agent/types';

const api = {
  ensureWorkspace: (): Promise<{ accountId: string; projectId: string }> =>
    ipcRenderer.invoke('workspace:ensure'),

  listAccounts: (): Promise<Account[]> => ipcRenderer.invoke('accounts:list'),
  createAccount: (name: string): Promise<Account> => ipcRenderer.invoke('accounts:create', name),
  renameAccount: (id: string, name: string): Promise<Account | null> =>
    ipcRenderer.invoke('accounts:rename', id, name),
  deleteAccount: (id: string): Promise<boolean> => ipcRenderer.invoke('accounts:delete', id),

  listProjects: (accountId: string): Promise<Project[]> =>
    ipcRenderer.invoke('projects:list', accountId),
  createProject: (accountId: string, name: string): Promise<Project> =>
    ipcRenderer.invoke('projects:create', accountId, name),
  renameProject: (accountId: string, id: string, name: string): Promise<Project | null> =>
    ipcRenderer.invoke('projects:rename', accountId, id, name),
  deleteProject: (accountId: string, id: string): Promise<boolean> =>
    ipcRenderer.invoke('projects:delete', accountId, id),

  listSessions: (projectId: string): Promise<SessionSummary[]> =>
    ipcRenderer.invoke('sessions:list', projectId),
  getSession: (id: string): Promise<Session | null> => ipcRenderer.invoke('sessions:get', id),
  createSession: (projectId: string): Promise<Session> =>
    ipcRenderer.invoke('sessions:create', projectId),
  renameSession: (id: string, title: string): Promise<Session | null> =>
    ipcRenderer.invoke('sessions:rename', id, title),
  deleteSession: (id: string): Promise<boolean> => ipcRenderer.invoke('sessions:delete', id),

  getConfig: (): Promise<Config> => ipcRenderer.invoke('config:get'),
  setConfig: (patch: ConfigPatch): Promise<Config> => ipcRenderer.invoke('config:set', patch),
  listProviders: (): Promise<ProviderInfo[]> => ipcRenderer.invoke('provider:list'),

  send: (sessionId: string, content: string): Promise<ChatResult> =>
    ipcRenderer.invoke('chat:send', sessionId, content),
  abort: (sessionId: string): Promise<boolean> => ipcRenderer.invoke('chat:abort', sessionId),
  openExternal: (url: string): Promise<boolean> => ipcRenderer.invoke('shell:openExternal', url),

  onChunk: (cb: (d: ChunkPayload) => void): void => {
    ipcRenderer.on('chat:chunk', (_e, data: ChunkPayload) => cb(data));
  },
  onDone: (cb: (d: DonePayload) => void): void => {
    ipcRenderer.on('chat:done', (_e, data: DonePayload) => cb(data));
  },
  onError: (cb: (d: ErrorPayload) => void): void => {
    ipcRenderer.on('chat:error', (_e, data: ErrorPayload) => cb(data));
  },
  onAborted: (cb: (d: AbortedPayload) => void): void => {
    ipcRenderer.on('chat:aborted', (_e, data: AbortedPayload) => cb(data));
  },
};

contextBridge.exposeInMainWorld('muniu', api);

export type MuniuApi = typeof api;
