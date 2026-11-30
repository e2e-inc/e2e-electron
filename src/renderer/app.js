/* global fmt */
const api = window.api;
const $ = (selector, root = document) => root.querySelector(selector);
const esc = fmt.escape;

const QUICK_REACTIONS = ['✅', '👀', '🙌'];
const EMOJI = [
  '👍', '👎', '❤️', '😂', '😍', '😮', '😢', '🙏',
  '🎉', '🔥', '🚀', '✅', '👀', '🙌', '💯', '👏',
  '😄', '😎', '🤔', '😅', '🤯', '🥳', '💡', '⚡',
  '🐛', '🧪', '📦', '🎬', '☕', '🍕', '🌮', '🍜',
];

const state = {
  workspace: null,
  me: null,
  users: new Map(),
  channels: [],
  currentId: null,
  messages: new Map(),
  newDividerTs: null,
  thread: null,
  panel: null,
  searchQuery: '',
  searchResults: [],
  activity: [],
  typing: new Map(),
  editingId: null,
  drafts: new Map(),
  collapsed: new Set(),
  rail: 'home',
  theme: 'system',
  highlightId: null,
};

// ---------- helpers ----------

const user = (id) => state.users.get(id) ?? { id, name: 'Unknown', handle: 'unknown', color: '#555', status: 'offline' };
const channel = (id) => state.channels.find((c) => c.id === id);
const current = () => channel(state.currentId);
const formatOpts = () => ({ users: [...state.users.values()], channels: state.channels, meHandle: state.me.handle });

function channelLabel(c, { hash = true } = {}) {
  if (!c) return '';
  if (c.kind === 'dm') return user(c.userId).name;
  return `${hash ? '#' : ''}${c.name}`;
}

function avatar(u, size = 'md') {
  const photo = u.avatar ? `<img class="avatar-photo" src="${esc(u.avatar)}" alt="" draggable="false" />` : '';
  return `<span class="avatar avatar-${size}" style="--avatar:${esc(u.color)}" aria-hidden="true">${esc(fmt.initials(u.name))}${photo}</span>`;
}

// If a photo fails to load, drop it so the initials underneath show instead.
document.addEventListener(
  'error',
  (e) => {
    if (e.target.classList?.contains('avatar-photo')) e.target.remove();
  },
  true,
);

// Pass `decorative` where the status is already written out next to the dot.
function presenceDot(u, { decorative = false } = {}) {
  if (decorative) return `<span class="presence presence-${esc(u.status)}" aria-hidden="true"></span>`;
  const label = { online: 'Active', away: 'Away', offline: 'Offline' }[u.status] ?? u.status;
  return `<span class="presence presence-${esc(u.status)}" role="img" aria-label="${esc(label)}" title="${esc(label)}"></span>`;
}

function toast(text, kind = 'error') {
  const el = document.createElement('div');
  el.className = `toast toast-${kind}`;
  el.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  el.textContent = text;
  $('#toasts').append(el);
  setTimeout(() => el.classList.add('leaving'), 3200);
  setTimeout(() => el.remove(), 3600);
}

async function attempt(fn) {
  try {
    return await fn();
  } catch (error) {
    toast(error.message);
    return undefined;
  }
}

function isNearBottom(el) {
  return el.scrollHeight - el.scrollTop - el.clientHeight < 120;
}

// ---------- sidebar ----------

function renderSidebar() {
  const channels = state.channels.filter((c) => c.kind === 'channel').sort((a, b) => a.name.localeCompare(b.name));
  const dms = state.channels.filter((c) => c.kind === 'dm').sort((a, b) => b.lastTs - a.lastTs);
  const unreadTotal = state.channels.filter((c) => c.unread > 0);

  const item = (c) => {
    const active = c.id === state.currentId ? ' active' : '';
    const unread = c.unread > 0 && c.id !== state.currentId ? ' unread' : '';
    const badge = c.mentions > 0 && c.id !== state.currentId ? `<span class="badge" aria-label="${c.mentions} unread mentions">${c.mentions}</span>` : '';
    const icon =
      c.kind === 'dm'
        ? `<span class="sidebar-avatar">${avatar(user(c.userId), 'xs')}${presenceDot(user(c.userId))}</span>`
        : `<span class="sidebar-hash">${c.isPrivate ? lockIcon() : '#'}</span>`;
    return `<button class="sidebar-item${active}${unread}" data-channel-id="${esc(c.id)}" data-testid="sidebar-${esc(c.kind === 'dm' ? user(c.userId).handle : c.name)}"${active ? ' aria-current="page"' : ''}>
      ${icon}<span class="sidebar-label">${esc(channelLabel(c, { hash: false }))}</span>${badge}
    </button>`;
  };

  const section = (key, title, items, addLabel, addAction) => {
    const collapsed = state.collapsed.has(key);
    return `<section class="sidebar-section${collapsed ? ' collapsed' : ''}">
      <button class="section-toggle" data-section="${key}" aria-expanded="${!collapsed}">
        <svg class="icon chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m8 10 4 4 4-4" /></svg>${title}
      </button>
      <div class="section-items">
        ${items.map(item).join('')}
        <button class="sidebar-item sidebar-add" data-action="${addAction}"><span class="sidebar-hash add">+</span><span class="sidebar-label">${addLabel}</span></button>
      </div>
    </section>`;
  };

  const showChannels = state.rail !== 'dms';
  $('#sidebar').innerHTML = `
    ${state.rail === 'home' && unreadTotal.length ? `<div class="sidebar-hint">${unreadTotal.length} conversation${unreadTotal.length === 1 ? '' : 's'} with unread messages</div>` : ''}
    ${showChannels ? section('channels', 'Channels', channels, 'Add channels', 'new-channel') : ''}
    ${section('dms', 'Direct messages', dms, 'Add coworkers', 'new-dm')}
  `;

  const totalMentions = state.channels.reduce((n, c) => n + (c.id === state.currentId ? 0 : c.mentions), 0);
  const dmsRail = $('[data-rail="dms"]');
  dmsRail.classList.toggle('has-badge', totalMentions > 0);
  dmsRail.dataset.badge = totalMentions > 9 ? '9+' : String(totalMentions);
  document.title = totalMentions > 0 ? `(${totalMentions}) Slack Clone` : 'Slack Clone';
}

