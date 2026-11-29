const $ = (sel: string): HTMLElement => {
  const el = document.querySelector<HTMLElement>(sel);
  if (!el) throw new Error(`Element not found: ${sel}`);
  return el;
};

const api: MuniuApi = window.muniu;

interface AppState {
  accounts: MuniuAccount[];
  projects: MuniuProject[];
  sessions: MuniuSessionSummary[];
  accountId: string | null;
  projectId: string | null;
  sessionId: string | null;
  config: MuniuConfig | null;
  providers: ProviderInfo[];
  streaming: boolean;
  streamRaw: string;
  streamEl: HTMLElement | null;
  runId: string | null;
  unsubscribe: (() => void) | null;
}

const state: AppState = {
  accounts: [],
  projects: [],
  sessions: [],
  accountId: null,
  projectId: null,
  sessionId: null,
  config: null,
  providers: [],
  streaming: false,
  streamRaw: '',
  streamEl: null,
  runId: null,
  unsubscribe: null,
};

const accountSelect = $('#account-select') as HTMLSelectElement;
const projectSelect = $('#project-select') as HTMLSelectElement;
const accountNewBtn = $('#account-new');
const projectNewBtn = $('#project-new');
const sessionListEl = $('#session-list');
const messagesEl = $('#messages');
const emptyStateEl = $('#empty-state');
const inputEl = $('#input') as HTMLTextAreaElement;
const sendBtn = $('#send-btn');
const stopBtn = $('#stop-btn');
const chatTitleEl = $('#chat-title');
const streamStatusEl = $('#stream-status');
const renameBtn = $('#rename-btn');
const deleteBtn = $('#delete-btn');
const newChatBtn = $('#new-chat');
const settingsBtn = $('#settings-btn');
const settingsModal = $('#settings-modal');
const closeButtons = settingsModal.querySelectorAll('[data-close]');

init();

async function init(): Promise<void> {
  bindEvents();
  state.config = await api.getConfig();
  state.providers = await api.listProviders();
  renderStoragePath();

  const ws = await api.ensureWorkspace();
  state.accounts = await api.listAccounts();
  state.accountId = ws.accountId;
  state.projectId = ws.projectId;
  state.projects = await api.listProjects(ws.accountId);
  renderAccounts(state.accountId);
  renderProjects(state.projectId);

  await loadSessions();
}

function bindEvents(): void {
  accountSelect.addEventListener('change', () => selectAccount(accountSelect.value));
  projectSelect.addEventListener('change', () => selectProject(projectSelect.value));
  accountNewBtn.addEventListener('click', newAccount);
  projectNewBtn.addEventListener('click', newProject);

  newChatBtn.addEventListener('click', newChat);
  settingsBtn.addEventListener('click', openSettings);
  sendBtn.addEventListener('click', sendMessage);
  stopBtn.addEventListener('click', stopStreaming);
  renameBtn.addEventListener('click', renameCurrent);
  deleteBtn.addEventListener('click', deleteCurrent);

  inputEl.addEventListener('input', autoResize);
  inputEl.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  messagesEl.addEventListener('click', (e: MouseEvent) => {
    const a = (e.target as HTMLElement).closest('a');
    if (a) {
      e.preventDefault();
      api.openExternal(a.getAttribute('href') || '');
    }
  });

  closeButtons.forEach((el) => el.addEventListener('click', closeSettings));
  $('#cfg-save').addEventListener('click', saveSettings);
}

/* ---------- 账户 / 项目 / 会话 ---------- */

function renderAccounts(activeId: string | null): void {
  accountSelect.innerHTML = '';
  for (const a of state.accounts) {
    const opt = document.createElement('option');
    opt.value = a.id;
    opt.textContent = a.name;
    accountSelect.appendChild(opt);
  }
  accountSelect.value = activeId || '';
}

function renderProjects(activeId: string | null): void {
  projectSelect.innerHTML = '';
  for (const p of state.projects) {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name;
    projectSelect.appendChild(opt);
  }
  projectSelect.value = activeId || '';
}

async function selectAccount(id: string): Promise<void> {
  if (!id) return;
  if (state.streaming) finishStream();
  state.accountId = id;
  await api.setConfig({ activeAccountId: id });
  renderAccounts(id);
  state.projects = await api.listProjects(id);
  if (state.projects.length === 0) {
    state.projects = [await api.createProject(id, '默认项目')];
  }
  await selectProject(state.projects[0].id);
}

