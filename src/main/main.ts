import { app, BrowserWindow, ipcMain, shell, type IpcMainInvokeEvent } from 'electron';
import * as path from 'path';
import * as agent from '../agent';
import type { ConfigPatch } from '../agent/types';

let mainWindow: BrowserWindow | null = null;
const activeStreams = new Map<string, AbortController>();

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1120,
    height: 780,
    minWidth: 840,
    minHeight: 600,
    title: '木牛流马 Muniu',
    backgroundColor: '#f8f3ea',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  agent.ensureWorkspace();
  registerIpc();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

function registerIpc(): void {
  ipcMain.handle('workspace:ensure', () => agent.ensureWorkspace());

  ipcMain.handle('accounts:list', () => agent.listAccounts());
  ipcMain.handle('accounts:create', (_e, name: string) => agent.createAccount(name));
  ipcMain.handle('accounts:rename', (_e, id: string, name: string) => agent.renameAccount(id, name));
  ipcMain.handle('accounts:delete', (_e, id: string) => agent.deleteAccount(id));

  ipcMain.handle('projects:list', (_e, accountId: string) => agent.listProjects(accountId));
  ipcMain.handle('projects:create', (_e, accountId: string, name: string) =>
    agent.createProject(accountId, name),
  );
  ipcMain.handle('projects:rename', (_e, accountId: string, id: string, name: string) =>
    agent.renameProject(accountId, id, name),
  );
  ipcMain.handle('projects:delete', (_e, accountId: string, id: string) =>
    agent.deleteProject(accountId, id),
  );

  ipcMain.handle('sessions:list', (_e, projectId: string) => agent.listSessions(projectId));
  ipcMain.handle('sessions:get', (_e, id: string) => agent.getSession(id));
  ipcMain.handle('sessions:create', (_e, projectId: string) => agent.createSession(projectId));
  ipcMain.handle('sessions:rename', (_e, id: string, title: string) =>
    agent.renameSession(id, title),
  );
  ipcMain.handle('sessions:delete', (_e, id: string) => agent.deleteSession(id));

  ipcMain.handle('config:get', () => agent.getConfig());
  ipcMain.handle('config:set', (_e, patch: ConfigPatch) => agent.setConfig(patch));
  ipcMain.handle('provider:list', () => agent.listProviders());

  ipcMain.handle('shell:openExternal', (_e, url: string) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return true;
  });

  ipcMain.handle('chat:abort', (_e, sessionId: string) => {
    const controller = activeStreams.get(sessionId);
    if (controller) controller.abort();
    return true;
  });

  ipcMain.handle(
    'chat:send',
    async (event: IpcMainInvokeEvent, sessionId: string, userContent: string) => {
      if (activeStreams.has(sessionId)) {
        return { ok: false, error: '该会话已有请求正在进行中' };
      }

      const controller = new AbortController();
      activeStreams.set(sessionId, controller);

      try {
        const result = await agent.runChat(
          sessionId,
          userContent,
          (delta) => {
            event.sender.send('chat:chunk', { sessionId, delta });
          },
          controller.signal,
        );

        if (result.ok) {
          event.sender.send('chat:done', {
            sessionId,
            content: result.content ?? '',
            title: result.title ?? '',
          });
        } else if (result.aborted) {
          event.sender.send('chat:aborted', { sessionId, content: result.content ?? '' });
        } else {
          event.sender.send('chat:error', { sessionId, message: result.error ?? '请求出错' });
        }

        return result;
      } finally {
        activeStreams.delete(sessionId);
      }
    },
  );
}
