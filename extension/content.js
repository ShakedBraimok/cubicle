// Runs on ChatGPT, Claude and Gemini. Watches the page and tells the extension's own background
// script what read.js found, only when it changed. It never contacts any server.
(function () {
  const BEAT = 30000; // while an answer is being written, say so again this often
  let last = '', sentAt = 0, timer = 0;

  function look() {
    timer = 0;
    const found = globalThis.CubicleRead.read(document, location);
    const key = JSON.stringify(found), busy = found.open && found.open.status === 'work';
    if (!found.chats.length || (key === last && !(busy && Date.now() - sentAt >= BEAT))) return;
    last = key; sentAt = Date.now();
    try {
      chrome.runtime.sendMessage({ type: 'seen', ...found }).catch(() => { last = ''; });
    } catch (e) { stop(); } // the extension was updated or removed; this copy is done
  }
  const soon = () => { if (!timer) timer = setTimeout(look, 1000); };

  // Sites load the list late and move between chats without a page load, so watch instead of reading once.
  const watch = new MutationObserver(soon);
  watch.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-is-streaming', 'data-testid', 'href'] });
  const beat = setInterval(soon, BEAT);
  function stop() { watch.disconnect(); clearInterval(beat); clearTimeout(timer); }
  soon();
})();
