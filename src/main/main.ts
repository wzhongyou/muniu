import { app, BrowserWindow, ipcMain, shell } from 'electron';
import * as path from 'path';
import type { AddressInfo } from 'node:net';
import * as agent from '../agent';
import { createAgentServer, RunRegistry } from '../http';

let mainWindow: BrowserWindow | null = null;
const registry = new RunRegistry();

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1120,
    height: 780,
    minWidth: 840,
    minHeight: 600,
    title: '木牛 Muniu',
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

// 启动本地 HTTP server（prompt_async + SSE），端口通过环境变量传给 preload。
function startServer(): Promise<void> {
  return new Promise((resolve) => {
    const server = createAgentServer(registry);
    server.listen(0, '127.0.0.1', () => {
      process.env.MUNIU_PORT = String((server.address() as AddressInfo).port);
      resolve();
    });
  });
}

app.whenReady().then(async () => {
  agent.ensureWorkspace();
  await startServer();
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
  // 仅保留 Electron 专属能力：系统浏览器打开外链。
  ipcMain.handle('shell:openExternal', (_e, url: string) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return true;
  });
}
