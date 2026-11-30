// In-memory mock of the Slack backend. Everything lives in the main process and
// reaches the renderer over IPC, so the UI behaves as if it talked to a server.
import { EventEmitter } from 'node:events';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// Seeded PRNG so simulated activity is reproducible between runs.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Avatars are Unsplash stock photos, bundled in src/renderer/assets/avatars.
const USERS = [
  { id: 'u_me', name: 'Kacper', handle: 'kacper', avatar: 'assets/avatars/kacper.jpg', title: 'Developer Relations', color: '#F05D5E', status: 'online' },
  { id: 'u_ada', name: 'Ada Lovelace', handle: 'ada', avatar: 'assets/avatars/ada.jpg', title: 'Engineering Lead', color: '#2E6171', status: 'online' },
  { id: 'u_linus', name: 'Linus Park', handle: 'linus', avatar: 'assets/avatars/linus.jpg', title: 'Backend Engineer', color: '#8E7DBE', status: 'away' },
  { id: 'u_grace', name: 'Grace Kim', handle: 'grace', avatar: 'assets/avatars/grace.jpg', title: 'Product Designer', color: '#E9B44C', status: 'online' },
  { id: 'u_alan', name: 'Alan Torres', handle: 'alan', avatar: 'assets/avatars/alan.jpg', title: 'QA Engineer', color: '#4ECDC4', status: 'offline' },
  { id: 'u_margaret', name: 'Margaret Hamilton', handle: 'margaret', avatar: 'assets/avatars/margaret.jpg', title: 'VP Engineering', color: '#C06C84', status: 'online' },
];

const REPLIES = [
  'Sounds good to me 👍',
  'Nice, let me take a look.',
  'Can we sync on this after standup?',
  'Agreed. I will open a ticket for it.',
  'Haha, classic 😄',
  'Just pushed a fix, mind giving it a spin?',
  'Interesting. Do we have numbers on that?',
  'On it!',
  'Love this 🔥',
  'I think the tests cover that case already.',
  'Let me check with the team and get back to you.',
  'Shipping it 🚀',
];

const AMBIENT = [
  { channel: 'c_random', user: 'u_grace', text: 'Anyone up for coffee? ☕' },
  { channel: 'c_engineering', user: 'u_linus', text: 'Heads up: deploying the API to staging in 10 minutes.' },
  { channel: 'c_design', user: 'u_grace', text: 'New mockups for the onboarding flow are in Figma.' },
  { channel: 'c_general', user: 'u_margaret', text: 'Reminder: all-hands is tomorrow at 4pm.' },
  { channel: 'd_ada', user: 'u_ada', text: 'Got a sec to review my PR?' },
  { channel: 'c_engineering', user: 'u_alan', text: 'Nightly e2e run is green across all targets ✅' },
];