function lockIcon() {
  return '<svg class="icon lock" viewBox="0 0 24 24" role="img" aria-label="Private"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>';
}

function renderMe() {
  const me = $('#me-button');
  me.innerHTML = `${avatar(state.me, 'md')}${presenceDot(state.me, { decorative: true })}`;
  me.setAttribute('aria-label', `Your profile and status: ${state.me.status === 'away' ? 'Away' : 'Active'}`);
  $('#workspace-name').textContent = state.workspace.name;
  $('#workspace-badge').textContent = state.workspace.name[0];
}

// ---------- header ----------

function renderHeader() {
  const c = current();
  if (!c) return;
  const members = c.members.map(user);
  const title =
    c.kind === 'dm'
      ? `<span class="header-dm">${avatar(user(c.userId), 'sm')}${presenceDot(user(c.userId))}</span>${esc(user(c.userId).name)}`
      : `${c.isPrivate ? lockIcon() : '<span class="header-hash">#</span>'}${esc(c.name)}`;
  const subtitle = c.kind === 'dm' ? esc(user(c.userId).title ?? '') : esc(c.topic || 'Add a topic');
  $('#channel-header').innerHTML = `
    <div class="header-main">
      <h2 class="header-title" data-testid="channel-title">${title}</h2>
      <p class="header-topic">${subtitle}</p>
    </div>
    <button class="member-stack" data-action="details" aria-label="View ${members.length} members">
      ${members.slice(0, 3).map((u) => avatar(u, 'xs')).join('')}
      <span>${members.length}</span>
    </button>
    <button class="icon-button${state.panel === 'details' ? ' active' : ''}" data-action="details" aria-label="Conversation details" title="Details">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>
    </button>`;
}

// ---------- messages ----------

function messageHtml(m, { compact = false, inThread = false } = {}) {
  const u = user(m.userId);
  const mine = m.userId === state.me.id;
  const editing = state.editingId === m.id;
  const reactions = Object.entries(m.reactions ?? {})
    .map(([emoji, ids]) => {
      const active = ids.includes(state.me.id) ? ' active' : '';
      const names = ids.map((id) => (id === state.me.id ? 'You' : user(id).name)).join(', ');
      return `<button class="reaction${active}" data-action="react" data-emoji="${esc(emoji)}" title="${esc(names)}" aria-pressed="${Boolean(active)}" aria-label="${esc(emoji)} ${ids.length}">${emoji}<span>${ids.length}</span></button>`;
    })
    .join('');
  const thread =
    !inThread && m.replyCount > 0
      ? `<button class="thread-summary" data-action="thread">
          ${m.replyUsers.slice(0, 3).map((id) => avatar(user(id), 'xs')).join('')}
          <strong>${m.replyCount} ${m.replyCount === 1 ? 'reply' : 'replies'}</strong>
          <span>Last reply ${fmt.relative(m.lastReplyTs)}</span>
        </button>`
      : '';
  const body = editing
    ? `<form class="edit-form" data-action="save-edit">
        <textarea class="edit-input" rows="2" aria-label="Edit message">${esc(m.text)}</textarea>
        <div class="edit-actions"><button type="button" class="btn btn-ghost" data-action="cancel-edit">Cancel</button><button type="submit" class="btn btn-primary">Save</button></div>
      </form>`
    : `<div class="message-text">${fmt.message(m.text, formatOpts())}${m.editedTs ? '<span class="edited">(edited)</span>' : ''}</div>`;

  return `<article class="message${compact ? ' compact' : ''}${mine ? ' mine' : ''}${state.highlightId === m.id ? ' highlight' : ''}" data-message-id="${esc(m.id)}" data-testid="message" aria-label="Message from ${esc(u.name)}">
    <div class="message-gutter">${compact ? `<time class="hover-time">${fmt.time(m.ts)}</time>` : avatar(u, 'md')}</div>
    <div class="message-content">
      ${compact ? '' : `<div class="message-meta"><button class="message-author" data-user-id="${esc(u.id)}">${esc(u.name)}</button><time title="${esc(new Date(m.ts).toLocaleString())}">${fmt.time(m.ts)}</time></div>`}
      ${body}
      ${reactions ? `<div class="reactions">${reactions}<button class="reaction add" data-action="emoji-picker" aria-label="Add reaction">+</button></div>` : ''}
      ${thread}
    </div>
    ${editing ? '' : `<div class="message-actions" role="toolbar" aria-label="Message actions">
      ${QUICK_REACTIONS.map((e) => `<button data-action="react" data-emoji="${e}" aria-label="React with ${e}">${e}</button>`).join('')}
      <button data-action="emoji-picker" aria-label="Add reaction" title="Add reaction"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01" /></svg></button>
      ${inThread ? '' : `<button data-action="thread" aria-label="Reply in thread" title="Reply in thread"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H8l-4 4z" /></svg></button>`}
      ${mine ? `<button data-action="edit" aria-label="Edit message" title="Edit"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4z" /></svg></button>
      <button data-action="delete" class="danger" aria-label="Delete message" title="Delete"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg></button>` : ''}
    </div>`}
  </article>`;
}

function messageListHtml(list, { inThread = false, newDividerTs = null } = {}) {
  let html = '';
  let lastDay = null;
  let prev = null;
  let dividerShown = false;
  for (const m of list) {
    const dayLabel = fmt.day(m.ts);
    if (dayLabel !== lastDay) {
      html += `<div class="day-divider"><span>${esc(dayLabel)}</span></div>`;
      lastDay = dayLabel;
      prev = null;
    }
    if (newDividerTs && !dividerShown && m.ts > newDividerTs && m.userId !== state.me.id) {
      html += '<div class="new-divider" data-testid="new-messages-divider"><span>New</span></div>';
      dividerShown = true;
      prev = null;
    }
    const compact = prev && prev.userId === m.userId && m.ts - prev.ts < 5 * 60 * 1000 && !(prev.replyCount > 0);
    html += messageHtml(m, { compact, inThread });
    prev = m;
  }
  return html;
}

