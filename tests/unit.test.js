// Unit tests for the pure parts of the app: run with `npm test`.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Load the browser scripts into one sandbox, as the page does.
function load() {
  const ctx = { window: {}, console, TextDecoder, Blob, Response, DecompressionStream };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['office.js', 'llm.js', 'plan.js', 'imports.js', 'web.js', 'demo.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8'), ctx, { filename: f });
  }
  return ctx.window.OA;
}
const OA = load();
const plain = (x) => JSON.parse(JSON.stringify(x));

const S = (id, project, title, mins, status = 'done', tool = 'Claude Code') => ({
  tool, id, title, project, cwd: '/w/' + project, updated_ms: Date.now() - mins * 60000, status, resume: 'claude --resume ' + id,
});

test('esc escapes everything that could break HTML or SVG', () => {
  assert.equal(OA.esc(`<a href="x" onclick='y'>&</a>`), '&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
  assert.equal(OA.esc(undefined), '');
});

test('parseReply reads JSON, even when wrapped in prose', () => {
  assert.deepEqual(plain(OA.parseReply('Sure! {"reply":"ok","actions":[{"type":"add_room","name":"X"}]} thanks')),
    { reply: 'ok', actions: [{ type: 'add_room', name: 'X' }] });
  assert.deepEqual(plain(OA.parseReply('just text')), { reply: 'just text', actions: [] });
  assert.deepEqual(plain(OA.parseReply('{broken')), { reply: '{broken', actions: [] });
  assert.deepEqual(plain(OA.parseReply('{"reply":"x","actions":"nope"}')), { reply: 'x', actions: [] });
});

test('the system prompt carries the office', () => {
  const p = OA.systemPrompt({ office: 'HQ', rooms: [{ id: 'r1', name: 'Research', color: '#000', theme: 'lounge' }], bots: [], types: {} });
  assert.match(p, /Research/);
  assert.match(p, /add_bot/);
});

test('every provider has a label, a default model and a call', () => {
  for (const [k, p] of Object.entries(OA.PROVIDERS)) {
    assert.ok(p.label && p.model && typeof p.call === 'function', k);
  }
});

test('buildPlan groups by project, biggest first, newest sessions kept', () => {
  const sessions = [S('a', 'shop', 'A', 5), S('b', 'shop', 'B', 1), S('c', 'shop', 'C', 9), S('d', 'blog', 'D', 2)];
  const plan = OA.buildPlan(sessions, { rooms: [], bots: [] }, 2);
  assert.deepEqual(plain(plan.rooms.map((r) => [r.name, r.total, r.sessions.map((s) => s.id)])), [['shop', 3, ['b', 'a']], ['blog', 1, ['d']]]);
});

test('buildPlan skips sessions already in the office and reuses rooms by name', () => {
  const state = { rooms: [{ id: 'r9', name: 'Shop' }], bots: [{ id: 'x', session: 'a' }] };
  const plan = OA.buildPlan([S('a', 'shop', 'A', 5), S('b', 'shop', 'B', 1), { bad: true }, null], state, 6);
  assert.equal(plan.rooms.length, 1);
  assert.equal(plan.rooms[0].existing, 'r9');
  assert.equal(plan.rooms[0].name, 'Shop');
  assert.deepEqual(plain(plan.rooms[0].sessions.map((s) => s.id)), ['b']);
});

test('planActions only builds ticked rooms and keeps session details', () => {
  const plan = OA.buildPlan([S('a', 'shop', 'Fix cart', 5, 'work'), S('d', 'blog', 'D', 2, 'done', 'Codex')], { rooms: [], bots: [] }, 6);
  const acts = OA.planActions(plan, new Set(['shop']), { rooms: [] });
  assert.equal(acts.length, 2);
  assert.equal(acts[0].type, 'add_room');
  assert.equal(acts[0].name, 'shop');
  assert.equal(acts[1].type, 'add_bot');
  assert.equal(acts[1].room, acts[0].id);
  assert.equal(acts[1].kind, 'Claude Code');
  assert.equal(acts[1].session, 'a');
  assert.equal(acts[1].status, 'work');
  assert.equal(acts[1].resume, 'claude --resume a');
  assert.equal(OA.planActions(OA.buildPlan([S('w', 'x', 'W', 1, 'wait')], { rooms: [], bots: [] }, 6), new Set(['x']), { rooms: [] })[1].status, 'wait');
  // The same session always gets the same look.
  assert.deepEqual(plain(acts[1].look), plain(OA.planActions(plan, new Set(['shop']), { rooms: [] })[1].look));
});

test('refreshFromSessions takes status and time from the session', () => {
  const state = { bots: [
    { id: '1', session: 'a', status: 'work', updated: '' },
    { id: '2', session: 'b', status: 'done', updated: '' },
    { id: '3', session: 'c', status: 'wait', updated: '' },
    { id: '4', status: 'work', updated: '' },
  ] };
  const a = S('a', 'p', 'A', 60, 'done');
  const n = OA.refreshFromSessions(state, [a, S('b', 'p', 'B', 60, 'wait'), S('c', 'p', 'C', 1, 'work')]);
  assert.equal(n, 3);
  assert.equal(state.bots[0].status, 'done', 'the turn ended');
  assert.equal(state.bots[1].status, 'wait', 'the chat asks the user something');
  assert.equal(state.bots[2].status, 'work', 'the user answered and the model is on it');
  assert.equal(state.bots[3].status, 'work', 'bots without a session are left alone');
  assert.equal(OA.refreshFromSessions(state, [a]), 0, 'nothing new, nothing changed');
  OA.refreshFromSessions(state, [{ ...a, status: 'odd' }]);
  assert.equal(state.bots[0].status, 'done', 'unknown values fall back to done');
});

test('characters render as SVG for every shape, eye and accessory', () => {
  for (const shape of Object.keys(OA.SHAPES)) for (const eyes of Object.keys(OA.EYES)) for (const acc of Object.keys(OA.ACCS)) {
    const out = OA.character({ shape, eyes, acc, color: '#123456' }, false, null);
    assert.match(out, /<(path|circle|rect|ellipse)/);
    assert.doesNotMatch(out, /undefined|NaN/);
  }
});

test('an image emblem only accepts data: images', () => {
  const ok = OA.character({}, false, { type: 'image', src: 'data:image/png;base64,AAAA' });
  const bad = OA.character({}, false, { type: 'image', src: 'javascript:alert(1)' });
  assert.match(ok, /data:image\/png/);
  assert.doesNotMatch(bad, /javascript:/);
});

// The Mac app renders with the system's Safari engine, which can be years old (macOS 12+ ships
// Safari 15.4 or later). These features are missing there and make colours or layout silently vanish.
test('app code avoids web features older Safari lacks', () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');
  const css = read('style.css').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [re, what] of [[/light-dark\(/, 'light-dark() (Safari 17.5)'], [/color-mix\(/, 'color-mix() (Safari 16.2)'],
    [/:has\(/, ':has() (Safari 15.4 lacks it)'], [/@container/, 'container queries (Safari 16)'], [/text-wrap/, 'text-wrap (Safari 17.4)']]) {
    assert.doesNotMatch(css, re, 'style.css uses ' + what);
  }
  const js = ['office.js', 'llm.js', 'plan.js', 'imports.js', 'web.js', 'app.js'].map(read).join('\n');
  for (const [re, what] of [[/\.at\(/, 'Array.at'], [/structuredClone/, 'structuredClone'], [/\.toSorted\(|\.findLast\(/, 'ES2023 array methods'], [/\?\?=|\|\|=|&&=/, 'logical assignment']]) {
    assert.doesNotMatch(js, re, 'app code uses ' + what);
  }
});

// Download links point at releases/latest/download/<name>; each name must be made by the release.
test('every download link has a fixed-name copy in the release', () => {
  const root = path.join(__dirname, '..');
  const made = new Set([...fs.readFileSync(path.join(root, 'scripts', 'fixed-names.sh'), 'utf8').matchAll(/^copy '[^']+'\s+(\S+)/gm)].map((m) => m[1]));
  const pages = ['README.md', 'site/index.html', '.github/workflows/release.yml'].filter((f) => fs.existsSync(path.join(root, f)));
  let links = 0;
  for (const f of pages) {
    const text = fs.readFileSync(path.join(root, f), 'utf8');
    for (const [, name] of text.matchAll(/releases\/latest\/download\/([\w.-]+)/g)) {
      links++;
      assert.ok(made.has(name), `${f} links to ${name}, which scripts/fixed-names.sh does not make`);
    }
    for (const [, name] of text.matchAll(/`(Cubicle-[\w.-]+)`/g)) assert.ok(made.has(name), `${f} names ${name}, which scripts/fixed-names.sh does not make`);
  }
  assert.ok(links >= 8, 'README has the download table');
});

test('rooms take things until their spots are full', () => {
  const room = { name: 'Lab', items: [] };
  for (let k = 0; k < 7; k++) assert.equal(OA.addItem(room, 'plant').ok, true);
  const full = OA.addItem(room, 'sofa');
  assert.equal(full.ok, false);
  assert.match(full.msg, /No free floor space in Lab/);
  assert.equal(OA.addItem(room, 'whiteboard').ok, true, 'wall spots are counted apart from the floor');
  assert.equal(OA.addItem(room, 'clock').ok, true);
  assert.equal(OA.addItem(room, 'poster').ok, false, 'two wall spots');
  assert.equal(OA.addItem(room, 'piano').ok, false, 'only known things');
  assert.equal(OA.removeItem(room, 'plant').ok, true);
  assert.equal(room.items.filter((t) => t === 'plant').length, 6);
  assert.equal(OA.removeItem(room, 'sofa').ok, false);
  OA.removeItem(room, 'all');
  assert.deepEqual(plain(room.items), []);
  // Old saved rooms have no items, and unknown ones are dropped when adding.
  const old = { name: 'Old', items: ['ghost'] };
  OA.addItem(old, 'lamp');
  assert.deepEqual(plain(old.items), ['lamp']);
  assert.match(OA.systemPrompt({ rooms: [], bots: [], types: {} }), /add_item.*remove_item/s);
});

test('turnedToWait finds session bots that just started waiting', () => {
  const bots = [
    { id: 'a', session: 's1', status: 'wait' },
    { id: 'b', session: 's2', status: 'wait' },
    { id: 'c', status: 'wait' },
    { id: 'd', session: 's4', status: 'wait' },
  ];
  const got = OA.turnedToWait({ a: 'work', b: 'wait', c: 'work' }, bots).map((b) => b.id);
  assert.deepEqual(got, ['a'], 'not already waiting, not link bots, not brand new');
});

test('usageReport adds up tokens by room, tool and bot for one month', () => {
  const state = {
    rooms: [{ id: 'r1', name: 'Shop' }, { id: 'r2', name: 'Blog' }],
    bots: [
      { id: 'a', name: 'A', room: 'r1', kind: 'Claude Code', usage: { '2026-12': 1000, '2026-11': 9 } },
      { id: 'b', name: 'B', room: 'r2', kind: 'Codex', usage: { '2026-12': 3000 } },
      { id: 'c', name: 'C', room: 'r1', kind: 'Claude Code', usage: { '2026-12': 500 } },
      { id: 'd', name: 'D', room: 'r1', link: 'https://chatgpt.com/c/x' },
    ],
  };
  const u = OA.usageReport(state, '2026-12');
  assert.equal(u.total, 4500);
  assert.deepEqual(Array.from(u.rooms, (r) => [r.name, r.n]), [['Blog', 3000], ['Shop', 1500]]);
  assert.deepEqual(Array.from(u.tools, (r) => [r.name, r.n]), [['Codex', 3000], ['Claude Code', 1500]]);
  assert.deepEqual(Array.from(u.bots, (b) => b.id), ['b', 'a', 'c']);
  assert.equal(OA.usageReport(state, '2026-10').total, 0);
  assert.deepEqual([950, 1234, 45600, 3100000, 2e9].map(OA.fmtTokens), ['950', '1.2K', '46K', '3.1M', '2B']);
});

test('refreshFromSessions keeps the token usage of session bots', () => {
  const state = { bots: [{ id: 'a', session: 's1', status: 'work', updated: new Date(1000).toISOString() }] };
  const s = { id: 's1', status: 'work', updated_ms: 1000, usage: { '2026-12': 42 } };
  assert.equal(OA.refreshFromSessions(state, [s]), 1);
  assert.deepEqual({ ...state.bots[0].usage }, { '2026-12': 42 });
  assert.equal(OA.refreshFromSessions(state, [s]), 0);
});

test('leaveDemo brings back the office from before the demo and keeps what was added', () => {
  const fresh = { v: 1, office: 'My office', rooms: [], bots: [], types: { Other: { color: '#888' } }, chat: [], settings: {} };
  const before = { v: 1, office: 'Work', rooms: [{ id: 'r1', name: 'Mine' }], bots: [{ id: 'bx', room: 'r1', name: 'Mine', link: 'https://claude.ai/chat/1' }], chat: [{ role: 'user', content: 'hi' }] };
  const demo = {
    demo: true, office: 'My office', settings: { keys: { anthropic: 'k' } },
    rooms: [{ id: 'ra', name: 'Recipe App' }, { id: 'tj', name: 'Trip to Japan' }, { id: 'r9', name: 'Added' }],
    bots: [
      { id: 'b1', room: 'ra', link: 'https://claude.ai/chat/sample-login' },
      { id: 'b6', room: 'tj', link: 'https://claude.ai/chat/sample-route' },
      { id: 'b_new', room: 'ra', link: 'https://chatgpt.com/c/real' },
      { id: 'b_two', room: 'r9', link: 'https://gemini.google.com/app/x' },
    ],
    chat: [{ role: 'user', content: 'sample' }],
  };
  assert.equal(OA.looksLikeDemo(demo), true);
  assert.equal(OA.looksLikeDemo(before), false);
  assert.equal(OA.isDemoBot({ id: 'b1', link: 'https://chatgpt.com/c/mine' }), false, 'a real link is never taken for the demo');
  const out = plain(OA.leaveDemo(demo, before, fresh));
  assert.equal(out.demo, undefined);
  assert.equal(out.office, 'Work');
  assert.deepEqual(out.rooms.map((r) => r.id), ['r1', 'ra', 'r9'], 'a demo room with the user\'s own bot stays');
  assert.deepEqual(out.bots.map((b) => b.id), ['bx', 'b_new', 'b_two']);
  assert.deepEqual(out.chat, before.chat);
  assert.deepEqual(out.settings, demo.settings, 'keys added in the demo are kept');
  assert.deepEqual(out.types, fresh.types);
  // No saved office (old saves, or the demo was opened first): only the sample content goes.
  const bare = plain(OA.leaveDemo({ ...demo, bots: demo.bots.slice(0, 2) }, null, fresh));
  assert.deepEqual([bare.rooms.map((r) => r.id), bare.bots, bare.chat], [['r9'], [], []]);
});

test('deleteRoom moves its bots to another room, or deletes them with it', () => {
  const mk = () => ({ rooms: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], bots: [{ id: '1', room: 'a' }, { id: '2', room: 'a' }, { id: '3', room: 'b' }] });
  let s = mk();
  let res = OA.deleteRoom(s, 'a', 'b');
  assert.deepEqual(plain(s.rooms.map((r) => r.id)), ['b']);
  assert.deepEqual(plain(s.bots.map((x) => x.room)), ['b', 'b', 'b']);
  assert.equal(res.moved, 2); assert.equal(res.removed, 0); assert.equal(res.to.id, 'b');
  s = mk();
  res = OA.deleteRoom(s, 'a', null);
  assert.deepEqual(plain(s.bots.map((x) => x.id)), ['3']);
  assert.equal(res.removed, 2); assert.equal(res.moved, 0);
  s = mk();
  OA.deleteRoom(s, 'a', 'a');
  assert.deepEqual(plain(s.bots.map((x) => x.id)), ['3'], 'moving into the room being deleted deletes the bots');
  assert.equal(OA.deleteRoom(mk(), 'nope', 'b'), null);
});

test('chatsFromExport reads Claude and ChatGPT exports and links each chat', () => {
  const claude = OA.chatsFromExport(
    [{ uuid: 'u-1', name: ' Essay   outline ', created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-02T10:00:00Z', chat_messages: [], project_uuid: 'p1' },
      { uuid: 'u-2', name: '', updated_at: '2026-12-03T10:00:00Z', chat_messages: [] }],
    [{ uuid: 'p1', name: 'Thesis' }]);
  assert.equal(claude.tool, 'Claude');
  assert.deepEqual(plain(claude.chats.map((c) => [c.title, c.project, c.link])), [
    ['Essay outline', 'Thesis', 'https://claude.ai/chat/u-1'], ['Untitled chat', 'Claude chats', 'https://claude.ai/chat/u-2']]);
  assert.equal(claude.chats[0].updated_ms, Date.parse('2026-12-02T10:00:00Z'));
  const gpt = OA.chatsFromExport([{ id: 'c1', title: 'Budget', create_time: 1765000000.5, update_time: 1765100000, mapping: {} }]);
  assert.equal(gpt.tool, 'ChatGPT');
  assert.equal(gpt.chats[0].link, 'https://chatgpt.com/c/c1');
  assert.equal(gpt.chats[0].updated_ms, 1765100000000);
  assert.equal(OA.chatsFromExport({ a: 1 }), null);
  assert.equal(OA.chatsFromExport([]), null);
});

test('chats from an export become link bots, not followed sessions, and are not offered twice', () => {
  const chats = OA.chatsFromExport([{ id: 'c1', title: 'Budget', update_time: 1765100000, mapping: {} }]).chats;
  const plan = OA.buildPlan(chats, { rooms: [], bots: [] }, 10);
  const acts = OA.planActions(plan, new Set(['ChatGPT chats']), { rooms: [] });
  const bot = acts.find((a) => a.type === 'add_bot');
  assert.equal(bot.link, 'https://chatgpt.com/c/c1');
  assert.equal(bot.chat, 'c1');
  assert.equal(bot.session, undefined);
  assert.equal(bot.kind, 'ChatGPT');
  assert.equal(OA.buildPlan(chats, { rooms: [], bots: [{ chat: 'c1' }] }, 10).rooms.length, 0);
});

test('arrivals: new sessions join their room, new projects wait at the door, deleted ones stay out', () => {
  const state = { autoSince: Date.now() - 60000, rooms: [{ id: 'r1', name: 'shop' }], bots: [{ session: 'old', room: 'r1' }], gone: ['bye'] };
  const out = OA.arrivals([
    S('old', 'shop', 'a', 0), S('new', 'Shop', 'b', 0), S('bye', 'shop', 'c', 0), S('stale', 'shop', 'd', 10), S('blog1', 'blog', 'e', 0),
  ], state);
  assert.deepEqual(plain(out.join.map((a) => [a.type, a.room, a.session])), [['add_bot', 'r1', 'new']]);
  assert.deepEqual(plain(out.door.map((s) => s.id)), ['blog1']);
});

test('zipEntries and zipText open a deflated ZIP', async () => {
  const zlib = require('node:zlib');
  const raw = Buffer.from('[{"id":"c1"}]'), data = zlib.deflateRawSync(raw), name = Buffer.from('x/conversations.json');
  const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(8, 8); h.writeUInt32LE(data.length, 18); h.writeUInt16LE(name.length, 26);
  const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(data.length, 20); c.writeUInt16LE(name.length, 28);
  const cd = Buffer.concat([c, name]), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(1, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(30 + name.length + data.length, 16);
  const buf = Buffer.concat([h, name, data, cd, e]);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
  const entries = OA.zipEntries(ab);
  assert.deepEqual(Object.keys(entries), ['x/conversations.json']);
  assert.equal(await OA.zipText(ab, entries['x/conversations.json']), '[{"id":"c1"}]');
  assert.throws(() => OA.zipEntries(new ArrayBuffer(40)), /not a ZIP/);
});

// ---------- browser extension ----------
const ext = {};
for (const f of ['read.js', 'merge.js']) vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'extension', f), 'utf8'), Object.assign(ext, { URL }));
const { merge } = ext.CubicleMerge;
const GPT = 'https://chatgpt.com';
const seen = (id, title, more) => ({ id, title, project: '', link: `${GPT}/c/${id}`, ...more });

test('extension: chat addresses are recognised on each site, and nothing else', () => {
  const at = (host, p) => plain(ext.CubicleRead.siteOf(host).chat(p) || null);
  assert.equal(at('chatgpt.com', '/c/abc12345-1').id, 'abc12345-1');
  assert.deepEqual(at('chatgpt.com', '/g/g-p-0a1b2c-recipe-app/c/abc12345'), { id: 'abc12345', projectId: 'g-p-0a1b2c', project: 'recipe app' });
  assert.equal(at('chatgpt.com', '/g/g-Xyz-some-gpt/c/abc12345').project, '', 'a custom GPT is not a project');
  assert.equal(at('chatgpt.com', '/share/abc12345'), null);
  assert.equal(at('claude.ai', '/chat/01234567-89ab-cdef-0123-456789abcdef').id, '01234567-89ab-cdef-0123-456789abcdef');
  assert.equal(at('claude.ai', '/new'), null);
  assert.equal(at('gemini.google.com', '/u/1/app/0123456789abcdef').id, '0123456789abcdef');
  assert.equal(at('gemini.google.com', '/app'), null);
  assert.equal(ext.CubicleRead.siteOf('example.com'), null);
});

test('extension: merge keeps names, follows the open chat, and refuses links to other sites', () => {
  let s = merge({}, { chats: [seen('aaaaaaaa', 'One', { project: 'P' }), seen('bbbbbbbb', 'Two')], open: null }, GPT, 1000);
  assert.equal(s.aaaaaaaa.updated_ms, 0, 'a chat only listed in the sidebar has no time');
  s = merge(s, { chats: [seen('aaaaaaaa', '')], open: { id: 'aaaaaaaa', status: 'work' } }, GPT, 2000);
  assert.deepEqual([s.aaaaaaaa.title, s.aaaaaaaa.project, s.aaaaaaaa.status, s.aaaaaaaa.updated_ms], ['One', 'P', 'work', 2000]);
  s = merge(s, { chats: [seen('aaaaaaaa', 'One')], open: { id: 'aaaaaaaa', status: 'work' } }, GPT, 3000);
  assert.deepEqual([s.aaaaaaaa.updated_ms, s.aaaaaaaa.beat_ms], [2000, 3000]);
  assert.equal(Object.keys(merge({}, { chats: [seen('cccccccc', 'x', { link: 'https://evil.example/c/cccccccc' })] }, GPT, 1)).length, 0);
  assert.equal(Object.keys(merge({}, { chats: [seen('cccccccc', 'x')] }, 'https://evil.example', 1)).length, 0);
});

test('extension: listed chats fill the plan, opened ones join by themselves, a renamed room still gets its chats', () => {
  const now = Date.now();
  const store = merge({}, { chats: [seen('aaaaaaaa', 'One'), seen('bbbbbbbb', 'Two')], open: null }, GPT, now - 9000);
  let list = OA.webList(store, now);
  const state = { rooms: [], bots: [], autoSince: now - 5000 };
  const add = OA.planActions(OA.buildPlan(list, state, 12), new Set(['ChatGPT chats']), state);
  assert.deepEqual(plain(add.map((a) => a.name)), ['ChatGPT chats', 'One', 'Two']);
  assert.equal(add[1].updated, '', 'no made-up time');
  state.rooms.push({ id: add[0].id, name: 'Everyday' });
  assert.equal(OA.arrivals(list, state).join.length + OA.arrivals(list, state).door.length, 0, 'sidebar chats do not flood in');
  list = OA.webList(merge(store, { chats: [seen('dddddddd', 'New')], open: { id: 'dddddddd', status: 'done' } }, GPT, now), now);
  assert.deepEqual(plain(OA.arrivals(list, state).join.map((a) => [a.room, a.chat])), [[add[0].id, 'dddddddd']]);
  state.gone = ['dddddddd'];
  assert.equal(OA.arrivals(list, state).join.length, 0, 'a deleted bot stays out');
  state.bots.push({ link: `${GPT}/g/g-p-0a-x/c/dddddddd` });
  assert.equal(OA.chatsWithoutBot('new chatgpt', state, list).length, 0, 'found by its link');
  assert.deepEqual(plain(OA.chatsWithoutBot('ONE', state, list).map((c) => c.id)), ['aaaaaaaa']);
});

test('extension: status follows the chat, and a status set by hand stays until the chat moves', () => {
  const now = Date.now(), b = { chat: 'aaaaaaaa', name: 'Untitled chat', webName: 'Untitled chat', webStatus: '', status: 'wait' };
  const state = { bots: [b] };
  const at = (status, t, title = 'One') => OA.refreshFromWeb(state, OA.webList({ a: { id: 'aaaaaaaa', tool: 'ChatGPT', title, link: 'x', status, updated_ms: t, beat_ms: t } }, now));
  at('done', now);
  assert.deepEqual([b.name, b.status], ['One', 'wait'], 'first seen idle: the name follows, the status stays');
  at('work', now); assert.equal(b.status, 'work');
  at('done', now); assert.equal(b.status, 'done');
  b.status = 'sched'; b.name = 'Mine';
  assert.equal(at('done', now, 'Two'), 0);
  assert.deepEqual([b.name, b.status], ['Mine', 'sched']);
  at('work', now);
  at('work', now - 10 * 60000); assert.equal(b.status, 'done', 'its tab was closed while it worked');
});

test('extension: projects get a room even without chats, and a moved bot stays where the user puts it', () => {
  const now = Date.now(), O = 'https://claude.ai', P = '01234567-89ab-cdef-0123-456789abcdef';
  const at = (p) => ext.CubicleRead.siteOf('claude.ai').project(p);
  assert.deepEqual([at('/project/' + P), at('/cowork/project/' + P), at('/code/project/chan_01AB'), at('/projects')], [P, P, 'chan_01AB', '']);
  const store = merge({}, { chats: [{ id: P, title: 'Garden', project: 'Garden', link: `${O}/cowork/project/${P}`, isProject: true }, { id: 'chan_01AB', title: 'Shop', project: 'Shop', link: O + '/code/project/chan_01AB', isProject: true }] }, O, now);
  assert.equal(store.chan_01AB.tool, 'Claude Code');
  const list = OA.webList(store, now);
  const state = { autoSince: now - 1000, rooms: [], bots: [] };
  assert.equal(OA.arrivals(list, state).door.length, 2);
  state.bots.push({ link: `${O}/project/${P}` });
  assert.equal(OA.arrivals(list, state).door.length, 1, 'a project already added by its link');
  const shared = OA.roomId('Claude chats'), b = { chat: 'aaaaaaaa', name: 'x', room: shared };
  const office = { rooms: [{ id: shared, name: 'Claude chats' }, { id: 'g', name: 'Garden' }], bots: [b] };
  const c = OA.webList({ a: { id: 'aaaaaaaa', tool: 'Claude', title: 'x', project: 'Garden' } }, now);
  OA.refreshFromWeb(office, c); assert.equal(b.room, 'g');
  b.room = shared; OA.refreshFromWeb(office, c); assert.equal(b.room, shared);
});

test('the office grows as a square, with every room in its own spot', () => {
  const spots = Array.from({ length: 25 }, (_, i) => plain(OA.roomSpot(i)));
  assert.deepEqual(spots.slice(0, 9), [[0, 0], [1, 0], [0, 1], [1, 1], [2, 0], [0, 2], [2, 1], [1, 2], [2, 2]]);
  assert.equal(new Set(spots.map(String)).size, 25);
  assert.ok(spots.every(([x, y]) => x < 5 && y < 5));
});

test('a crowded room keeps its bots inside, and draws the ones that need you first', () => {
  const bots = (n) => Array.from({ length: n }, (_, i) => ({ id: 'b' + i, status: i === n - 1 ? 'wait' : 'done', updated: new Date(1e12 - i * 1e6).toISOString() }));
  for (const n of [1, 16, 17, 30, 36, 200]) {
    const { spots, more } = OA.seats(bots(n), null);
    assert.equal(spots.length + more, n);
    assert.ok(spots.every((s) => s.x <= 10 && s.y <= 10), n + ' bots stay in the room');
  }
  assert.equal(OA.seats(bots(16), null).scale, 1);
  assert.ok(OA.seats(bots(17), null).scale < 1);
  const drawn = OA.seats(bots(200), 'b150').spots.map((s) => s.b.id);
  assert.equal(drawn.length, 36);
  assert.ok(drawn.includes('b199'), 'needs you');
  assert.ok(drawn.includes('b150'), 'selected');
  assert.ok(drawn.includes('b0') && !drawn.includes('b100'), 'then the newest');
});