async function selectProject(id: string): Promise<void> {
  if (!id) return;
  if (state.streaming) finishStream();
  state.projectId = id;
  await api.setConfig({ activeProjectId: id });
  renderProjects(id);
  await loadSessions();
}

async function loadSessions(): Promise<void> {
  if (!state.projectId) {
    state.sessions = [];
    renderSessionList();
    showEmptyState();
    return;
  }
  state.sessions = await api.listSessions(state.projectId);
  renderSessionList();
  if (state.sessions.length) {
    await selectSession(state.sessions[0].id);
  } else {
    state.sessionId = null;
    showEmptyState();
  }
}

async function reloadSessions(): Promise<void> {
  if (!state.projectId) return;
  state.sessions = await api.listSessions(state.projectId);
  renderSessionList();
}

function renderSessionList(): void {
  sessionListEl.innerHTML = '';
  for (const s of state.sessions) {
    const item = document.createElement('div');
    item.className = 'session-item' + (s.id === state.sessionId ? ' active' : '');
    item.dataset.id = s.id;

    const title = document.createElement('div');
    title.className = 'session-title';
    title.textContent = s.title || '新对话';

    const meta = document.createElement('div');
    meta.className = 'session-meta';
    meta.textContent = formatTime(s.updatedAt);

    item.appendChild(title);
    item.appendChild(meta);
    item.addEventListener('click', () => selectSession(s.id));
    sessionListEl.appendChild(item);
  }
}

async function selectSession(id: string): Promise<void> {
  if (state.streaming) finishStream();
  state.sessionId = id;
  const session = await api.getSession(id);
  chatTitleEl.textContent = (session && session.title) || '新对话';
  renderMessages(session ? session.messages : []);
  emptyStateEl.hidden = true;
  headerActionsVisibility();
  setStreamStatus('');
  renderSessionList();
  inputEl.focus();
}

async function newAccount(): Promise<void> {
  if (state.streaming) return;
  const name = await promptInput('新建账户', '账户名称');
  if (name === null || !name.trim()) return;
  const a = await api.createAccount(name.trim());
  state.accounts = await api.listAccounts();
  await selectAccount(a.id);
}

async function newProject(): Promise<void> {
  if (state.streaming) return;
  if (!state.accountId) return;
  const name = await promptInput('新建项目', '项目名称');
  if (name === null || !name.trim()) return;
  const p = await api.createProject(state.accountId, name.trim());
  state.projects = await api.listProjects(state.accountId);
  await selectProject(p.id);
}

function newChat(): void {
  if (state.streaming) return;
  state.sessionId = null;
  renderSessionList();
  showEmptyState();
  inputEl.focus();
}

/* ---------- 消息 ---------- */

function renderMessages(messages: MuniuMessage[]): void {
  messagesEl.querySelectorAll('.message').forEach((n) => n.remove());
  for (const m of messages) {
    appendBubble(m.role, m.content);
  }
  scrollToBottom();
}

function appendBubble(role: 'user' | 'assistant', content: string): {
  wrap: HTMLElement;
  el: HTMLElement;
} {
  const wrap = document.createElement('div');
  wrap.className = 'message ' + role;

  const avatar = document.createElement('div');
  avatar.className = 'avatar';
  avatar.textContent = role === 'user' ? '我' : '木';

  const bubble = document.createElement('div');
  bubble.className = 'bubble';

  const contentEl = document.createElement('div');
  contentEl.className = 'content';
  contentEl.innerHTML = renderMarkdown(content);

  bubble.appendChild(contentEl);
  wrap.appendChild(avatar);
  wrap.appendChild(bubble);
  messagesEl.appendChild(wrap);
  return { wrap, el: contentEl };
}

function showEmptyState(): void {
  messagesEl.querySelectorAll('.message').forEach((n) => n.remove());
  emptyStateEl.hidden = false;
  chatTitleEl.textContent = '木牛';
  headerActionsVisibility();
  setStreamStatus('');
  renderSessionList();
}

function headerActionsVisibility(): void {
  const has = !!state.sessionId;
  renameBtn.hidden = !has;
  deleteBtn.hidden = !has;
}