function renderMessages({ scroll = 'auto' } = {}) {
  const el = $('#messages');
  const c = current();
  if (!c) return;
  const list = state.messages.get(c.id);
  const stick = scroll === 'bottom' || (scroll === 'auto' && isNearBottom(el));
  const prevTop = el.scrollTop;

  if (!list) {
    el.innerHTML = '<div class="loading"><span></span><span></span><span></span></div>';
    return;
  }

  const intro =
    c.kind === 'dm'
      ? `<div class="intro">${avatar(user(c.userId), 'xl')}<h3>${esc(user(c.userId).name)}</h3><p>This is the very beginning of your direct message history with <strong>${esc(user(c.userId).name)}</strong>.</p></div>`
      : `<div class="intro"><div class="intro-icon">${c.isPrivate ? lockIcon() : '#'}</div><h3>Welcome to #${esc(c.name)}</h3><p>${esc(c.topic || 'This is the very beginning of the channel.')}</p></div>`;

  el.innerHTML = `<div class="messages-inner">${intro}${messageListHtml(list, { newDividerTs: state.newDividerTs })}</div>`;

  if (state.highlightId) {
    el.querySelector(`[data-message-id="${CSS.escape(state.highlightId)}"]`)?.scrollIntoView({ block: 'center' });
  } else if (stick) {
    el.scrollTop = el.scrollHeight;
  } else {
    el.scrollTop = prevTop;
  }
}

function renderTyping() {
  const c = current();
  const typers = c ? [...(state.typing.get(c.id)?.keys() ?? [])].map((id) => user(id).name.split(' ')[0]) : [];
  $('#typing').innerHTML = typers.length
    ? `<span class="typing-dots"><i></i><i></i><i></i></span>${esc(typers.join(' and '))} ${typers.length > 1 ? 'are' : 'is'} typing…`
    : '';
}

// ---------- composer ----------

function composerHtml({ id, placeholder }) {
  return `<form class="composer" data-composer="${id}">
    <div class="composer-toolbar" role="toolbar" aria-label="Formatting">
      <button type="button" data-format="*" title="Bold" aria-label="Bold"><b>B</b></button>
      <button type="button" data-format="_" title="Italic" aria-label="Italic"><i>I</i></button>
      <button type="button" data-format="~" title="Strikethrough" aria-label="Strikethrough"><s>S</s></button>
      <span class="sep"></span>
      <button type="button" data-format="\`" title="Code" aria-label="Code"><code>&lt;/&gt;</code></button>
      <button type="button" data-format="link" title="Link" aria-label="Link"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1" /><path d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1" /></svg></button>
    </div>
    <textarea class="composer-input" rows="1" placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}"></textarea>
    <div class="composer-footer">
      <button type="button" class="icon-button" data-action="composer-emoji" aria-label="Insert emoji"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01" /></svg></button>
      <button type="button" class="icon-button" data-action="composer-mention" aria-label="Mention someone"><span class="at">@</span></button>
      <span class="composer-hint"><kbd>Enter</kbd> to send · <kbd>Shift</kbd>+<kbd>Enter</kbd> for a new line</span>
      <button type="submit" class="send-button" aria-label="Send message" disabled>
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12 20 4l-6 16-3-7z" /></svg>
      </button>
    </div>
    <div class="mention-menu hidden" role="listbox" aria-label="Mention suggestions"></div>
  </form>`;
}

function mountComposer(container, { id, placeholder, draftKey, onSend }) {
  container.innerHTML = composerHtml({ id, placeholder });
  const form = $('form', container);
  const input = $('textarea', form);
  const send = $('.send-button', form);
  const menu = $('.mention-menu', form);
  let mention = null;

  const sync = () => {
    input.style.height = 'auto';
    input.style.height = `${Math.min(input.scrollHeight, 220)}px`;
    send.disabled = input.value.trim() === '';
    if (draftKey) state.drafts.set(draftKey, input.value);
  };

  const closeMenu = () => {
    mention = null;
    menu.classList.add('hidden');
  };

  const updateMention = () => {
    const before = input.value.slice(0, input.selectionStart);
    const match = /(^|\s)@([a-z0-9_.-]*)$/i.exec(before);
    if (!match) return closeMenu();
    const q = match[2].toLowerCase();
    const options = [...state.users.values()]
      .filter((u) => u.handle.startsWith(q) || u.name.toLowerCase().split(/\s+/).some((part) => part.startsWith(q)))
      .slice(0, 6);
    if (!options.length) return closeMenu();
    mention = { start: before.length - q.length - 1, end: input.selectionStart, options, index: 0 };
    renderMenu();
  };

  const renderMenu = () => {
    menu.innerHTML = mention.options
      .map(
        (u, i) => `<button type="button" role="option" class="mention-option${i === mention.index ? ' active' : ''}" aria-selected="${i === mention.index}" data-index="${i}">
          ${avatar(u, 'xs')}<strong>${esc(u.name)}</strong><span class="mention-handle">@${esc(u.handle)}</span>${presenceDot(u)}
        </button>`,
      )
      .join('');
    menu.classList.remove('hidden');
  };

  const pickMention = (i) => {
    const u = mention.options[i];
    input.value = `${input.value.slice(0, mention.start)}@${u.handle} ${input.value.slice(mention.end)}`;
    const caret = mention.start + u.handle.length + 2;
    input.setSelectionRange(caret, caret);
    closeMenu();
    sync();
    input.focus();
  };

  const submit = async () => {
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    sync();
    closeMenu();
    const ok = await onSend(text);
    if (ok === false) {
      input.value = text;
      sync();
    }
  };

  input.addEventListener('input', () => {
    sync();
    updateMention();
  });
  input.addEventListener('click', updateMention);
  input.addEventListener('blur', () => setTimeout(closeMenu, 150));
  input.addEventListener('keydown', (e) => {
    if (mention) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const n = mention.options.length;
        mention.index = (mention.index + (e.key === 'ArrowDown' ? 1 : n - 1)) % n;
        return renderMenu();
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        return pickMention(mention.index);
      }
      if (e.key === 'Escape') {
        e.stopPropagation();
        return closeMenu();
      }
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      submit();
    }
    if (e.key === 'ArrowUp' && input.value === '' && id === 'main') {
      const own = (state.messages.get(state.currentId) ?? []).filter((m) => m.userId === state.me.id).at(-1);
      if (own) {
        e.preventDefault();
        startEdit(own.id);
      }
    }
  });
  menu.addEventListener('mousedown', (e) => {
    const option = e.target.closest('[data-index]');
    if (option) {
      e.preventDefault();
      pickMention(Number(option.dataset.index));
    }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    submit();
  });
  form.addEventListener('click', (e) => {
    const fmtButton = e.target.closest('[data-format]');
    if (fmtButton) wrapSelection(input, fmtButton.dataset.format, sync);
    if (e.target.closest('[data-action="composer-mention"]')) {
      insertAtCaret(input, `${/\s$|^$/.test(input.value.slice(0, input.selectionStart)) ? '' : ' '}@`);
      sync();
      updateMention();
    }
    const emojiButton = e.target.closest('[data-action="composer-emoji"]');
    if (emojiButton) {
      openEmojiPicker(emojiButton, (emoji) => {
        insertAtCaret(input, emoji);
        sync();
      }, 'start');
    }
  });

  if (draftKey) input.value = state.drafts.get(draftKey) ?? '';
  sync();
  return input;
}