function seed() {
  const now = Date.now();
  const at = (offset) => now - offset;

  const channels = [
    { id: 'c_general', kind: 'channel', name: 'general', topic: 'Company-wide announcements and work-based matters', members: USERS.map((u) => u.id), isPrivate: false },
    { id: 'c_random', kind: 'channel', name: 'random', topic: 'Non-work banter and water cooler conversation', members: USERS.map((u) => u.id), isPrivate: false },
    { id: 'c_engineering', kind: 'channel', name: 'engineering', topic: 'Builds, deploys and code reviews', members: ['u_me', 'u_ada', 'u_linus', 'u_alan', 'u_margaret'], isPrivate: false },
    { id: 'c_design', kind: 'channel', name: 'design', topic: 'Pixels, prototypes and feedback', members: ['u_me', 'u_grace', 'u_ada'], isPrivate: false },
    { id: 'c_launch', kind: 'channel', name: 'launch-week', topic: 'Everything shipping this week 🚀', members: ['u_me', 'u_ada', 'u_margaret', 'u_grace'], isPrivate: true },
    { id: 'd_ada', kind: 'dm', name: 'Ada Lovelace', userId: 'u_ada', members: ['u_me', 'u_ada'] },
    { id: 'd_grace', kind: 'dm', name: 'Grace Kim', userId: 'u_grace', members: ['u_me', 'u_grace'] },
    { id: 'd_linus', kind: 'dm', name: 'Linus Park', userId: 'u_linus', members: ['u_me', 'u_linus'] },
  ];

  let n = 0;
  const msg = (channelId, userId, text, offset, extra = {}) => ({
    id: `m_${++n}`,
    channelId,
    userId,
    text,
    ts: at(offset),
    reactions: {},
    parentId: null,
    ...extra,
  });

  const messages = [
    msg('c_general', 'u_margaret', 'Welcome to the new workspace, everyone! 🎉', 3 * DAY, { reactions: { '🎉': ['u_ada', 'u_grace', 'u_linus'], '❤️': ['u_alan'] } }),
    msg('c_general', 'u_ada', 'Glad to be here. Please keep threads tidy 🙏', 3 * DAY - 5 * MINUTE),
    msg('c_general', 'u_grace', 'The new brand colors are live: *coral* and *deep teal*.', DAY + 2 * HOUR, { reactions: { '😍': ['u_me', 'u_margaret'] } }),
    msg('c_general', 'u_margaret', 'Q4 planning doc is ready for comments. Ping me with questions.', 3 * HOUR),
    msg('c_general', 'u_linus', 'Office wifi is back up, sorry about that.', 40 * MINUTE),

    msg('c_random', 'u_alan', 'Who keeps leaving the kettle on?', 2 * DAY),
    msg('c_random', 'u_grace', 'Not me 👀', 2 * DAY - 2 * MINUTE, { reactions: { '😂': ['u_alan', 'u_linus'] } }),
    msg('c_random', 'u_linus', 'Friday lunch: tacos or ramen?', 2 * HOUR),

    msg('c_engineering', 'u_ada', 'Kicking off the Electron support work today. Spec is in `docs/electron.md`.', DAY + 5 * HOUR),
    msg('c_engineering', 'u_linus', 'I can take the IPC bridge piece.', DAY + 4 * HOUR),
    msg('c_engineering', 'u_linus', 'Staging deploy finished, all checks green ✅', 6 * HOUR),
    msg('c_engineering', 'u_alan', 'Flaky test in `checkout.e2e.ts` again. Looking into it.', 5 * HOUR),
    msg('c_engineering', 'u_margaret', 'Great progress this week, team. Keep it up!', 90 * MINUTE, { reactions: { '🚀': ['u_ada', 'u_linus', 'u_alan'] } }),

    msg('c_design', 'u_grace', 'Dark mode explorations are up. Feedback welcome!', 6 * HOUR),
    msg('c_design', 'u_ada', 'The contrast on the sidebar looks great.', 5 * HOUR),

    msg('c_launch', 'u_margaret', 'Launch checklist is pinned. Let us make this the smoothest one yet.', 7 * HOUR),
    msg('c_launch', 'u_me', 'Demo video is recorded, editing now 🎬', 4 * HOUR),
    msg('c_launch', 'u_margaret', '@kacper can you share the final cut in #general once it is ready?', 2 * HOUR),

    msg('d_ada', 'u_ada', 'Hey! Are you joining the design review later?', 50 * MINUTE),
    msg('d_grace', 'u_me', 'Thanks for the icons, they look awesome!', DAY),
    msg('d_grace', 'u_grace', 'Anytime 😊', DAY - 3 * MINUTE),
    msg('d_linus', 'u_linus', 'Can you double-check the release notes?', 3 * HOUR),
  ];

  // A thread on the Electron spec message.
  const spec = messages.find((m) => m.text.startsWith('Kicking off the Electron'));
  messages.push(
    msg('c_engineering', 'u_margaret', 'Love it. What is the target date?', DAY + 5 * HOUR - 8 * MINUTE, { parentId: spec.id }),
    msg('c_engineering', 'u_ada', 'End of next week if all goes well.', DAY + 5 * HOUR - 10 * MINUTE, { parentId: spec.id }),
  );

  const lastRead = {
    c_general: at(4 * HOUR),
    c_random: at(3 * DAY),
    c_engineering: at(2 * HOUR),
    c_design: now,
    c_launch: at(3 * HOUR),
    d_ada: at(DAY),
    d_grace: now,
    d_linus: at(DAY),
  };

  return { channels, messages, lastRead, nextId: n };
}

export class MockBackend extends EventEmitter {
  constructor({ autoReply = true, ambient = true, latency = 120, randomSeed = 42 } = {}) {
    super();
    this.random = mulberry32(randomSeed);
    this.autoReply = autoReply;
    this.ambient = ambient;
    this.latency = latency;
    this.users = USERS.map((u) => ({ ...u }));
    const state = seed();
    this.channels = state.channels;
    this.messages = state.messages;
    this.lastRead = state.lastRead;
    this.nextId = state.nextId;
    this.ambientIndex = 0;
    this.timers = new Set();
  }

