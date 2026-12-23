// Keeps the list of chats the extension has seen: {id: {id, tool, title, project, link, rank,
// isProject, seen_ms, updated_ms, status, beat_ms}}. Pure, so it can be tested without a browser.
(function (root) {
  const TOOLS = { 'https://chatgpt.com': 'ChatGPT', 'https://claude.ai': 'Claude', 'https://gemini.google.com': 'Gemini' };
  const MAX = 3000;
  const text = (v) => (typeof v === 'string' ? v.slice(0, 120) : '');

  /** `origin` is where the message came from, as the browser reports it; links must point there. */
  function merge(store, msg, origin, now) {
    const tool = TOOLS[origin], out = { ...store };
    if (!tool || !msg || !Array.isArray(msg.chats)) return out;
    msg.chats.slice(0, MAX).forEach((c, rank) => {
      if (!c || !/^[\w-]{8,80}$/.test(c.id) || !String(c.link).startsWith(origin + '/')) return;
      const old = out[c.id] || { id: c.id, tool, title: '', project: '', seen_ms: now, updated_ms: 0 };
      if (c.isProject === true) old.isProject = true;
      // Claude Code's cloud projects live on claude.ai too, but have their own look in the office.
      if (origin === 'https://claude.ai' && String(c.link).startsWith(origin + '/code/')) old.tool = 'Claude Code';
      out[c.id] = { ...old, title: text(c.title) || old.title, project: text(c.project) || old.project, link: String(c.link).slice(0, 400), rank, last_ms: now };
    });
    const o = msg.open && out[msg.open.id];
    if (o) {
      const status = msg.open.status === 'work' ? 'work' : 'done';
      if (o.status !== status) { o.status = status; o.updated_ms = now; }
      if (status === 'work') o.beat_ms = now;
    }
    const ids = Object.keys(out);
    if (ids.length > MAX) ids.sort((a, b) => out[a].last_ms - out[b].last_ms).slice(0, ids.length - MAX).forEach((id) => delete out[id]);
    return out;
  }
  root.CubicleMerge = { merge };
})(globalThis);