function insertAtCaret(input, text) {
  const { selectionStart: s, selectionEnd: e } = input;
  input.value = input.value.slice(0, s) + text + input.value.slice(e);
  input.setSelectionRange(s + text.length, s + text.length);
  input.focus();
}

function wrapSelection(input, marker, after) {
  const { selectionStart: s, selectionEnd: e, value } = input;
  const selected = value.slice(s, e);
  let text;
  let caret;
  if (marker === 'link') {
    text = selected ? `${selected} (https://)` : 'https://';
    caret = s + text.length;
  } else {
    text = `${marker}${selected}${marker}`;
    caret = selected ? s + text.length : s + 1;
  }
  input.value = value.slice(0, s) + text + value.slice(e);
  input.setSelectionRange(caret, caret);
  input.focus();
  after();
}

// ---------- side panel ----------

function renderPanel() {
  const panel = $('#panel');
  panel.classList.toggle('hidden', !state.panel);
  if (!state.panel) {
    panel.innerHTML = '';
    return;
  }
  if (state.panel === 'thread') return renderThread();
  if (state.panel === 'search') return renderSearch();
  if (state.panel === 'details') return renderDetails();
  if (state.panel === 'activity') return renderActivity();
}

function panelHeader(title, subtitle = '') {
  return `<header class="panel-header">
    <div><h2>${title}</h2>${subtitle ? `<p>${subtitle}</p>` : ''}</div>
    <button class="icon-button" data-action="close-panel" aria-label="Close panel"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
  </header>`;
}

function renderThread() {
  const panel = $('#panel');
  const t = state.thread;
  const c = t && channel(t.parent.channelId);
  if (!t) {
    panel.innerHTML = `${panelHeader('Thread')}<div class="loading"><span></span><span></span><span></span></div>`;
    return;
  }
  const existing = $('.thread-body', panel);
  const stick = !existing || isNearBottom(existing);
  const typers = [...(state.typing.get(`${t.parent.channelId}:${t.parent.id}`)?.keys() ?? [])].map((id) => user(id).name.split(' ')[0]);
  const body = `${messageHtml(t.parent, { inThread: true })}
    <div class="reply-divider"><span>${t.replies.length} ${t.replies.length === 1 ? 'reply' : 'replies'}</span></div>
    ${messageListHtml(t.replies, { inThread: true })}`;

  if (existing && $('.thread-composer', panel)?.dataset.parentId === t.parent.id) {
    existing.innerHTML = body;
    $('.panel-typing', panel).innerHTML = typers.length ? `<span class="typing-dots"><i></i><i></i><i></i></span>${esc(typers.join(' and '))} is typing…` : '';
  } else {
    panel.innerHTML = `${panelHeader('Thread', esc(channelLabel(c)))}
      <div class="thread-body" data-testid="thread">${body}</div>
      <div class="panel-typing typing"></div>
      <div class="thread-composer" data-parent-id="${esc(t.parent.id)}"></div>`;
    const input = mountComposer($('.thread-composer', panel), {
      id: 'thread',
      placeholder: 'Reply…',
      draftKey: `thread:${t.parent.id}`,
      onSend: (text) => send(t.parent.channelId, text, t.parent.id),
    });
    input.focus();
  }
  const scroller = $('.thread-body', panel);
  if (stick) scroller.scrollTop = scroller.scrollHeight;
}

function renderSearch() {
  const results = state.searchResults;
  $('#panel').innerHTML = `${panelHeader('Search', `${results.length} result${results.length === 1 ? '' : 's'} for “${esc(state.searchQuery)}”`)}
    <div class="panel-body" data-testid="search-results">
      ${
        results.length
          ? results
              .map((m) => {
                const u = user(m.userId);
                return `<button class="search-result" data-jump="${esc(m.id)}" data-channel-id="${esc(m.channelId)}" data-parent-id="${esc(m.parentId ?? '')}">
                  <div class="search-result-meta">${esc(channelLabel(channel(m.channelId)))}${m.parentId ? ' · thread' : ''} · ${fmt.relative(m.ts)}</div>
                  <div class="search-result-row">${avatar(u, 'sm')}<div><strong>${esc(u.name)}</strong><div class="message-text">${fmt.message(m.text, formatOpts())}</div></div></div>
                </button>`;
              })
              .join('')
          : '<div class="empty">No messages match your search. Try different keywords.</div>'
      }
    </div>`;
}

