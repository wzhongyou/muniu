import { describe, it, expect, afterEach } from 'vitest';
import * as http from 'node:http';
import { type AddressInfo } from 'node:net';
import { RunRegistry } from '../src/http/registry';
import { createAgentServer } from '../src/http/server';

function post(port: number, path: string, body: unknown): Promise<{ status: number; data: unknown }> {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const req = http.request(
      { host: '127.0.0.1', port, path, method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': data.length } },
      (res) => {
        let out = '';
        res.on('data', (c) => (out += c));
        res.on('end', () => resolve({ status: res.statusCode ?? 0, data: JSON.parse(out || '{}') }));
      },
    );
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

function getSSE(port: number, path: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path, method: 'GET' }, (res) => {
      let out = '';
      res.on('data', (c) => (out += c));
      res.on('end', () => resolve(out));
    });
    req.on('error', reject);
    req.end();
  });
}

describe('agent http server', () => {
  let server: http.Server;
  let port = 0;

  afterEach(() => {
    server?.close();
  });

  it('prompt_async 返回 runId，events 走 SSE', async () => {
    server = createAgentServer(new RunRegistry());
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    port = (server.address() as AddressInfo).port;

    const res = await post(port, '/sessions/abc/prompt', { content: 'hi' });
    expect(res.status).toBe(200);
    const runId = (res.data as { runId: string }).runId;
    expect(runId).toBeTruthy();

    const sse = await getSSE(port, `/runs/${runId}/events`);
    expect(sse).toContain('RUN_STARTED');
    expect(sse).toContain('RUN_ERROR'); // 会话不存在 → 报错事件
  });

  it('空 content 返回 400', async () => {
    server = createAgentServer(new RunRegistry());
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    port = (server.address() as AddressInfo).port;

    const res = await post(port, '/sessions/abc/prompt', { content: '' });
    expect(res.status).toBe(400);
  });

  it('未知路由返回 404', async () => {
    server = createAgentServer(new RunRegistry());
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    port = (server.address() as AddressInfo).port;

    const res = await post(port, '/nope', {});
    expect(res.status).toBe(404);
  });
});
