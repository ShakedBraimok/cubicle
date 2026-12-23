// Building an office from local sessions (desktop app only).
// Pure functions: given the sessions the desktop shell found and the current
// office, propose rooms and bots, then turn an accepted plan into office changes.
(function (root) {
  const OA = root.OA || (root.OA = {});
  const ROOM_COLORS = ['#3a7bd5', '#e39a24', '#e2574f', '#21998e', '#7a5af5', '#d9539a', '#5c8f2f', '#3b3f4e'];
  const THEMES = ['factory', 'studio', 'class', 'lounge'];
  const SHAPES = ['blob', 'box', 'tall', 'round'];
  const EYES = ['dot', 'happy', 'wide', 'visor'];

  // The room built for a project keeps its id when the user renames it, so later chats still find it.
  const roomId = (key) => 'r_' + hash(key).toString(36);
  // A small stable number from a string, so the same session always gets the same look.
  function hash(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); }

  OA.roomId = roomId;
  const roomFor = OA.roomFor = (state, key) => (state.rooms || []).find((r) => r.name.toLowerCase() === key.toLowerCase()) || (state.rooms || []).find((r) => r.id === roomId(key));

  /**
   * sessions: [{tool, id, title, cwd, project, updated_ms, status, resume}], or chats from an
   * export (imports.js), which carry a link instead of a resume command.
   * state: the office (rooms, bots)
   * perRoom: newest sessions kept per project
   * Returns {rooms: [{key, name, existing, total, sessions: [...]}]}, biggest projects first.
   * Sessions already in the office (same session id) are left out.
   */
  OA.buildPlan = function (sessions, state, perRoom) {
    const max = Math.max(1, perRoom || 6);
    const known = new Set((state.bots || []).flatMap((b) => [b.session, b.chat, OA.chatIdOf(b.link)]).filter(Boolean));
    const groups = new Map();
    for (const s of sessions || []) {
      if (!s || !s.id || known.has(s.id)) continue;
      const key = (s.project || 'Unsorted').trim() || 'Unsorted';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(s);
    }
    const rooms = [...groups.entries()].map(([key, list]) => {
      // A project's own entry always has a place in its room.
      list.sort((a, b) => !!b.isProject - !!a.isProject || (b.updated_ms || 0) - (a.updated_ms || 0));
      const existing = roomFor(state, key);
      return { key, name: existing ? existing.name : key, existing: existing ? existing.id : null, total: list.length, sessions: list.slice(0, max) };
    });
    rooms.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
    return { rooms };
  };

  /**
   * Turns the rooms the user ticked into actions the app already knows
   * (add_room, add_bot). `pick` is the set of room keys to build.
   */
  OA.planActions = function (plan, pick, state) {
    const actions = [];
    let n = (state.rooms || []).length;
    for (const r of plan.rooms) {
      if (!pick.has(r.key)) continue;
      let room = r.existing;
      if (!room) {
        room = roomId(r.key);
        actions.push({ type: 'add_room', id: room, name: r.name, color: ROOM_COLORS[n % ROOM_COLORS.length], theme: THEMES[n % THEMES.length] });
        n++;
      }
      for (const s of r.sessions) {
        const h = hash(s.id);
        actions.push({
          type: 'add_bot', room, name: s.title || 'Untitled session', status: statusOf(s),
          kind: s.tool, note: s.isProject ? 'Opens the project.' : s.cwd || '', ...(s.usage ? { usage: s.usage } : {}),
          // A chat from an export opens by its link and its status stays the user's; a local session is followed.
          ...(s.link ? { chat: s.id, link: s.link, ...('followed' in s ? { web: s.followed ? statusOf(s) : '' } : {}) } : { session: s.id, resume: s.resume || '' }),
          // Chats only seen in a site's sidebar have no time.
          updated: 'followed' in s && !s.updated_ms ? '' : new Date(s.updated_ms || Date.now()).toISOString(),
          look: { shape: SHAPES[h % 4], eyes: EYES[(h >> 3) % 4] },
        });
      }
    }
    return actions;
  };

  /**
   * New sessions (desktop) or opened chats (extension) since the office last looked. A session from a project that already
   * has a room joins it by itself; one from a new project waits at the door until the user lets
   * it in. Sessions whose bot the user deleted (state.gone) never come back by themselves.
   * Returns {join: [add_bot actions], door: [sessions]}.
   */
  OA.arrivals = function (sessions, state) {
    const since = state.autoSince || 0;
    const known = new Set((state.bots || []).flatMap((b) => [b.session, b.chat, OA.chatIdOf(b.link)]).filter(Boolean));
    const gone = new Set(state.gone || []);
    const join = [], door = [];
    const fresh = (sessions || []).filter((s) => s && s.id && !known.has(s.id) && !gone.has(s.id) && Math.max(s.updated_ms || 0, s.arrived_ms || 0) > since);
    const byRoom = new Map();
    for (const s of fresh) {
      const r = roomFor(state, (s.project || 'Unsorted').trim() || 'Unsorted');
      if (!r) { door.push(s); continue; }
      if (!byRoom.has(r.id)) byRoom.set(r.id, []);
      byRoom.get(r.id).push(s);
    }
    if (byRoom.size) {
      const plan = { rooms: [...byRoom].map(([id, list]) => ({ key: id, name: id, existing: id, total: list.length, sessions: list })) };
      join.push(...OA.planActions(plan, new Set(byRoom.keys()), state));
    }
    return { join, door };
  };

  /** The session file decides the status: the user never sets it for these bots. */
  function statusOf(s) { return ['work', 'wait', 'done'].includes(s.status) ? s.status : 'done'; }

  /** Bots linked to a local session get its latest status and time. Returns how many changed. */
  OA.refreshFromSessions = function (state, sessions) {
    const byId = new Map((sessions || []).map((s) => [s.id, s]));
    let changed = 0;
    for (const b of state.bots || []) {
      const s = b.session && byId.get(b.session);
      if (!s) continue;
      const status = statusOf(s);
      const updated = new Date(s.updated_ms).toISOString();
      if (status !== b.status || updated !== b.updated) { b.status = status; b.updated = updated; changed++; }
      if (s.usage && JSON.stringify(s.usage) !== JSON.stringify(b.usage || {})) { b.usage = s.usage; changed++; }
    }
    return changed;
  };

  /** "2026-12": the month token totals are kept under (UTC, as in the session files). */
  OA.monthOf = (d) => new Date(d).toISOString().slice(0, 7);

  /** 950, 12.4K, 3.1M: a short token count. */
  OA.fmtTokens = function (n) {
    if (n < 1000) return String(n);
    const [d, u] = n < 1e6 ? [1e3, 'K'] : n < 1e9 ? [1e6, 'M'] : [1e9, 'B'];
    const x = n / d;
    return (x < 10 ? x.toFixed(1).replace(/\.0$/, '') : Math.round(x)) + u;
  };

  /**
   * Tokens used in one month, from the usage the desktop shell read for each session bot.
   * Returns {total, rooms: [{id, name, n}], tools: [{name, n}], bots: [{id, name, n}]}, biggest first.
   */
  OA.usageReport = function (state, month) {
    const rooms = new Map(), tools = new Map(), bots = [];
    let total = 0;
    for (const b of state.bots || []) {
      const n = (b.usage && b.usage[month]) || 0;
      if (!n) continue;
      total += n;
      bots.push({ id: b.id, name: b.name, n });
      rooms.set(b.room, (rooms.get(b.room) || 0) + n);
      const tool = b.kind || 'Other';
      tools.set(tool, (tools.get(tool) || 0) + n);
    }
    const big = (a, b) => b.n - a.n;
    return {
      total,
      rooms: [...rooms].map(([id, n]) => ({ id, name: ((state.rooms || []).find((r) => r.id === id) || { name: 'No room' }).name, n })).sort(big),
      tools: [...tools].map(([name, n]) => ({ name, n })).sort(big),
      bots: bots.sort(big),
    };
  };

  // Bots read from local sessions that have just turned to "Needs you". `before` maps bot id to its old status.
  OA.turnedToWait = function (before, bots) {
    return (bots || []).filter((b) => b.session && b.status === 'wait' && before[b.id] && before[b.id] !== 'wait');
  };
})(typeof window !== 'undefined' ? window : globalThis);