function renderActivity() {
  const items = state.activity;
  $('#panel').innerHTML = `${panelHeader('Activity', 'Mentions of @' + esc(state.me.handle))}
    <div class="panel-body">
      ${
        items.length
          ? items
              .map((m) => {
                const u = user(m.userId);
                return `<button class="search-result" data-jump="${esc(m.id)}" data-channel-id="${esc(m.channelId)}" data-parent-id="${esc(m.parentId ?? '')}">
                  <div class="search-result-meta">${esc(channelLabel(channel(m.channelId)))} · ${fmt.relative(m.ts)}</div>
                  <div class="search-result-row">${avatar(u, 'sm')}<div><strong>${esc(u.name)}</strong><div class="message-text">${fmt.message(m.text, formatOpts())}</div></div></div>
                </button>`;
              })
              .join('')
          : `<div class="empty"><div class="empty-icon">🔔</div>You're all caught up.<br />Mentions of <span class="mention">@${esc(state.me.handle)}</span> show up here.</div>`
      }
    </div>`;
}

function renderDetails() {
  const c = current();
  if (!c) return;
  const members = c.members.map(user).sort((a, b) => a.name.localeCompare(b.name));
  $('#panel').innerHTML = `${panelHeader(c.kind === 'dm' ? 'Details' : esc(channelLabel(c)))}
    <div class="panel-body">
      ${
        c.kind === 'channel'
          ? `<div class="details-card"><h3>Topic</h3><p>${esc(c.topic || 'No topic yet')}</p></div>
             <div class="details-card"><h3>Visibility</h3><p>${c.isPrivate ? 'Private channel' : 'Public channel'}</p></div>`
          : `<div class="profile">${avatar(user(c.userId), 'xl')}<h3>${esc(user(c.userId).name)}</h3><p>${esc(user(c.userId).title ?? '')}</p><p class="profile-status">${presenceDot(user(c.userId), { decorative: true })}${esc(user(c.userId).status)}</p></div>`
      }
      <h3 class="details-heading">Members · ${members.length}</h3>
      <ul class="member-list">
        ${members
          .map(
            (u) => `<li><button class="member" data-dm-user="${esc(u.id)}" ${u.id === state.me.id ? 'disabled' : ''}>
              <span class="sidebar-avatar">${avatar(u, 'sm')}${presenceDot(u)}</span>
              <span><strong>${esc(u.name)}${u.id === state.me.id ? ' (you)' : ''}</strong><small>${esc(u.title ?? '')}</small></span>
            </button></li>`,
          )
          .join('')}
      </ul>
    </div>`;
}

// ---------- popovers & modals ----------

function closePopover() {
  const pop = $('#popover');
  pop.classList.add('hidden');
  pop.innerHTML = '';
  pop.onclick = null;
}

function placePopover(anchor, align = 'end') {
  const pop = $('#popover');
  pop.classList.remove('hidden');
  const r = anchor.getBoundingClientRect();
  const w = pop.offsetWidth;
  const h = pop.offsetHeight;
  const top = r.top - h - 8 > 40 ? r.top - h - 8 : Math.min(r.bottom + 8, window.innerHeight - h - 8);
  const left = Math.max(8, Math.min(align === 'start' ? r.left : r.right - w, window.innerWidth - w - 8));
  pop.style.top = `${top}px`;
  pop.style.left = `${left}px`;
}

function openEmojiPicker(anchor, onPick, align = 'end') {
  const pop = $('#popover');
  pop.innerHTML = `<div class="emoji-picker" role="dialog" aria-label="Emoji picker">
    ${EMOJI.map((e) => `<button data-emoji="${e}" aria-label="${e}">${e}</button>`).join('')}
  </div>`;
  pop.onclick = (e) => {
    const b = e.target.closest('[data-emoji]');
    if (!b) return;
    onPick(b.dataset.emoji);
    closePopover();
  };
  placePopover(anchor, align);
}

function openProfileMenu(anchor) {
  const pop = $('#popover');
  const away = state.me.status === 'away';
  pop.innerHTML = `<div class="menu" role="menu">
    <div class="menu-profile">${avatar(state.me, 'lg')}<div><strong>${esc(state.me.name)}</strong><small>${presenceDot(state.me, { decorative: true })}${away ? 'Away' : 'Active'}</small></div></div>
    <button role="menuitem" data-status="${away ? 'online' : 'away'}">Set yourself as <strong>${away ? 'active' : 'away'}</strong></button>
    <div class="menu-section">
      <span id="theme-label">Theme</span>
      <div class="segmented" role="radiogroup" aria-labelledby="theme-label">
        ${['system', 'light', 'dark']
          .map(
            (t) =>
              `<button role="radio" data-theme="${t}" aria-checked="${state.theme === t}"${state.theme === t ? ' class="active"' : ''}>${t[0].toUpperCase()}${t.slice(1)}</button>`,
          )
          .join('')}
      </div>
    </div>
  </div>`;
  pop.onclick = async (e) => {
    const themeButton = e.target.closest('[data-theme]');
    if (themeButton) {
      state.theme = await api.setTheme(themeButton.dataset.theme);
      for (const b of pop.querySelectorAll('[data-theme]')) {
        const on = b.dataset.theme === state.theme;
        b.classList.toggle('active', on);
        b.setAttribute('aria-checked', String(on));
      }
      return;
    }
    const b = e.target.closest('[data-status]');
    if (!b) return;
    closePopover();
    const me = await attempt(() => api.setStatus(b.dataset.status));
    if (me) {
      state.me = me;
      state.users.set(me.id, me);
      renderMe();
    }
  };
  pop.classList.remove('hidden');
  const r = anchor.getBoundingClientRect();
  pop.style.left = `${r.right + 8}px`;
  pop.style.top = `${Math.max(8, r.bottom - pop.offsetHeight)}px`;
}

function openModal(html, onReady) {
  const modal = $('#modal');
  modal.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  modal.classList.remove('hidden');
  onReady?.(modal);
}

function closeModal() {
  $('#modal').classList.add('hidden');
  $('#modal').innerHTML = '';
}

function openCreateChannel() {
  openModal(
    `<form class="modal-form" id="create-channel-form">
      <header><h2>Create a channel</h2><button type="button" class="icon-button" data-action="close-modal" aria-label="Close"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button></header>
      <p class="muted">Channels are where conversations happen around a topic.</p>
      <label>Name<div class="input-prefix"><span>#</span><input name="name" placeholder="e.g. plan-budget" maxlength="80" autocomplete="off" required /></div></label>
      <label><span>Topic <span class="muted">(optional)</span></span><input name="topic" placeholder="What is this channel about?" maxlength="250" autocomplete="off" /></label>
      <label class="toggle"><input type="checkbox" name="private" /><span class="switch"></span><span>Make private<small>Only invited people can view this channel.</small></span></label>
      <p class="form-error" role="alert"></p>
      <footer><button type="button" class="btn btn-ghost" data-action="close-modal">Cancel</button><button type="submit" class="btn btn-primary">Create</button></footer>
    </form>`,
    (modal) => {
      const form = $('#create-channel-form', modal);
      $('input[name="name"]', form).focus();
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = new FormData(form);
        const submitButton = $('button[type="submit"]', form);
        submitButton.disabled = true;
        try {
          const c = await api.createChannel(data.get('name'), data.get('topic'), data.get('private') === 'on');
          state.channels.push(c);
          closeModal();
          toast(`Created #${c.name}`, 'success');
          openChannel(c.id);
        } catch (error) {
          $('.form-error', form).textContent = error.message;
          submitButton.disabled = false;
        }
      });
    },
  );
}

