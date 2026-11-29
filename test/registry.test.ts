import { describe, it, expect } from 'vitest';
import { RunRegistry } from '../src/http/registry';

describe('RunRegistry', () => {
  it('创建 run + 事件缓冲 + 状态流转', () => {
    const r = new RunRegistry();
    const run = r.createRun('thread-1');
    expect(run.status).toBe('running');

    r.emit(run.runId, { type: 'RUN_STARTED', threadId: 'thread-1', runId: run.runId });
    r.emit(run.runId, { type: 'RUN_FINISHED', threadId: 'thread-1', runId: run.runId });

    expect(r.getRun(run.runId)?.status).toBe('finished');
    expect(r.getEvents(run.runId).map((e) => e.type)).toEqual(['RUN_STARTED', 'RUN_FINISHED']);
  });

  it('订阅能收到实时事件，退订后不再收到', () => {
    const r = new RunRegistry();
    const run = r.createRun('t');
    const received: string[] = [];

    const unsub = r.subscribe(run.runId, (e) => received.push(e.type));
    r.emit(run.runId, { type: 'RUN_STARTED', threadId: 't', runId: run.runId });
    unsub();
    r.emit(run.runId, { type: 'RUN_FINISHED', threadId: 't', runId: run.runId });

    expect(received).toEqual(['RUN_STARTED']);
  });
});
