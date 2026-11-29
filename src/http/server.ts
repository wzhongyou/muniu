import * as http from 'node:http';
import * as agent from '../agent';
import { RunRegistry } from './registry';

export interface AgentServerOptions {
  cwd?: string;
  requestApproval?: (cmd: string) => Promise<boolean>;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function sendJson(res: http.ServerResponse, status: number, data: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json', ...CORS_HEADERS });
  res.end(JSON.stringify(data));
}

function readBody(req: http.IncomingMessage): Promise<unknown> {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk: Buffer) => (data += chunk.toString()));
    req.on('end', () => {
      try {
        resolve(JSON.parse(data || '{}'));
      } catch {
        resolve({});
      }
    });
  });
}

type Body = Record<string, unknown>;

export function createAgentServer(
  registry: RunRegistry,
  options: AgentServerOptions = {},
): http.Server {
  const controllers = new Map<string, AbortController>();

  return http.createServer((req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, CORS_HEADERS);
      res.end();
      return;
    }

    const url = new URL(req.url ?? '/', 'http://localhost');
    const p = url.pathname;
    const m = req.method;

    // ---------- workspace / providers / config ----------
    if (m === 'GET' && p === '/workspace') return sendJson(res, 200, agent.ensureWorkspace());
    if (m === 'GET' && p === '/providers') return sendJson(res, 200, agent.listProviders());
    if (m === 'GET' && p === '/config') return sendJson(res, 200, agent.getConfig());
    if (m === 'PUT' && p === '/config') {
      return readBody(req).then((b) => sendJson(res, 200, agent.setConfig(b as Body)));
    }

    // ---------- accounts ----------
    if (m === 'GET' && p === '/accounts') return sendJson(res, 200, agent.listAccounts());
    if (m === 'POST' && p === '/accounts') {
      return readBody(req).then((b) => sendJson(res, 200, agent.createAccount(String((b as Body).name ?? ''))));
    }
    const account = p.match(/^\/accounts\/([^/]+)$/);
    if (account) {
      const id = decodeURIComponent(account[1]);
      if (m === 'PATCH') return readBody(req).then((b) => sendJson(res, 200, agent.renameAccount(id, String((b as Body).name ?? ''))));
      if (m === 'DELETE') return sendJson(res, 200, agent.deleteAccount(id));
    }

    // ---------- projects ----------
    const projectsList = p.match(/^\/accounts\/([^/]+)\/projects$/);
    if (projectsList) {
      const accountId = decodeURIComponent(projectsList[1]);
      if (m === 'GET') return sendJson(res, 200, agent.listProjects(accountId));
      if (m === 'POST') {
        return readBody(req).then((b) => sendJson(res, 200, agent.createProject(accountId, String((b as Body).name ?? ''))));
      }
    }
    const projectItem = p.match(/^\/accounts\/([^/]+)\/projects\/([^/]+)$/);
    if (projectItem) {
      const accountId = decodeURIComponent(projectItem[1]);
      const projectId = decodeURIComponent(projectItem[2]);
      if (m === 'PATCH') return readBody(req).then((b) => sendJson(res, 200, agent.renameProject(accountId, projectId, String((b as Body).name ?? ''))));
      if (m === 'DELETE') return sendJson(res, 200, agent.deleteProject(accountId, projectId));
    }

    // ---------- sessions ----------
    if (m === 'GET' && p === '/sessions') {
      const projectId = url.searchParams.get('projectId') ?? '';
      return sendJson(res, 200, agent.listSessions(projectId));
    }
    if (m === 'POST' && p === '/sessions') {
      return readBody(req).then((b) => sendJson(res, 200, agent.createSession(String((b as Body).projectId ?? ''))));
    }
    const sessionItem = p.match(/^\/sessions\/([^/]+)$/);
    if (sessionItem) {
      const id = decodeURIComponent(sessionItem[1]);
      if (m === 'GET') return sendJson(res, 200, agent.getSession(id));
      if (m === 'PATCH') return readBody(req).then((b) => sendJson(res, 200, agent.renameSession(id, String((b as Body).title ?? ''))));
      if (m === 'DELETE') return sendJson(res, 200, agent.deleteSession(id));
    }

    // ---------- prompt（异步启动） ----------
    const prompt = p.match(/^\/sessions\/([^/]+)\/prompt$/);
    if (m === 'POST' && prompt) {
      const threadId = decodeURIComponent(prompt[1]);
      return readBody(req).then((b) => {
        const content = String((b as Body).content ?? '');
        if (!content) return sendJson(res, 400, { error: 'content 不能为空' });
        const run = registry.createRun(threadId);
        const controller = new AbortController();
        controllers.set(run.runId, controller);
        registry.emit(run.runId, { type: 'RUN_STARTED', threadId, runId: run.runId });
        void runAgent(threadId, content, run.runId, registry, controller.signal, options).finally(() => {
          controllers.delete(run.runId);
        });
        return sendJson(res, 200, { runId: run.runId });
      });
    }

    // ---------- runs：事件流 / 中止 ----------
    const runItem = p.match(/^\/runs\/([^/]+)\/(events|abort)$/);
    if (runItem) {
      const runId = decodeURIComponent(runItem[1]);
      const action = runItem[2];

      if (m === 'GET' && action === 'events') {
        const run = registry.getRun(runId);
        if (!run) return sendJson(res, 404, { error: 'run 不存在' });
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', ...CORS_HEADERS });
        for (const e of registry.getEvents(runId)) res.write(`data: ${JSON.stringify(e)}\n\n`);
        if (run.status !== 'running') { res.end(); return; }
        const unsub = registry.subscribe(runId, (e) => {
          res.write(`data: ${JSON.stringify(e)}\n\n`);
          if (e.type === 'RUN_FINISHED' || e.type === 'RUN_ERROR') res.end();
        });
        req.on('close', unsub);
        return;
      }

      if (m === 'POST' && action === 'abort') {
        controllers.get(runId)?.abort();
        return sendJson(res, 200, { aborted: true });
      }
    }

    sendJson(res, 404, { error: 'not found' });
  });
}

async function runAgent(
  threadId: string,
  content: string,
  runId: string,
  registry: RunRegistry,
  signal: AbortSignal,
  options: AgentServerOptions,
): Promise<void> {
  const messageId = `${runId}:msg`;
  try {
    const result = await agent.runChat(
      threadId,
      content,
      (delta) => registry.emit(runId, { type: 'TEXT_MESSAGE_CONTENT', messageId, delta }),
      signal,
      {
        cwd: options.cwd,
        requestApproval: options.requestApproval,
        onToolCall: (call, r) => {
          registry.emit(runId, { type: 'TOOL_CALL_START', toolCallId: call.id, toolName: call.function.name });
          registry.emit(runId, { type: 'TOOL_CALL_ARGS', toolCallId: call.id, args: call.function.arguments });
          registry.emit(runId, { type: 'TOOL_CALL_RESULT', toolCallId: call.id, result: r.output });
          registry.emit(runId, { type: 'TOOL_CALL_END', toolCallId: call.id });
        },
      },
    );
    if (result.ok) {
      registry.emit(runId, { type: 'RUN_FINISHED', threadId, runId });
    } else if (result.aborted) {
      registry.emit(runId, { type: 'RUN_ERROR', message: '已中止' });
    } else {
      registry.emit(runId, { type: 'RUN_ERROR', message: result.error ?? '未知错误' });
    }
  } catch (err) {
    registry.emit(runId, { type: 'RUN_ERROR', message: err instanceof Error ? err.message : String(err) });
  }
}