function openNewDm() {
  const people = [...state.users.values()].filter((u) => u.id !== state.me.id);
  openModal(
    `<div class="modal-form">
      <header><h2>Direct message</h2><button type="button" class="icon-button" data-action="close-modal" aria-label="Close"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button></header>
      <input class="people-filter" placeholder="Find a coworker" aria-label="Find a coworker" autocomplete="off" />
      <ul class="member-list people-list">
        ${people
          .map(
            (u) => `<li data-name="${esc(u.name.toLowerCase())} ${esc(u.handle)}"><button class="member" data-dm-user="${esc(u.id)}">
              <span class="sidebar-avatar">${avatar(u, 'sm')}${presenceDot(u)}</span>
              <span><strong>${esc(u.name)}</strong><small>${esc(u.title)}</small></span>
            </button></li>`,
          )
          .join('')}
      </ul>
    </div>`,
    (modal) => {
      const filter = $('.people-filter', modal);
      filter.focus();
      filter.addEventListener('input', () => {
        const q = filter.value.trim().toLowerCase();
        for (const li of modal.querySelectorAll('.people-list li')) li.hidden = !li.dataset.name.includes(q);
      });
    },
  );
}

function confirmDelete(messageId) {
  openModal(
    `<div class="modal-form">
      <header><h2>Delete message</h2></header>
      <p class="muted">Are you sure you want to delete this message? This can't be undone.</p>
      <footer><button type="button" class="btn btn-ghost" data-action="close-modal">Cancel</button><button type="button" class="btn btn-danger" id="confirm-delete">Delete</button></footer>
    </div>`,
    (modal) => {
      const b = $('#confirm-delete', modal);
      b.focus();
      b.addEventListener('click', async () => {
        closeModal();
        await attempt(() => api.deleteMessage(messageId));
      });
    },
  );
}

// ---------- actions ----------

async function openChannel(id, { highlightId = null } = {}) {
  const c = channel(id);
  if (!c) return;
  if (state.currentId !== id) state.newDividerTs = c.unread > 0 ? findDividerTs(id, c.unread) : null;
  state.currentId = id;
  state.highlightId = highlightId;
  state.editingId = null;
  if (state.panel === 'details') renderPanel();
  renderSidebar();
  renderHeader();
  renderTyping();
  mountComposer($('#composer-wrap'), {
    id: 'main',
    placeholder: `Message ${channelLabel(c)}`,
    draftKey: id,
    onSend: (text) => send(id, text),
  }).focus();

  renderMessages({ scroll: 'bottom' });
  const list = await attempt(() => api.listMessages(id));
  if (!list || state.currentId !== id) return;
  state.messages.set(id, list);
  if (c.unread > 0 && state.newDividerTs === null) state.newDividerTs = findDividerTs(id, c.unread);
  renderMessages({ scroll: 'bottom' });
  if (highlightId) setTimeout(() => {
    if (state.highlightId === highlightId) {
      state.highlightId = null;
      renderMessages({ scroll: 'none' });
    }
  }, 2000);
  markRead(id);
}

function findDividerTs(id, unread) {
  const list = state.messages.get(id);
  if (!list) return null;
  const others = list.filter((m) => m.userId !== state.me.id);
  const firstUnread = others.at(-unread);
  return firstUnread ? firstUnread.ts - 1 : null;
}

async function markRead(id) {
  const c = channel(id);
  if (c) {
    c.unread = 0;
    c.mentions = 0;
  }
  renderSidebar();
  const summary = await attempt(() => api.markRead(id));
  if (summary) upsertChannel(summary);
}

function upsertChannel(summary) {
  const i = state.channels.findIndex((c) => c.id === summary.id);
  if (i === -1) state.channels.push(summary);
  else state.channels[i] = summary;
}

async function send(channelId, text, parentId = null) {
  try {
    const m = await api.sendMessage(channelId, text, parentId);
    addMessage({ ...m, replyCount: 0, replyUsers: [], lastReplyTs: null });
    if (!parentId && channelId === state.currentId) {
      state.newDividerTs = null;
      renderMessages({ scroll: 'bottom' });
    }
    return true;
  } catch (error) {
    toast(error.message);
    return false;
  }
}