  start() {
    if (this.ambient) {
      const tick = () => {
        this.later(() => {
          const next = AMBIENT[this.ambientIndex++ % AMBIENT.length];
          this.postAs(next.user, next.channel, next.text);
          tick();
        }, 25000 + this.random() * 20000);
      };
      tick();
      this.later(() => this.shufflePresence(), 15000);
    }
  }

  stop() {
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
  }

  later(fn, ms) {
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, ms);
    this.timers.add(t);
  }

  // Simulate network latency for every request.
  async handle(method, args) {
    await new Promise((r) => setTimeout(r, this.latency * (0.5 + this.random())));
    const fn = this.api[method];
    if (!fn) throw new Error(`Unknown API method: ${method}`);
    return structuredClone(fn.apply(this, args));
  }

  get api() {
    return {
      bootstrap: this.bootstrap,
      listMessages: this.listMessages,
      listThread: this.listThread,
      sendMessage: this.sendMessage,
      editMessage: this.editMessage,
      deleteMessage: this.deleteMessage,
      toggleReaction: this.toggleReaction,
      markRead: this.markRead,
      createChannel: this.createChannel,
      openDm: this.openDm,
      search: this.search,
      setStatus: this.setStatus,
    };
  }

  me() {
    return this.users.find((u) => u.id === 'u_me');
  }

  visibleChannels() {
    return this.channels.filter((c) => c.members.includes('u_me'));
  }

  summarize(channel) {
    const top = this.messages.filter((m) => m.channelId === channel.id && !m.parentId);
    const last = top.at(-1);
    const read = this.lastRead[channel.id] ?? 0;
    const unread = top.filter((m) => m.ts > read && m.userId !== 'u_me');
    const mentions = unread.filter((m) => m.text.includes('@kacper') || channel.kind === 'dm');
    return { ...channel, unread: unread.length, mentions: mentions.length, lastTs: last?.ts ?? 0 };
  }

  withMeta(m) {
    const replies = this.messages.filter((r) => r.parentId === m.id);
    return {
      ...m,
      replyCount: replies.length,
      replyUsers: [...new Set(replies.map((r) => r.userId))],
      lastReplyTs: replies.at(-1)?.ts ?? null,
    };
  }

  bootstrap() {
    return {
      workspace: { id: 'w_e2e', name: 'e2e inc' },
      me: this.me(),
      users: this.users,
      channels: this.visibleChannels().map((c) => this.summarize(c)),
    };
  }

  listMessages(channelId) {
    this.assertChannel(channelId);
    return this.messages.filter((m) => m.channelId === channelId && !m.parentId).map((m) => this.withMeta(m));
  }

  listThread(parentId) {
    const parent = this.messages.find((m) => m.id === parentId);
    if (!parent) throw new Error('Message not found');
    return {
      parent: this.withMeta(parent),
      replies: this.messages.filter((m) => m.parentId === parentId),
    };
  }

  sendMessage(channelId, text, parentId = null) {
    const channel = this.assertChannel(channelId);
    const clean = String(text ?? '').trim();
    if (!clean) throw new Error('Message cannot be empty');
    if (clean.length > 4000) throw new Error('Message is too long');
    const message = this.insert({ channelId, userId: 'u_me', text: clean, parentId });
    this.lastRead[channelId] = message.ts;
    if (this.autoReply) this.scheduleReply(channel, message);
    return message;
  }

  editMessage(messageId, text) {
    const m = this.ownMessage(messageId);
    const clean = String(text ?? '').trim();
    if (!clean) throw new Error('Message cannot be empty');
    m.text = clean;
    m.editedTs = Date.now();
    this.emit('event', { type: 'message:updated', message: this.withMeta(m) });
    return m;
  }

  deleteMessage(messageId) {
    const m = this.ownMessage(messageId);
    this.messages = this.messages.filter((x) => x.id !== m.id && x.parentId !== m.id);
    this.emit('event', { type: 'message:deleted', messageId: m.id, channelId: m.channelId, parentId: m.parentId });
    return { ok: true };
  }

  toggleReaction(messageId, emoji) {
    const m = this.messages.find((x) => x.id === messageId);
    if (!m) throw new Error('Message not found');
    const users = m.reactions[emoji] ?? [];
    m.reactions[emoji] = users.includes('u_me') ? users.filter((u) => u !== 'u_me') : [...users, 'u_me'];
    if (m.reactions[emoji].length === 0) delete m.reactions[emoji];
    this.emit('event', { type: 'message:updated', message: this.withMeta(m) });
    return this.withMeta(m);
  }

  markRead(channelId) {
    this.assertChannel(channelId);
    this.lastRead[channelId] = Date.now();
    return this.summarize(this.channels.find((c) => c.id === channelId));
  }

  createChannel(name, topic = '', isPrivate = false) {
    const slug = String(name ?? '')
      .trim()
      .toLowerCase()
      .replace(/^#/, '')
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (!slug) throw new Error('Channel name is required');
    if (slug.length > 80) throw new Error('Channel name is too long');
    if (this.channels.some((c) => c.kind === 'channel' && c.name === slug)) {
      throw new Error(`A channel named #${slug} already exists`);
    }
    const channel = {
      id: `c_${slug}_${Date.now().toString(36)}`,
      kind: 'channel',
      name: slug,
      topic: String(topic ?? '').trim(),
      members: ['u_me'],
      isPrivate: Boolean(isPrivate),
    };
    this.channels.push(channel);
    this.lastRead[channel.id] = Date.now();
    return this.summarize(channel);
  }

  openDm(userId) {
    const user = this.users.find((u) => u.id === userId);
    if (!user) throw new Error('User not found');
    let dm = this.channels.find((c) => c.kind === 'dm' && c.userId === userId);
    if (!dm) {
      dm = { id: `d_${user.handle}`, kind: 'dm', name: user.name, userId, members: ['u_me', userId] };
      this.channels.push(dm);
      this.lastRead[dm.id] = Date.now();
    }
    return this.summarize(dm);
  }

  search(query) {
    const q = String(query ?? '').trim().toLowerCase();
    if (!q) return [];
    const visible = new Set(this.visibleChannels().map((c) => c.id));
    return this.messages
      .filter((m) => visible.has(m.channelId) && m.text.toLowerCase().includes(q))
      .sort((a, b) => b.ts - a.ts)
      .slice(0, 50);
  }

  setStatus(status) {
    if (!['online', 'away'].includes(status)) throw new Error('Invalid status');
    this.me().status = status;
    this.emit('event', { type: 'presence', userId: 'u_me', status });
    return this.me();
  }

  // Internals

  assertChannel(channelId) {
    const channel = this.channels.find((c) => c.id === channelId);
    if (!channel || !channel.members.includes('u_me')) throw new Error('Channel not found');
    return channel;
  }

  ownMessage(messageId) {
    const m = this.messages.find((x) => x.id === messageId);
    if (!m) throw new Error('Message not found');
    if (m.userId !== 'u_me') throw new Error('You can only change your own messages');
    return m;
  }

  insert({ channelId, userId, text, parentId }) {
    const message = { id: `m_${++this.nextId}`, channelId, userId, text, ts: Date.now(), reactions: {}, parentId };
    this.messages.push(message);
    this.emit('event', { type: 'message:new', message: this.withMeta(message) });
    if (parentId) {
      const parent = this.messages.find((m) => m.id === parentId);
      if (parent) this.emit('event', { type: 'message:updated', message: this.withMeta(parent) });
    }
    const channel = this.channels.find((c) => c.id === channelId);
    this.emit('event', { type: 'channel:updated', channel: this.summarize(channel) });
    return message;
  }

  postAs(userId, channelId, text, parentId = null) {
    const channel = this.channels.find((c) => c.id === channelId);
    if (!channel) return;
    this.insert({ channelId, userId, text, parentId });
  }

  scheduleReply(channel, message) {
    const others = channel.members.filter((id) => id !== 'u_me' && this.users.find((u) => u.id === id)?.status !== 'offline');
    if (others.length === 0) return;
    // DMs always get a reply; channels only sometimes.
    if (channel.kind !== 'dm' && this.random() > 0.6) return;
    const userId = channel.kind === 'dm' ? channel.userId : others[Math.floor(this.random() * others.length)];
    const text = REPLIES[Math.floor(this.random() * REPLIES.length)];
    this.later(() => {
      this.emit('event', { type: 'typing', channelId: channel.id, parentId: message.parentId, userId });
      this.later(() => this.postAs(userId, channel.id, text, message.parentId), 1200 + this.random() * 1200);
    }, 500 + this.random() * 600);
  }

  shufflePresence() {
    const candidates = this.users.filter((u) => u.id !== 'u_me');
    const user = candidates[Math.floor(this.random() * candidates.length)];
    user.status = user.status === 'online' ? 'away' : 'online';
    this.emit('event', { type: 'presence', userId: user.id, status: user.status });
    this.later(() => this.shufflePresence(), 20000 + this.random() * 20000);
  }
}
