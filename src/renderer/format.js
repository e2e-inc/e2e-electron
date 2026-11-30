// Small formatting helpers shared by the renderer.
window.fmt = (() => {
  const escape = (value) =>
    String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');

  // Slack-flavoured markup: ```block```, `code`, *bold*, _italic_, ~strike~, links, @mentions and #channels.
  function message(text, { users = [], channels = [], meHandle = '' } = {}) {
    const blocks = [];
    let html = escape(text).replace(/```([\s\S]+?)```/g, (_, code) => {
      blocks.push(`<pre class="code-block">${code.replace(/^\n/, '')}</pre>`);
      return `\u0000${blocks.length - 1}\u0000`;
    });
    const inline = [];
    html = html.replace(/`([^`\n]+)`/g, (_, code) => {
      inline.push(`<code>${code}</code>`);
      return `\u0001${inline.length - 1}\u0001`;
    });
    html = html
      .replace(/(https?:\/\/[^\s<]+[^\s<.,:;!?)\]'"])/g, '<a href="$1" target="_blank" rel="noreferrer">$1</a>')
      .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, '$1<strong>$2</strong>')
      .replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?:;]|$)/g, '$1<em>$2</em>')
      .replace(/(^|[\s(])~([^~\n]+)~(?=[\s).,!?:;]|$)/g, '$1<del>$2</del>')
      .replace(/(^|\s)@([a-z0-9_.-]+)/gi, (match, lead, handle) => {
        const user = users.find((u) => u.handle.toLowerCase() === handle.toLowerCase());
        if (!user) return match;
        const self = user.handle === meHandle ? ' mention-self' : '';
        return `${lead}<span class="mention${self}" data-user-id="${user.id}">@${escape(user.handle)}</span>`;
      })
      .replace(/(^|\s)#([a-z0-9_-]+)/gi, (match, lead, name) => {
        const channel = channels.find((c) => c.kind === 'channel' && c.name === name.toLowerCase());
        if (!channel) return match;
        return `${lead}<span class="channel-link" data-channel-id="${channel.id}">#${escape(channel.name)}</span>`;
      })
      .replace(/\n/g, '<br />');
    html = html.replace(/\u0001(\d+)\u0001/g, (_, i) => inline[i]);
    html = html.replace(/\u0000(\d+)\u0000/g, (_, i) => blocks[i]);
    return html;
  }

  const time = (ts) => new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  function day(ts) {
    const d = new Date(ts);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return 'Today';
    if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
  }

  function relative(ts) {
    const diff = Date.now() - ts;
    if (diff < 60_000) return 'just now';
    if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
    if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
    return day(ts);
  }

  const initials = (name) =>
    String(name)
      .split(/\s+/)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

  return { escape, message, time, day, relative, initials };
})();