async function sendMessage(): Promise<void> {
  if (state.streaming) return;
  const text = inputEl.value.trim();
  if (!text) return;

  if (!state.config || !state.config.hasApiKey) {
    setStreamStatus('请先在设置中填写 DeepSeek API Key');
    openSettings();
    return;
  }

  inputEl.value = '';
  autoResize();

  if (!state.sessionId) {
    if (!state.projectId) return;
    const session = await api.createSession(state.projectId);
    state.sessionId = session.id;
    emptyStateEl.hidden = true;
    chatTitleEl.textContent = '新对话';
    headerActionsVisibility();
    await reloadSessions();
  }

  appendBubble('user', text);
  const { el } = appendBubble('assistant', '');
  state.streamRaw = '';
  state.streamEl = el;
  setStreamingUI(true);
  scrollToBottom();

  try {
    const res = (await api.send(state.sessionId, text)) as { runId: string };
    state.runId = res.runId;
    state.unsubscribe = api.subscribeToRun(res.runId, {
      onTextContent: (delta) => {
        if (!state.streamEl) return;
        state.streamRaw += delta;
        state.streamEl.innerHTML = renderMarkdown(state.streamRaw) + '<span class="caret"></span>';
        scrollToBottom();
      },
      onToolCall: (event) => {
        if (!state.streamEl) return;
        if (event.type === 'TOOL_CALL_START') {
          state.streamRaw += `\n\n> 🔧 \`${event.toolName ?? 'tool'}\`\n`;
        } else if (event.type === 'TOOL_CALL_RESULT') {
          state.streamRaw += `\n\`\`\`\n${event.result ?? ''}\n\`\`\`\n`;
        }
        state.streamEl.innerHTML = renderMarkdown(state.streamRaw) + '<span class="caret"></span>';
        scrollToBottom();
      },
      onFinished: () => {
        const el = state.streamEl;
        const raw = state.streamRaw;
        finishStream();
        if (el) el.innerHTML = renderMarkdown(raw);
        setStreamStatus('');
        reloadSessions();
        scrollToBottom();
      },
      onError: (message) => {
        const el = state.streamEl;
        finishStream();
        if (el) el.innerHTML = renderMarkdown('⚠️ ' + message);
        setStreamStatus('出错：' + message);
        reloadSessions();
        scrollToBottom();
      },
    });
  } catch (err) {
    if (state.streaming) {
      const e = state.streamEl;
      finishStream();
      if (e) {
        e.innerHTML = renderMarkdown('⚠️ ' + (err instanceof Error ? err.message : String(err)));
      }
    }
  }
}

function stopStreaming(): void {
  if (!state.streaming || !state.runId) return;
  api.abort(state.runId);
}

function finishStream(): void {
  state.streaming = false;
  state.streamRaw = '';
  state.streamEl = null;
  state.runId = null;
  if (state.unsubscribe) {
    state.unsubscribe();
    state.unsubscribe = null;
  }
  setStreamingUI(false);
}

function setStreamingUI(on: boolean): void {
  sendBtn.hidden = on;
  stopBtn.hidden = !on;
  if (on) setStreamStatus('木牛 干活中…');
}

async function renameCurrent(): Promise<void> {
  if (!state.sessionId) return;
  const current = await api.getSession(state.sessionId);
  const title = await promptInput('重命名会话', '会话标题', (current && current.title) || '');
  if (title === null || !title.trim()) return;
  const t = title.trim();
  await api.renameSession(state.sessionId, t);
  chatTitleEl.textContent = t;
  await reloadSessions();
}

async function deleteCurrent(): Promise<void> {
  if (!state.sessionId) return;
  const ok = window.confirm('确定删除当前会话？此操作不可撤销。');
  if (!ok) return;
  await api.deleteSession(state.sessionId);
  state.sessionId = null;
  await loadSessions();
}

// 应用内输入弹窗（Electron 不支持原生 window.prompt）
function promptInput(title: string, placeholder: string, initial = ''): Promise<string | null> {
  return new Promise((resolve) => {
    const modal = $('#prompt-modal');
    const input = $('#prompt-input') as HTMLInputElement;
    const titleEl = $('#prompt-title');
    const okBtn = $('#prompt-ok');
    const closers = modal.querySelectorAll('[data-close]');

    titleEl.textContent = title;
    input.placeholder = placeholder;
    input.value = initial;
    modal.hidden = false;
    input.focus();

    let settled = false;
    const finish = (val: string | null): void => {
      if (settled) return;
      settled = true;
      modal.hidden = true;
      resolve(val);
    };

    okBtn.onclick = () => finish(input.value);
    input.onkeydown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        finish(input.value);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        finish(null);
      }
    };
    closers.forEach((b) => {
      (b as HTMLElement).onclick = () => finish(null);
    });
  });
}

/* ---------- 设置 ---------- */

