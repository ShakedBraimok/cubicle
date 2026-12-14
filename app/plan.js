// Building an office from local sessions (desktop app only).
// Pure functions: given the sessions the desktop shell found and the current
// office, propose rooms and bots, then turn an accepted plan into office changes.
(function (root) {
  const OA = root.OA || (root.OA = {});
  const ROOM_COLORS = ['#3a7bd5', '#e39a24', '#e2574f', '#21998e', '#7a5af5', '#d9539a', '#5c8f2f', '#3b3f4e'];
  const THEMES = ['factory', 'studio', 'class', 'lounge'];
  const SHAPES = ['blob', 'box', 'tall', 'round'];
  const EYES = ['dot', 'happy', 'wide', 'visor'];

  // A small stable number from a string, so the same session always gets the same look.
  function hash(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); }

  /**
   * sessions: [{tool, id, title, cwd, project, updated_ms, status, resume}]
   * state: the office (rooms, bots)
   * perRoom: newest sessions kept per project
   * Returns {rooms: [{key, name, existing, total, sessions: [...]}]}, biggest projects first.
   * Sessions already in the office (same session id) are left out.
   */
  OA.buildPlan = function (sessions, state, perRoom) {
    const max = Math.max(1, perRoom || 6);
    const known = new Set((state.bots || []).map((b) => b.session).filter(Boolean));
    const groups = new Map();
    for (const s of sessions || []) {
      if (!s || !s.id || known.has(s.id)) continue;
      const key = (s.project || 'Unsorted').trim() || 'Unsorted';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(s);
    }
    const rooms = [...groups.entries()].map(([key, list]) => {
      list.sort((a, b) => (b.updated_ms || 0) - (a.updated_ms || 0));
      const existing = (state.rooms || []).find((r) => r.name.toLowerCase() === key.toLowerCase());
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
        room = 'r_' + hash(r.key).toString(36);
        actions.push({ type: 'add_room', id: room, name: r.name, color: ROOM_COLORS[n % ROOM_COLORS.length], theme: THEMES[n % THEMES.length] });
        n++;
      }
      for (const s of r.sessions) {
        const h = hash(s.id);
        actions.push({
          type: 'add_bot', room, name: s.title || 'Untitled session', status: statusOf(s),
          kind: s.tool, session: s.id, resume: s.resume || '', note: s.cwd || '',
          updated: new Date(s.updated_ms || Date.now()).toISOString(),
          look: { shape: SHAPES[h % 4], eyes: EYES[(h >> 3) % 4] },
        });
      }
    }
    return actions;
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
    }
    return changed;
  };
})(typeof window !== 'undefined' ? window : globalThis);
