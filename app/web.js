// Chats the browser extension saw on ChatGPT, Claude and Gemini, and the search over every chat.
// Pure functions, like plan.js. The extension keeps {id: chat} (see extension/merge.js).
(function (root) {
  const OA = root.OA || (root.OA = {});
  const STALE = 3 * 60000; // no word from a "working" chat for this long: its tab was closed

  /** The id a chat or a project has on its own site, from its link, or '' for links we don't know. */
  OA.chatIdOf = function (link) {
    const p = /^https:\/\/(?:chatgpt\.com\/g\/(g-p-[0-9a-f]+)(?:-[\w-]+)?\/project|claude\.ai\/(?:cowork\/|code\/)?project\/([\w-]{8,80}))/.exec(link || '');
    if (p) return p[1] || p[2];
    const m = /^https:\/\/(?:chatgpt\.com\/(?:g\/[\w-]+\/)?c|claude\.ai\/chat|gemini\.google\.com\/(?:u\/\d+\/)?(?:app|gem\/[\w-]+))\/([\w-]{8,80})/.exec(link || '');
    return m ? m[1] : '';
  };

  /** The extension's list as plan entries, newest first, then in the order the sites show them. */
  OA.webList = function (store, now) {
    return Object.values(store || {}).map((c) => ({
      tool: c.tool, id: c.id, title: c.title || 'Untitled chat', project: c.project || c.tool + ' chats', link: c.link,
      updated_ms: c.updated_ms || 0, arrived_ms: c.isProject ? c.seen_ms || 0 : 0, isProject: !!c.isProject, rank: c.rank || 0, followed: !!c.status,
      status: c.status === 'work' && now - (c.beat_ms || 0) < STALE ? 'work' : 'done',
    })).sort((a, b) => b.isProject - a.isProject || b.updated_ms - a.updated_ms || a.rank - b.rank);
  };

  /**
   * Bots whose chat the extension follows get its status when it changes there. In between, the
   * status stays whatever the user set. A name the user didn't touch follows the chat's title.
   * A bot in its tool's shared room moves to its project's room once the project is known; after
   * that it stays wherever the user puts it.
   * Returns how many changed.
   */
  OA.refreshFromWeb = function (state, list) {
    const byId = new Map((list || []).map((c) => [c.id, c]));
    let changed = 0;
    for (const b of state.bots || []) {
      const c = !b.session && byId.get(b.chat || OA.chatIdOf(b.link));
      if (!c) continue;
      if (b.webName && b.name === b.webName && c.title !== b.webName && c.title !== 'Untitled chat') { b.name = b.webName = c.title; changed++; }
      const shared = c.tool + ' chats', to = c.project !== shared && c.project !== b.webProject && OA.roomFor(state, c.project);
      if (to && b.room === OA.roomId(shared) && to.id !== b.room) { b.room = to.id; b.webProject = c.project; changed++; }
      if (!c.followed || c.status === b.webStatus) continue;
      // The first time a chat is seen idle says nothing new, so the user's own status stays.
      if (b.webStatus || c.status === 'work') { b.status = c.status; b.updated = new Date(c.updated_ms).toISOString(); }
      if (!b.updated && c.updated_ms) b.updated = new Date(c.updated_ms).toISOString();
      b.webStatus = c.status; changed++;
    }
    return changed;
  };

  /** Does every word of the search appear in one of these texts? */
  OA.matches = function (q, texts) {
    const hay = texts.filter(Boolean).join(' ').toLowerCase();
    return String(q || '').toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
  };

  /**
   * Chats and local sessions that match the search but have no bot in the office. `hits` holds
   * the ids whose conversation matched (desktop).
   */
  OA.chatsWithoutBot = function (q, state, list, hits) {
    const known = new Set((state.bots || []).map((b) => b.session || b.chat || OA.chatIdOf(b.link)).filter(Boolean));
    return (list || []).filter((c) => !known.has(c.id) && ((hits && hits.has(c.id)) || OA.matches(q, [c.title, c.project, c.tool])));
  };
})(typeof window !== 'undefined' ? window : globalThis);