function addMessage(m) {
  if (m.parentId) {
    if (state.thread?.parent.id === m.parentId && !state.thread.replies.some((r) => r.id === m.id)) {
      state.thread.replies.push(m);
      if (state.panel === 'thread') renderThread();
    }
    return;
  }
  const list = state.messages.get(m.channelId);
  if (list && !list.some((x) => x.id === m.id)) list.push(m);
}

function replaceMessage(m) {
  const list = state.messages.get(m.channelId);
  if (list) {
    const i = list.findIndex((x) => x.id === m.id);
    if (i !== -1) list[i] = m;
  }
  if (state.thread) {
    if (state.thread.parent.id === m.id) state.thread.parent = m;
    const i = state.thread.replies.findIndex((x) => x.id === m.id);
    if (i !== -1) state.thread.replies[i] = m;
  }
}

async function openThread(parentId) {
  state.panel = 'thread';
  if (state.thread?.parent.id !== parentId) state.thread = null;
  renderPanel();
  const t = await attempt(() => api.listThread(parentId));
  if (!t || state.panel !== 'thread') return;
  state.thread = t;
  renderPanel();
}

async function runSearch(query) {
  state.searchQuery = query.trim();
  if (!state.searchQuery) return;
  state.searchResults = (await attempt(() => api.search(state.searchQuery))) ?? [];
  state.panel = 'search';
  renderPanel();
}

function renderConversation() {
  renderMessages({ scroll: 'none' });
  if (state.panel === 'thread') renderThread();
}

function startEdit(id) {
  state.editingId = id;
  renderConversation();
  const input = document.querySelector(`[data-message-id="${CSS.escape(id)}"] .edit-input`);
  if (input) {
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
    input.scrollIntoView({ block: 'nearest' });
  }
}

function findMessage(id) {
  for (const list of state.messages.values()) {
    const m = list.find((x) => x.id === id);
    if (m) return m;
  }
  if (state.thread?.parent.id === id) return state.thread.parent;
  return state.thread?.replies.find((x) => x.id === id);
}

async function openDm(userId) {
  const dm = await attempt(() => api.openDm(userId));
  if (!dm) return;
  upsertChannel(dm);
  closeModal();
  if (state.panel === 'details') state.panel = null;
  renderPanel();
  openChannel(dm.id);
}

function switchChannel(delta) {
  const ordered = [
    ...(state.rail === 'dms' ? [] : state.channels.filter((c) => c.kind === 'channel').sort((a, b) => a.name.localeCompare(b.name))),
    ...state.channels.filter((c) => c.kind === 'dm').sort((a, b) => b.lastTs - a.lastTs),
  ];
  const i = ordered.findIndex((c) => c.id === state.currentId);
  const next = ordered[(i + delta + ordered.length) % ordered.length];
  if (next) openChannel(next.id);
}

// ---------- events ----------

function handleBackendEvent(event) {
  switch (event.type) {
    case 'message:new': {
      const m = event.message;
      clearTyping(m.parentId ? `${m.channelId}:${m.parentId}` : m.channelId, m.userId);
      addMessage(m);
      if (!m.parentId && m.channelId === state.currentId) {
        renderMessages();
        if (document.hasFocus()) markRead(m.channelId);
      }
      break;
    }
    case 'message:updated':
      replaceMessage(event.message);
      if (event.message.channelId === state.currentId && !event.message.parentId) renderMessages({ scroll: 'none' });
      if (state.panel === 'thread') renderThread();
      break;
    case 'message:deleted': {
      const list = state.messages.get(event.channelId);
      if (list) state.messages.set(event.channelId, list.filter((m) => m.id !== event.messageId));
      if (state.thread?.parent.id === event.messageId) {
        state.thread = null;
        state.panel = null;
        renderPanel();
      } else if (state.thread) {
        state.thread.replies = state.thread.replies.filter((m) => m.id !== event.messageId);
        if (state.panel === 'thread') renderThread();
      }
      if (event.channelId === state.currentId) renderMessages({ scroll: 'none' });
      break;
    }
    case 'channel:updated':
      upsertChannel(event.channel);
      if (event.channel.id === state.currentId && document.hasFocus()) {
        const c = channel(event.channel.id);
        c.unread = 0;
        c.mentions = 0;
      } else if (event.channel.mentions > 0 && state.panel === 'activity') {
        loadActivity();
      }
      renderSidebar();
      break;
    case 'typing':
      setTyping(event.parentId ? `${event.channelId}:${event.parentId}` : event.channelId, event.userId);
      break;
    case 'presence': {
      const u = state.users.get(event.userId);
      if (u) u.status = event.status;
      if (event.userId === state.me.id) state.me.status = event.status;
      renderSidebar();
      renderHeader();
      renderMe();
      if (state.panel === 'details') renderDetails();
      break;
    }
  }
}

function setTyping(key, userId) {
  if (!state.typing.has(key)) state.typing.set(key, new Map());
  const map = state.typing.get(key);
  clearTimeout(map.get(userId));
  map.set(userId, setTimeout(() => clearTyping(key, userId), 4000));
  renderTyping();
  if (state.panel === 'thread') renderThread();
}

function clearTyping(key, userId) {
  const map = state.typing.get(key);
  if (!map?.has(userId)) return;
  clearTimeout(map.get(userId));
  map.delete(userId);
  renderTyping();
  if (state.panel === 'thread') renderThread();
}

async function loadActivity() {
  const results = (await attempt(() => api.search(`@${state.me.handle}`))) ?? [];
  state.activity = results.filter((m) => m.userId !== state.me.id);
  if (state.panel === 'activity') renderActivity();
}

function setRail(rail) {
  state.rail = rail;
  for (const b of document.querySelectorAll('[data-rail]')) b.classList.toggle('active', b.dataset.rail === rail);
  if (rail === 'activity') {
    state.panel = 'activity';
    renderPanel();
    loadActivity();
  } else if (state.panel === 'activity') {
    state.panel = null;
    renderPanel();
  }
  renderSidebar();
}

