/**
 * 对话协议（agent ↔ 前端）
 *
 * 对齐 AG-UI（Agent-User Interaction Protocol）的事件模型。
 * 前端按事件 type 分发到对应渲染组件。
 *
 * 已实现：RUN_* 生命周期 + TEXT_MESSAGE_* 文本 + TOOL_CALL_* 工具调用。
 * 预留：REASONING_MESSAGE_*、STATE_*、STEP_*、INTERRUPT。
 */

export type AgentEvent =
  | RunStartedEvent
  | TextMessageStartEvent
  | TextMessageContentEvent
  | TextMessageEndEvent
  | ToolCallStartEvent
  | ToolCallArgsEvent
  | ToolCallResultEvent
  | ToolCallEndEvent
  | RunFinishedEvent
  | RunErrorEvent;

/* —— 生命周期 —— */

export interface RunStartedEvent {
  type: 'RUN_STARTED';
  threadId: string;
  runId: string;
}

export interface RunFinishedEvent {
  type: 'RUN_FINISHED';
  threadId: string;
  runId: string;
}

export interface RunErrorEvent {
  type: 'RUN_ERROR';
  message: string;
}

/* —— 文本消息（Markdown）—— */

export interface TextMessageStartEvent {
  type: 'TEXT_MESSAGE_START';
  messageId: string;
  role: 'assistant';
}

export interface TextMessageContentEvent {
  type: 'TEXT_MESSAGE_CONTENT';
  messageId: string;
  delta: string;
}

export interface TextMessageEndEvent {
  type: 'TEXT_MESSAGE_END';
  messageId: string;
}

/* —— 工具调用 —— */

export interface ToolCallStartEvent {
  type: 'TOOL_CALL_START';
  toolCallId: string;
  toolName: string;
}

export interface ToolCallArgsEvent {
  type: 'TOOL_CALL_ARGS';
  toolCallId: string;
  args: string; // JSON 字符串
}

export interface ToolCallResultEvent {
  type: 'TOOL_CALL_RESULT';
  toolCallId: string;
  result: string;
}

export interface ToolCallEndEvent {
  type: 'TOOL_CALL_END';
  toolCallId: string;
}
