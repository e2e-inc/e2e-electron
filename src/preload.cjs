const { contextBridge, ipcRenderer } = require('electron');

async function call(method, ...args) {
  const res = await ipcRenderer.invoke('api', method, args);
  if (!res.ok) throw new Error(res.error);
  return res.data;
}

contextBridge.exposeInMainWorld('api', {
  platform: process.platform,
  bootstrap: () => call('bootstrap'),
  listMessages: (channelId) => call('listMessages', channelId),
  listThread: (parentId) => call('listThread', parentId),
  sendMessage: (channelId, text, parentId) => call('sendMessage', channelId, text, parentId ?? null),
  editMessage: (messageId, text) => call('editMessage', messageId, text),
  deleteMessage: (messageId) => call('deleteMessage', messageId),
  toggleReaction: (messageId, emoji) => call('toggleReaction', messageId, emoji),
  markRead: (channelId) => call('markRead', channelId),
  createChannel: (name, topic, isPrivate) => call('createChannel', name, topic, isPrivate),
  openDm: (userId) => call('openDm', userId),
  search: (query) => call('search', query),
  setStatus: (status) => call('setStatus', status),
  getTheme: () => ipcRenderer.invoke('theme:get'),
  setTheme: (theme) => ipcRenderer.invoke('theme:set', theme),
  onEvent: (listener) => {
    const handler = (_event, payload) => listener(payload);
    ipcRenderer.on('backend-event', handler);
    return () => ipcRenderer.removeListener('backend-event', handler);
  },
});