document.addEventListener('click', async (e) => {
  const t = e.target;

  if (!t.closest('#popover') && !t.closest('[data-action="emoji-picker"]') && !t.closest('[data-action="composer-emoji"]') && !t.closest('#me-button')) {
    closePopover();
  }

  const sidebarItem = t.closest('.sidebar-item[data-channel-id]');
  if (sidebarItem) return openChannel(sidebarItem.dataset.channelId);

  const section = t.closest('[data-section]');
  if (section) {
    const key = section.dataset.section;
    if (state.collapsed.has(key)) state.collapsed.delete(key);
    else state.collapsed.add(key);
    return renderSidebar();
  }

  const rail = t.closest('[data-rail]');
  if (rail) return setRail(rail.dataset.rail);

  if (t.closest('#me-button')) {
    if (!$('#popover').classList.contains('hidden')) return closePopover();
    return openProfileMenu($('#me-button'));
  }
  if (t.closest('#new-channel-button')) return openCreateChannel();

  const jump = t.closest('[data-jump]');
  if (jump) {
    const parentId = jump.dataset.parentId;
    await openChannel(jump.dataset.channelId, { highlightId: parentId || jump.dataset.jump });
    if (parentId) openThread(parentId);
    return;
  }

  const dmUser = t.closest('[data-dm-user]');
  if (dmUser) return openDm(dmUser.dataset.dmUser);

  const channelLink = t.closest('.channel-link[data-channel-id]');
  if (channelLink) return openChannel(channelLink.dataset.channelId);

  const mentionLink = t.closest('.mention[data-user-id], .message-author[data-user-id]');
  if (mentionLink && mentionLink.dataset.userId !== state.me.id) return openDm(mentionLink.dataset.userId);

  const actionEl = t.closest('[data-action]');
  if (!actionEl) return;
  const action = actionEl.dataset.action;
  const messageEl = actionEl.closest('[data-message-id]');
  const messageId = messageEl?.dataset.messageId;

  switch (action) {
    case 'new-channel':
      return openCreateChannel();
    case 'new-dm':
      return openNewDm();
    case 'close-modal':
      return closeModal();
    case 'close-panel':
      state.panel = null;
      if (state.rail === 'activity') setRail('home');
      renderPanel();
      return renderHeader();
    case 'details':
      state.panel = state.panel === 'details' ? null : 'details';
      renderPanel();
      return renderHeader();
    case 'react': {
      const m = await attempt(() => api.toggleReaction(messageId, actionEl.dataset.emoji));
      if (m) replaceMessage(m);
      return;
    }
    case 'emoji-picker':
      return openEmojiPicker(actionEl, async (emoji) => {
        const m = await attempt(() => api.toggleReaction(messageId, emoji));
        if (m) replaceMessage(m);
      });
    case 'thread':
      return openThread(messageId);
    case 'edit':
      return startEdit(messageId);
    case 'cancel-edit':
      state.editingId = null;
      return renderConversation();
    case 'delete':
      return confirmDelete(messageId);
  }
});

document.addEventListener('submit', async (e) => {
  const form = e.target.closest('[data-action="save-edit"]');
  if (!form) return;
  e.preventDefault();
  const id = form.closest('[data-message-id]').dataset.messageId;
  const text = $('.edit-input', form).value;
  const original = findMessage(id);
  if (original && text.trim() === original.text) {
    state.editingId = null;
    return renderConversation();
  }
  const m = await attempt(() => api.editMessage(id, text));
  if (m) {
    state.editingId = null;
    renderConversation();
    $('#composer-wrap textarea')?.focus();
  }
});

document.addEventListener('keydown', (e) => {
  const edit = e.target.closest?.('.edit-input');
  if (edit) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      edit.form.requestSubmit();
    }
    if (e.key === 'Escape') {
      state.editingId = null;
      renderConversation();
      $('#composer-wrap textarea')?.focus();
    }
    return;
  }

  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    $('#search-input').focus();
    $('#search-input').select();
  } else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
    e.preventDefault();
    switchChannel(e.key === 'ArrowUp' ? -1 : 1);
  } else if (e.key === 'Escape') {
    if (!$('#popover').classList.contains('hidden')) return closePopover();
    if (!$('#modal').classList.contains('hidden')) return closeModal();
    if (state.panel) {
      state.panel = null;
      if (state.rail === 'activity') setRail('home');
      renderPanel();
      renderHeader();
    }
  }
});

$('#modal').addEventListener('mousedown', (e) => {
  if (e.target.id === 'modal') closeModal();
});

$('#search-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') runSearch(e.target.value);
  if (e.key === 'Escape') e.target.blur();
});

window.addEventListener('focus', () => {
  if (state.currentId && current()?.unread > 0) markRead(state.currentId);
});

// Keep the conversation pinned to the newest message when the layout resizes (e.g. a panel opens).
let pinnedToBottom = true;
$('#messages').addEventListener('scroll', (e) => {
  pinnedToBottom = isNearBottom(e.target);
});
new ResizeObserver(() => {
  if (pinnedToBottom && !state.highlightId) $('#messages').scrollTop = $('#messages').scrollHeight;
}).observe($('#messages'));

// Refresh relative timestamps.
setInterval(() => {
  if (state.currentId) renderMessages({ scroll: 'none' });
}, 60_000);

// ---------- boot ----------

(async function boot() {
  document.body.classList.add(`platform-${api.platform}`);
  if (api.platform !== 'darwin') $('.search kbd').textContent = 'Ctrl K';
  try {
    const data = await api.bootstrap();
    state.workspace = data.workspace;
    state.me = data.me;
    for (const u of data.users) state.users.set(u.id, u);
    state.channels = data.channels;
    state.theme = await api.getTheme();
    renderMe();
    api.onEvent(handleBackendEvent);
    await openChannel('c_general');
  } catch (error) {
    $('#messages').innerHTML = `<div class="empty">Could not connect to the workspace.<br />${esc(error.message)}</div>`;
  }
})();
