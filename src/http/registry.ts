import { randomUUID } from 'node:crypto';
import type { AgentEvent } from '../agent/protocol';

export type RunStatus = 'running' | 'finished' | 'error';

export interface Run {
  runId: string;
  threadId: string;
  status: RunStatus;
  events: AgentEvent[]; // 缓冲（用于断线重连回放）
}

type Listener = (event: AgentEvent) => void;

// run 注册表：prompt_async 的核心。提交后按 runId 追踪，事件缓冲 + 多订阅者。
export class RunRegistry {
  private runs = new Map<string, Run>();
  private listeners = new Map<string, Set<Listener>>();

  createRun(threadId: string): Run {
    const run: Run = { runId: randomUUID(), threadId, status: 'running', events: [] };
    this.runs.set(run.runId, run);
    return run;
  }

  emit(runId: string, event: AgentEvent): void {
    const run = this.runs.get(runId);
    if (!run) return;
    run.events.push(event);
    if (event.type === 'RUN_FINISHED') run.status = 'finished';
    else if (event.type === 'RUN_ERROR') run.status = 'error';
    for (const fn of this.listeners.get(runId) ?? []) fn(event);
  }

  getRun(runId: string): Run | undefined {
    return this.runs.get(runId);
  }

  getEvents(runId: string): AgentEvent[] {
    return this.runs.get(runId)?.events ?? [];
  }

  subscribe(runId: string, fn: Listener): () => void {
    let set = this.listeners.get(runId);
    if (!set) {
      set = new Set();
      this.listeners.set(runId, set);
    }
    set.add(fn);
    return () => set.delete(fn);
  }
}
