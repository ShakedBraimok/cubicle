// The extension's background script: keeps the list of chats in the extension's own storage
// on this computer, and opens the office when the toolbar button is clicked.
/* global importScripts, CubicleMerge */
importScripts('merge.js');

let queue = Promise.resolve(); // one write at a time, so two tabs can't undo each other
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!msg || msg.type !== 'seen' || !sender.tab || !sender.url) return;
  const origin = new URL(sender.url).origin;
  queue = queue.then(async () => {
    const { chats = {} } = await chrome.storage.local.get('chats');
    await chrome.storage.local.set({ chats: CubicleMerge.merge(chats, msg, origin, Date.now()) });
  }).catch((e) => console.warn('Cubicle could not save the chats it saw:', e));
});

async function openOffice() {
  const [tab] = await chrome.runtime.getContexts({ contextTypes: ['TAB'] });
  if (tab && tab.tabId >= 0) {
    await chrome.tabs.update(tab.tabId, { active: true });
    await chrome.windows.update(tab.windowId, { focused: true });
  } else await chrome.tabs.create({ url: chrome.runtime.getURL('office/index.html') });
}
chrome.action.onClicked.addListener(openOffice);
chrome.runtime.onInstalled.addListener((d) => { if (d.reason === 'install') openOffice(); });