function renderProviders(active: string): void {
  const sel = $('#cfg-provider') as HTMLSelectElement;
  sel.innerHTML = '';
  for (const p of state.providers) {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.label;
    sel.appendChild(opt);
  }
  sel.value = active || (state.providers[0] && state.providers[0].id) || '';
}

async function openSettings(): Promise<void> {
  const c = state.config || (await api.getConfig());
  state.config = c;
  renderProviders(c.activeProvider);
  ($('#cfg-baseurl') as HTMLInputElement).value = c.baseUrl || 'https://api.deepseek.com';
  ($('#cfg-model') as HTMLInputElement).value = c.model || 'deepseek-v4-flash';
  ($('#cfg-apikey') as HTMLInputElement).value = '';
  $('#cfg-apikey-hint').textContent = c.hasApiKey
    ? '已设置（' + c.apiKeyMasked + '），留空则保持不变'
    : '尚未设置，请粘贴 DeepSeek API Key';
  settingsModal.hidden = false;
  ($('#cfg-apikey') as HTMLInputElement).focus();
}

function closeSettings(): void {
  settingsModal.hidden = true;
}

async function saveSettings(): Promise<void> {
  const patch: {
    activeProvider?: string;
    baseUrl?: string;
    model?: string;
    apiKey?: string;
  } = {
    activeProvider: ($('#cfg-provider') as HTMLSelectElement).value,
    baseUrl: ($('#cfg-baseurl') as HTMLInputElement).value.trim() || 'https://api.deepseek.com',
    model: ($('#cfg-model') as HTMLInputElement).value.trim() || 'deepseek-v4-flash',
  };
  const key = ($('#cfg-apikey') as HTMLInputElement).value.trim();
  if (key) patch.apiKey = key;
  state.config = await api.setConfig(patch);
  closeSettings();
  setStreamStatus('设置已保存');
}

function renderStoragePath(): void {
  const el = $('#storage-path');
  if (el && state.config) el.textContent = state.config.storagePath || '~/.muniu';
}

function autoResize(): void {
  inputEl.style.height = 'auto';
  inputEl.style.height = Math.min(inputEl.scrollHeight, 200) + 'px';
}

function setStreamStatus(msg: string): void {
  streamStatusEl.textContent = msg || '';
}

function scrollToBottom(): void {
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

/* ---------- helpers ---------- */

function escapeHtml(s: string): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatTime(ts: number): string {
  if (!ts) return '';
  const d = new Date(ts);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function renderMarkdown(text: string): string {
  if (!text) return '';
  const output: string[] = [];
  const codeRegex = /```([^\n`]*)\n?([\s\S]*?)```/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = codeRegex.exec(text)) !== null) {
    if (m.index > last) output.push(renderInline(text.slice(last, m.index)));
    const lang = (m[1] || '').trim();
    const code = m[2].replace(/\n$/, '');
    output.push(
      `<pre><code${lang ? ` class="language-${escapeHtml(lang)}"` : ''}>${escapeHtml(code)}</code></pre>`,
    );
    last = codeRegex.lastIndex;
  }
  if (last < text.length) output.push(renderInline(text.slice(last)));
  return output.join('');
}

function renderInline(text: string): string {
  const lines = text.split('\n');
  let html = '';
  let inList: 'ul' | 'ol' | null = null;
  const closeList = (): void => {
    if (inList) {
      html += `</${inList}>`;
      inList = null;
    }
  };

  for (const line of lines) {
    const t = line.trim();
    if (!t) {
      closeList();
      continue;
    }

    const h = t.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      closeList();
      html += `<h${h[1].length}>${inlineFormat(h[2])}</h${h[1].length}>`;
      continue;
    }

    const ul = t.match(/^[-*+]\s+(.*)$/);
    if (ul) {
      if (inList !== 'ul') {
        closeList();
        html += '<ul>';
        inList = 'ul';
      }
      html += `<li>${inlineFormat(ul[1])}</li>`;
      continue;
    }

    const ol = t.match(/^\d+[.)]\s+(.*)$/);
    if (ol) {
      if (inList !== 'ol') {
        closeList();
        html += '<ol>';
        inList = 'ol';
      }
      html += `<li>${inlineFormat(ol[1])}</li>`;
      continue;
    }

    if (/^(-{3,}|\*{3,})$/.test(t)) {
      closeList();
      html += '<hr>';
      continue;
    }

    closeList();
    html += `<p>${inlineFormat(t)}</p>`;
  }
  closeList();
  return html;
}

function inlineFormat(s: string): string {
  let out = escapeHtml(s);
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(
    /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener">$1</a>',
  );
  return out;
}
