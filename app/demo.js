// Leaving the demo office: pure functions, so they can be tested without a browser.
// The demo office (built in app.js) uses fixed room and bot ids and sample links;
// those are how its contents are told apart from what the user added.
(function (root) {
  const OA = root.OA || (root.OA = {});
  const ROOMS = ['ra', 'tj', 'bw'];
  const BOTS = ['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8', 'b9', 'b10', 'b11', 'b12'];

  OA.isDemoRoom = (r) => !!r && ROOMS.includes(r.id);
  OA.isDemoBot = (b) => !!b && BOTS.includes(b.id) && /\/sample-[a-z]+$/.test(b.link || '');

  // Offices saved before the demo had an exit lost their demo flag once edited; spot them by their sample bots.
  OA.looksLikeDemo = (state) => (state.bots || []).some(OA.isDemoBot);

  /**
   * state: the office now (the demo, maybe with the user's own additions)
   * before: the office saved when the demo was loaded, or null
   * fresh: an empty office, for anything `before` doesn't have
   * Returns the office to go back to: `before`, plus every room and bot the user added
   * while trying the demo. Demo rooms the user put their own bots in are kept.
   * Settings (keys, models) always come from `state`, so a key added in the demo stays.
   */
  OA.leaveDemo = function (state, before, fresh) {
    const base = Object.assign({}, fresh, before || {});
    const bots = (state.bots || []).filter((b) => !OA.isDemoBot(b));
    const used = new Set(bots.map((b) => b.room));
    const rooms = (state.rooms || []).filter((r) => !OA.isDemoRoom(r) || used.has(r.id));
    const out = Object.assign(base, {
      rooms: [...(base.rooms || []), ...rooms],
      bots: [...(base.bots || []), ...bots],
      chat: base.chat || [],
      types: Object.assign({}, fresh.types, base.types),
      settings: state.settings || base.settings,
    });
    delete out.demo;
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
