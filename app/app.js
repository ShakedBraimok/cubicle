// Cubicle app: state, editing, chat and the office view.
(function () {
  const OA = window.OA, esc = OA.esc;
  const KEY = 'cubicle.v1';
  const BEFORE_DEMO = 'cubicle.v1.beforeDemo'; // the user's own office, kept while the demo is open
  const $ = (id) => document.getElementById(id);
  const uid = (p) => p + '_' + Math.random().toString(36).slice(2, 8);
  const COLORS = ['#3a7bd5', '#e39a24', '#e2574f', '#21998e', '#7a5af5', '#d9539a', '#5c8f2f', '#3b3f4e'];
  const ACC_COLORS = ['#f2a33a', '#e2574f', '#3a7bd5', '#fbfbf7', '#2b2833', '#f2c14e'];

  // Bot types: which tool a conversation lives in, found from its link.
  const TYPE_RULES = [
    [/chatgpt\.com|chat\.openai\.com/, 'ChatGPT'], [/claude\.ai\/code/, 'Claude Code'], [/claude\.ai/, 'Claude'],
    [/gemini\.google\.com|aistudio\.google\.com/, 'Gemini'], [/grok\.com|x\.com\/i\/grok/, 'Grok'],
    [/perplexity\.ai/, 'Perplexity'], [/copilot\.microsoft\.com/, 'Copilot'],
  ];
  const typeOf = (link) => { for (const [re, n] of TYPE_RULES) if (re.test(link || '')) return n; return 'Other'; };
  // Default look per type: a colour and an original emblem. No company logos ship with Cubicle;
  // users can upload their own image per type in Settings.
  const DEFAULT_TYPES = () => ({
    ChatGPT: { color: '#10a37f', emblem: { type: 'hex', color: '#ffffff' } },
    Claude: { color: '#d97757', emblem: { type: 'burst', color: '#ffffff' } },
    'Claude Code': { color: '#b8573a', emblem: { type: 'burst', color: '#ffe9c7' } },
    Gemini: { color: '#4f7cff', emblem: { type: 'spark', color: '#ffffff' } },
    Grok: { color: '#3b3f4e', emblem: { type: 'slash', color: '#ffffff' } },
    Perplexity: { color: '#20808d', emblem: { type: 'ring', color: '#ffffff' } },
    Copilot: { color: '#6b5bd6', emblem: { type: 'dot', color: '#ffffff' } },
    Codex: { color: '#3d4a5c', emblem: { type: 'ring', color: '#9fe7d0' } },
    Other: { color: '#8a8395', emblem: { type: 'none', color: '#ffffff' } },
  });

  const now = Date.now(), ago = (h) => new Date(now - h * 3.6e6).toISOString();
  const empty = () => ({ v: 1, office: 'My office', rooms: [], bots: [], types: DEFAULT_TYPES(), chat: [], settings: { provider: 'anthropic', models: {}, keys: {} } });
  function demo() {
    const s = empty();
    s.demo = true;
    s.rooms = [
      { id: 'ra', name: 'Recipe App', color: '#3a7bd5', theme: 'factory', items: ['whiteboard', 'plant', 'coffee'] },
      { id: 'tj', name: 'Trip to Japan', color: '#e39a24', theme: 'lounge', items: ['poster', 'beanbag', 'plant'] },
      { id: 'bw', name: 'Band Website', color: '#e2574f', theme: 'studio', items: ['clock', 'lamp', 'bookshelf'] },
    ];
    s.bots = [
      { id: 'b1', room: 'ra', name: 'Login screen spec', status: 'wait', link: 'https://claude.ai/chat/sample-login', note: 'Approve the screen list before it goes on.', updated: ago(3), look: { shape: 'box', acc: 'glasses', accColor: '#2b2833' } },
      { id: 'b2', room: 'ra', name: 'Code review: search', status: 'work', link: 'https://claude.ai/code/sample-review', note: 'Going through 14 changed files.', updated: ago(0.2), look: { eyes: 'visor', acc: 'headphones', accColor: '#f2a33a' } },
      { id: 'b3', room: 'ra', name: 'Databases compared', status: 'done', link: 'https://chatgpt.com/c/sample-db', note: 'A table of four options.', updated: ago(30), look: { shape: 'round' } },
      { id: 'b4', room: 'ra', name: 'Release plan', status: 'done', link: 'https://gemini.google.com/app/sample-release', note: 'Three milestones, one beta.', updated: ago(80), look: { shape: 'tall', acc: 'antenna', accColor: '#e2574f' } },
      { id: 'b5', room: 'ra', name: 'App store description', status: 'wait', link: 'https://chatgpt.com/c/sample-store', note: 'Pick one of two openings.', updated: ago(20), look: { eyes: 'wide' } },
      { id: 'b6', room: 'tj', name: 'Two-week route', status: 'done', link: 'https://claude.ai/chat/sample-route', note: 'Tokyo, Kyoto, Osaka, with a day in Nara.', updated: ago(50), look: { acc: 'crown', accColor: '#f2c14e' } },
      { id: 'b7', room: 'tj', name: 'Packing list', status: 'work', link: 'https://gemini.google.com/app/sample-packing', note: 'Checking the weather for each city.', updated: ago(0.5), look: { shape: 'box', eyes: 'happy' } },
      { id: 'b8', room: 'tj', name: 'Daily budget check', status: 'sched', link: 'https://chatgpt.com/c/sample-budget', note: 'Runs every evening at 20:00.', updated: ago(12), look: { shape: 'round', acc: 'bow', accColor: '#e2574f' } },
      { id: 'b9', room: 'bw', name: 'Tour dates page', status: 'wait', link: 'https://claude.ai/chat/sample-tour', note: 'Three layouts, choose one.', updated: ago(5), look: { acc: 'headphones', accColor: '#3a7bd5' } },
      { id: 'b10', room: 'bw', name: 'Lyrics translation', status: 'done', link: 'https://chatgpt.com/c/sample-lyrics', note: 'All twelve songs done.', updated: ago(40), look: { shape: 'tall' } },
      { id: 'b11', room: 'bw', name: 'Poster ideas', status: 'done', link: 'https://gemini.google.com/app/sample-poster', note: 'Ten ideas, three starred.', updated: ago(70), look: { shape: 'box', acc: 'glasses', accColor: '#e2574f' } },
      { id: 'b12', room: 'bw', name: 'Merch store copy', status: 'work', link: 'https://chatgpt.com/c/sample-merch', note: 'First two versions ready.', updated: ago(0.1), look: { eyes: 'happy', acc: 'cap', accColor: '#f2a33a' } },
    ];
    s.chat = [
      { role: 'user', content: 'Add a bot to Band Website: https://chatgpt.com/c/sample-merch\nIt writes the merch store copy, still working. Give it an orange cap.' },
      { role: 'assistant', content: 'Added "Merch store copy" to Band Website as Working, with an orange cap and happy eyes.', actions: ['Added bot: Merch store copy'] },
      { role: 'user', content: 'Make every Gemini bot purple' },
      { role: 'assistant', content: 'Done: all Gemini bots are now purple.', actions: ['Updated type: Gemini'] },
    ];
    s.types.Gemini.color = '#7a5af5';
    return s;
  }

  let state;
  try { state = JSON.parse(localStorage.getItem(KEY)); } catch (e) { state = null; }
  state = Object.assign(empty(), state || {});
  state.types = Object.assign(DEFAULT_TYPES(), state.types);
  if (!state.demo && OA.looksLikeDemo(state)) state.demo = true;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage off */ } };

  // ---------- demo ----------
  // Loading the demo keeps the user's office aside; leaving it brings that back, with anything
  // they added while trying the demo, and drops the sample rooms and bots.
  const beforeDemo = () => { try { return JSON.parse(localStorage.getItem(BEFORE_DEMO)); } catch (e) { return null; } };
  function enterDemo() {
    if (!state.demo) { try { const { settings, ...mine } = state; localStorage.setItem(BEFORE_DEMO, JSON.stringify(mine)); } catch (e) { /* storage off */ } }
    const keep = state.settings; state = demo(); state.settings = keep;
    ui.sel = null; ui.room = 'all'; save(); render();
  }
  function exitDemo() {
    state = OA.leaveDemo(state, beforeDemo(), empty());
    try { localStorage.removeItem(BEFORE_DEMO); } catch (e) { /* storage off */ }
    ui.sel = null; ui.room = 'all'; save(); render();
  }

  // ---------- desktop (Tauri) ----------
  // The same page runs in the browser and in the desktop app; only the desktop app can read local sessions.
  const invoke = window.__TAURI__?.core?.invoke;
  const desktop = typeof invoke === 'function';
  // The same page also runs inside the browser extension, which hands over the chats it saw.
  const ext = location.protocol === 'chrome-extension:' && window.chrome?.storage ? window.chrome : null;
  let web = [], meet = null;
  // Desktop: the sessions on this computer, and where the search found its words inside them.
  let local = [], hits = new Map();
  const openLink = (url) => (desktop ? invoke('plugin:opener|open_url', { url }) : window.open(url, '_blank', 'noopener'));

  const ui = { room: 'all', filter: 'all', type: 'all', sel: null, tab: 'chat', busy: false, find: '' };
  let views = { all: [0, 0, 1, 1], rooms: {} }, vb = null, raf = 0;
  const svg = $('map');

  const roomOf = (id) => state.rooms.find((r) => r.id === id);
  const findRoom = (v) => state.rooms.find((r) => r.id === v || r.name.toLowerCase() === String(v || '').toLowerCase());
  const botOf = (id) => state.bots.find((b) => b.id === id);
  // A bot's type: set when it came from a local session, otherwise found from its link.
  const kindOf = (b) => (b.kind && state.types[b.kind] ? b.kind : typeOf(b.link));
  const typeStyle = (name) => state.types[name] || state.types.Other;
  // The look of one bot: its type's colour and emblem, then whatever the user set on the bot itself.
  function styleOf(b) {
    const t = typeStyle(kindOf(b));
    const look = Object.assign({ color: t.color }, b.look);
    return { look, emblem: b.look?.emblem === 'none' ? null : t.emblem };
  }
  const when = (iso) => { if (!iso) return ''; const d = (Date.now() - new Date(iso)) / 6e4; if (d < 60) return Math.max(1, Math.round(d)) + 'm ago'; if (d < 1440) return Math.round(d / 60) + 'h ago'; const n = Math.round(d / 1440); return n === 1 ? 'yesterday' : n + 'd ago'; };
  // A type's own character: its colour and emblem on the default body.
  const typeChar = (name) => { const t = typeStyle(name); return `<svg viewBox="-17 -36 34 40" aria-hidden="true">${OA.character({ color: t.color }, false, t.emblem)}</svg>`; };
  const charSvg = (b, sleeping, vbx = '-17 -36 34 40') => { const st = styleOf(b); return `<svg viewBox="${vbx}" aria-hidden="true">${OA.character(st.look, sleeping, st.emblem)}</svg>`; };

  // ---------- view box ----------
  const setVB = (v) => svg.setAttribute('viewBox', v.map((n) => n.toFixed(1)).join(' '));
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function go(t) {
    cancelAnimationFrame(raf);
    if (!vb || still) { vb = t.slice(); setVB(vb); return; }
    const f = vb.slice(), t0 = performance.now();
    const step = (n) => { const k = Math.min(1, (n - t0) / 450), e = 1 - (1 - k) ** 3; vb = f.map((v, i) => v + (t[i] - v) * e); setVB(vb); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  }

  // ---------- render ----------
  function render() {
    views = OA.renderOffice(svg, state, ui.sel, styleOf);
    if (ui.room !== 'all' && !roomOf(ui.room)) ui.room = 'all';
    go(ui.room === 'all' ? views.all : views.rooms[ui.room]);
    $('officeName').textContent = state.office;
    const n = (s) => state.bots.filter((b) => b.status === s).length;
    // The tab says how many bots need you, so the office can stay in the background.
    document.title = (n('wait') ? `(${n('wait')}) ` : '') + 'Cubicle';
    $('counts').innerHTML = `${state.rooms.length} rooms · ${state.bots.length} bots · <b>${n('wait')} need you</b> · ${n('work')} working`;
    $('nav').innerHTML = state.rooms.length ? `<button type="button" id="room-all" data-room="all" aria-pressed="${ui.room === 'all'}">Whole office</button>` +
      state.rooms.map((r) => `<button type="button" id="room-${esc(r.id)}" data-room="${esc(r.id)}" aria-pressed="${ui.room === r.id}"><span class="sw" style="background:${esc(r.color)}"></span>${esc(r.name)}</button>`).join('') +
      (roomOf(ui.room) ? `<button type="button" class="roomDel" id="roomDel" data-act="delroom" title="Delete ${esc(roomOf(ui.room).name)}">Delete room</button>` : '') : '';
    $('emptyOffice').hidden = state.rooms.length > 0;
    $('demoBar').hidden = !state.demo;
    $('extHint').hidden = !ext;
    if (!state.rooms.length) {
      $('worksWith').innerHTML = '<span class="label">Works with</span>' + Object.keys(state.types).map((n) =>
        `<span class="tool">${typeChar(n)}${n === 'Other' ? 'any link' : esc(n)}</span>`).join('');
    }
    renderCard(); renderList(); renderTab();
  }

  function renderCard() {
    const c = $('card'), b = botOf(ui.sel);
    if (!b) { c.classList.remove('on'); return; }
    const r = roomOf(b.room), st = OA.STATUS[b.status], ty = kindOf(b), tc = typeStyle(ty).color;
    c.innerHTML = `<button class="x" type="button" data-act="close" aria-label="Close">×</button>
      <div class="row"><span class="tag" style="background:${esc(r?.color)}">${esc(r?.name)}</span><span class="tag" style="background:${st.c}">${st.label}</span><span class="tag" style="background:${esc(tc)}">${esc(ty)}</span><span class="when">${when(b.updated)}</span></div>
      <h2>${esc(b.name)}</h2>${b.note ? `<p>${esc(b.note)}</p>` : ''}
      <div class="row">${b.link ? `<a class="go" href="${esc(b.link)}" target="_blank" rel="noopener">Open chat</a>` : ''}${b.resume ? `<button class="btn small" type="button" data-act="resume" title="${esc(b.resume)}">Copy resume command</button>` : ''}<button class="btn small" type="button" data-act="edit">Edit</button></div>`;
    c.classList.add('on');
  }

  function renderList() {
    const counts = (k) => (k === 'all' ? state.bots.length : state.bots.filter((b) => b.status === k).length);
    $('filters').innerHTML = [['all', 'All'], ['wait', 'Needs you'], ['work', 'Working'], ['sched', 'Scheduled'], ['done', 'Done']]
      .map(([k, l]) => `<button type="button" id="f-${k}" data-f="${k}" aria-pressed="${ui.filter === k}">${k !== 'all' ? `<span class="dot" style="background:${OA.STATUS[k].c}"></span>` : ''}${l} (${counts(k)})</button>`).join('');
    const ord = { wait: 0, work: 1, sched: 2, done: 3 };
    // Which AI tools the bots come from, with counts: Cubicle is for all of them.
    const kinds = {};
    state.bots.forEach((b) => { const k = kindOf(b); kinds[k] = (kinds[k] || 0) + 1; });
    if (ui.type !== 'all' && !kinds[ui.type]) ui.type = 'all';
    $('types').innerHTML = Object.keys(kinds).length ? Object.keys(state.types).filter((k) => kinds[k]).map((k) =>
      `<button type="button" data-t="${esc(k)}" aria-pressed="${ui.type === k}" title="Show only ${esc(k)}">${typeChar(k)}${esc(k)} <b>${kinds[k]}</b></button>`).join('') : '';
    const q = ui.find.trim();
    // A search looks in the whole office, whatever room or filter is open.
    const rows = state.bots.filter((b) => (q ? hits.has(b.session) || OA.matches(q, [b.name, b.note, kindOf(b), roomOf(b.room)?.name]) : (ui.filter === 'all' || b.status === ui.filter) && (ui.room === 'all' || b.room === ui.room) && (ui.type === 'all' || kindOf(b) === ui.type)))
      .sort((a, b) => ord[a.status] - ord[b.status] || new Date(b.updated || 0) - new Date(a.updated || 0));
    $('list').innerHTML = rows.length ? rows.map((b) => `<button type="button" class="chip${b.id === ui.sel ? ' sel' : ''}" data-b="${esc(b.id)}">${charSvg(b, b.status === 'done')}<div><b dir="auto">${esc(b.name)}</b><span><span class="dot" style="background:${OA.STATUS[b.status].c}"></span>${[OA.STATUS[b.status].label, esc(kindOf(b)), when(b.updated)].filter(Boolean).join(' · ')}</span>${q ? hitHTML(b.session) : ''}</div></button>`).join('')
      : `<p class="empty">${q ? 'No bots match this search.' : state.bots.length ? 'No bots match this filter.' : 'Your bots will be listed here.'}</p>`;
    // Chats the extension saw and sessions on this computer that have no bot: a chat opens with
    // one click, a session gives its resume command.
    const others = q ? OA.chatsWithoutBot(q, state, desktop ? local : web, hits) : [];
    $('others').innerHTML = others.length ? `<h3>Not in the office (${others.length})</h3><div class="list">${others.slice(0, 30).map((c) => {
      const inner = `${typeChar(c.tool)}<div><b dir="auto">${esc(c.title)}</b><span>${esc(c.tool)} · ${esc(c.project)}</span>${hitHTML(c.id)}</div>`;
      return c.link ? `<a class="chip" href="${esc(c.link)}" target="_blank" rel="noopener">${inner}</a>`
        : `<button type="button" class="chip" data-resume="${esc(c.resume)}" title="Copy: ${esc(c.resume)}">${inner}</button>`;
    }).join('')}</div>` : '';
  }
  // The words the search found inside a conversation.
  const hitHTML = (id) => { const h = id && hits.get(id); return h ? `<span class="hit" dir="auto">${h.who === 'you' ? 'You: ' : ''}${esc(h.snippet)}</span>` : ''; };

  // Desktop: the search also looks inside the sessions on this computer. The names show at once;
  // the conversations follow, unless the user has typed something else by then.
  let findTimer = 0;
  function findInside() {
    clearTimeout(findTimer); hits = new Map();
    const q = ui.find.trim();
    if (!desktop || q.length < 2) return;
    findTimer = setTimeout(async () => {
      let found;
      try { found = await invoke('search_sessions', { query: q }); } catch (e) { return; }
      if (q !== ui.find.trim() || !Array.isArray(found)) return;
      hits = new Map(found.map((h) => [h.id, h])); renderList();
    }, 250);
  }

  // ---------- panel tabs ----------
  function renderTab() {
    document.querySelectorAll('.tabs button').forEach((t) => t.setAttribute('aria-selected', t.dataset.tab === ui.tab));
    const body = $('tabbody');
    body.innerHTML = ui.tab === 'chat' ? chatHTML() : ui.tab === 'bot' ? botHTML() : settingsHTML();
    body.classList.toggle('chatmode', ui.tab === 'chat');
    if (ui.tab === 'chat') { const c = body.querySelector('.chat'); if (c) c.scrollTop = c.scrollHeight; }
  }

  function chatHTML() {
    const s = state.settings, p = OA.PROVIDERS[s.provider];
    const msgs = state.chat.map((m) => `<div class="msg ${m.role}${m.err ? ' err' : ''}">${esc(m.content)}${(m.actions || []).map((a) => `<div class="act">✓ ${esc(a)}</div>`).join('')}</div>`).join('');
    return `<div class="provider"><label for="chatProvider">Model</label><select id="chatProvider">${Object.entries(OA.PROVIDERS).map(([k, v]) => `<option value="${k}"${k === s.provider ? ' selected' : ''}>${esc(v.label)}</option>`).join('')}</select><span class="when">${s.keys[s.provider] ? 'key saved' : 'no key'}</span></div>
      <div class="chat">${msgs || '<p class="empty">Tell the chat what to change, for example: “Add a room called Research” or “Put this link in Research, it needs me, and give it headphones”.</p>'}${ui.busy ? `<div class="msg assistant">${esc(p.label)} is thinking…</div>` : ''}</div>
      <form class="composer" id="chatForm"><textarea id="chatInput" placeholder="What should change?" aria-label="Message"></textarea><button class="btn primary" type="submit"${ui.busy ? ' disabled' : ''}>Send</button></form>
      ${state.demo ? '<p class="hint">This is a demo office with sample chats.</p>' : ''}`;
  }

  const seg = (id, map, cur) => `<div class="seg" id="${id}">${Object.entries(map).map(([k, v]) => `<button type="button" data-v="${esc(k)}" aria-pressed="${k === cur}">${esc(v)}</button>`).join('')}</div>`;
  const swatches = (id, list, cur, extra = '') => `<div class="swatches" id="${id}">${extra}${list.map((c) => `<button type="button" data-v="${c}" style="background:${c}" aria-label="${c}" aria-pressed="${c === cur}"></button>`).join('')}<input type="color" data-v="custom" value="${esc(cur || list[0])}" aria-label="Custom colour"></div>`;
  const statusMap = () => Object.fromEntries(Object.entries(OA.STATUS).map(([k, v]) => [k, v.label]));

  function botHTML() {
    const b = botOf(ui.sel);
    if (!b) return `<p class="empty">Pick a bot in the office to edit it.</p>${state.rooms.length ? '<button class="btn primary" type="button" data-act="new">+ New bot</button>' : ''}`;
    const L = styleOf(b).look, ty = kindOf(b), own = !!b.look?.color;
    return `<div class="preview">${charSvg(b, false, '-24 -46 48 54')}<div><b>${esc(b.name)}</b><div class="when">${esc(ty)} bot</div></div></div>
      <div class="f">Body${seg('lShape', OA.SHAPES, L.shape || 'blob')}</div>
      <div class="f">Colour${swatches('lColor', COLORS, own ? L.color : '', `<button type="button" class="typec" data-v="type" style="background:${esc(typeStyle(ty).color)}" aria-pressed="${!own}" title="Use the ${esc(ty)} colour">${esc(ty[0])}</button>`)}</div>
      <div class="f">Eyes${seg('lEyes', OA.EYES, L.eyes || 'dot')}</div>
      <div class="f">Accessory${seg('lAcc', OA.ACCS, L.acc || 'none')}</div>
      <div class="f">Accessory colour${swatches('lAccColor', ACC_COLORS, L.accColor || ACC_COLORS[0])}</div>
      <label class="f">Or describe it to the chat<textarea id="lDescribe" placeholder="A tall green robot with a red antenna and happy eyes"></textarea></label>
      <div class="row"><button class="btn small" type="button" data-act="describe">Design with AI</button></div>
      <h3>Details</h3>
      <label class="f">Name<input type="text" id="bName" value="${esc(b.name)}"></label>
      <label class="f">Chat link<input type="url" id="bLink" value="${esc(b.link || '')}"></label>
      <label class="f">Room<select id="bRoom">${state.rooms.map((r) => `<option value="${esc(r.id)}"${r.id === b.room ? ' selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label>
      ${b.session
        ? `<div class="f">Status<p class="hint" id="bAuto"><span class="dot" style="background:${OA.STATUS[b.status].c}"></span> ${OA.STATUS[b.status].label}: read from the session on this computer, so it updates by itself.</p></div>`
        : `<div class="f">Status${seg('bStatus', statusMap(), b.status)}<p class="hint">${ext ? 'While this chat is open in a tab, Cubicle sets Working and Done by itself. You can set it too; it stays until the chat works again.' : "Chats added by link can't be followed yet, so set this yourself. Bots built from your sessions update by themselves."}</p></div>`}
      ${b.session ? `<div class="f">Tokens this month<p class="hint" id="bTokens">${OA.fmtTokens((b.usage && b.usage[OA.monthOf(Date.now())]) || 0)}</p></div>` : ''}
      <label class="f">Note<textarea id="bNote">${esc(b.note || '')}</textarea></label>
      <div class="row"><button class="btn small danger" type="button" data-act="delete">Delete bot</button></div>`;
  }

  // Tokens this month, read from the session files (desktop only). Link bots have no numbers.
  function usageHTML() {
    if (!desktop && !state.bots.some((b) => b.usage)) return '';
    const u = OA.usageReport(state, OA.monthOf(Date.now()));
    const bars = (rows, label) => rows.slice(0, 5).map((r) => `<div class="urow"><span>${esc(label(r))}</span><b>${OA.fmtTokens(r.n)}</b><i style="width:${Math.max(2, Math.round((r.n / u.total) * 100))}%"></i></div>`).join('');
    const body = u.total
      ? `<p class="utotal"><b>${OA.fmtTokens(u.total)}</b> tokens</p>
        <div class="usage"><h4>By room</h4>${bars(u.rooms, (r) => r.name)}<h4>By tool</h4>${bars(u.tools, (r) => r.name)}<h4>Busiest bots</h4>${bars(u.bots, (r) => r.name)}</div>`
      : '<p class="hint">No tokens yet this month from the sessions in your office.</p>';
    return `<h3>Tokens this month</h3><div id="usage">${body}</div><p class="hint">Counted from the Claude Code and Codex session files on this computer: new input and output, without cached reads. Chats added by link aren't counted.</p>`;
  }

  function settingsHTML() {
    const s = state.settings, p = OA.PROVIDERS[s.provider];
    const typeRows = Object.entries(state.types).map(([name, t]) => {
      const em = t.emblem || {};
      return `<div class="typerow" data-type="${esc(name)}"><svg viewBox="-17 -36 34 40" aria-hidden="true">${OA.character({ color: t.color }, false, em)}</svg>
        <b>${esc(name)}</b><input type="color" class="tColor" value="${esc(t.color)}" aria-label="${esc(name)} colour">
        <select class="tEmblem" aria-label="${esc(name)} emblem">${Object.entries(OA.EMBLEMS).map(([k, v]) => `<option value="${k}"${k === (em.type || 'none') ? ' selected' : ''}>${v}</option>`).join('')}</select>
        ${em.type === 'image' ? `<label class="btn small">Upload<input type="file" class="tImage" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden></label>` : `<input type="color" class="tEmColor" value="${esc(em.color || '#ffffff')}" aria-label="${esc(name)} emblem colour">`}</div>`;
    }).join('');
    return `${usageHTML()}<h3>Chat model</h3>${seg('sProvider', Object.fromEntries(Object.entries(OA.PROVIDERS).map(([k, v]) => [k, v.label])), s.provider)}
      <label class="f">Model<input type="text" id="sModel" value="${esc(s.models[s.provider] || p.model)}"></label>
      <label class="f">API key<input type="password" id="sKey" autocomplete="off" placeholder="${esc(p.keyHint)}" value="${esc(s.keys[s.provider] || '')}"></label>
      <p class="hint">Your key stays in this browser and is sent only to ${esc(p.label)}. ChatGPT goes through OpenRouter, because OpenAI doesn't accept calls straight from a browser.</p>
      <h3>Bot types</h3>
      <p class="hint">Each kind of chat gets its own colour and emblem. Cubicle ships no company logos; choose “My image” to upload your own.</p>
      ${typeRows}
      <h3>Office</h3><div class="row"><button class="btn small primary" type="button" data-act="bring">Bring in bots</button></div>${desktop ? `<label class="check"><input type="checkbox" id="sNotify"${s.notify ? ' checked' : ''}> Tell me when a bot needs me</label><p class="hint">A desktop notification when a bot from your sessions turns to “Needs you”.</p>` : ''}<label class="f">Office name<input type="text" id="sOffice" value="${esc(state.office)}"></label>
      <h3>Rooms</h3>${state.rooms.length ? state.rooms.map((r) => `<div class="row" data-room="${esc(r.id)}"><input type="color" class="rColor" value="${esc(r.color)}" aria-label="Room colour"><input type="text" class="rName" value="${esc(r.name)}" aria-label="Room name" style="flex:1"><select class="rTheme" aria-label="Room style" style="width:auto">${Object.entries(OA.THEMES).map(([k, v]) => `<option value="${k}"${k === r.theme ? ' selected' : ''}>${v}</option>`).join('')}</select><button class="btn small danger" type="button" data-act="delroom" aria-label="Delete ${esc(r.name)}" title="Delete room">Delete</button></div>
        <div class="items" data-room="${esc(r.id)}">${(r.items || []).filter((t) => OA.ITEMS[t]).map((t, i) => `<button type="button" class="item" data-act="delitem" data-i="${i}" aria-label="Remove ${esc(OA.ITEMS[t].label)}">${esc(OA.ITEMS[t].label)} <span aria-hidden="true">×</span></button>`).join('')}<select class="addItem" aria-label="Add something to ${esc(r.name)}"><option value="">+ Add a thing…</option>${Object.entries(OA.ITEMS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select></div>`).join('') : '<p class="hint">No rooms yet.</p>'}
      <h3>Backup</h3><p class="hint">Your rooms, bots and looks, to keep or to move to another computer or browser. Keys and the chat are left out. Importing replaces the office you have now.</p><div class="row">${desktop ? '' : '<button class="btn small primary" type="button" data-act="savefile">Save to a file</button>'}<button class="btn small" type="button" data-act="copy">Copy JSON</button><label class="btn small" style="display:inline-flex;align-items:center">Import<input type="file" id="sImport" accept="application/json" hidden></label>${desktop ? '<button class="btn small" type="button" data-act="scan">Scan my sessions</button>' : ''}${state.demo ? '<button class="btn small" type="button" data-act="exitdemo">Exit demo</button>' : '<button class="btn small" type="button" data-act="demo">Load demo</button>'}</div>
      <h3>Delete office</h3><p class="hint">Removes every room and bot and starts again with an empty office. Your chat model, key and bot types stay. Copy JSON first if you may want it back.</p><div class="row"><button class="btn small danger" type="button" data-act="clear" id="sClear">Delete office</button></div>`;
  }

  // A bot the user removed doesn't walk back in by itself when its session or chat moves on.
  const forget = (b) => { const id = b.session || b.chat || OA.chatIdOf(b.link); if (id) state.gone = [...new Set([...(state.gone || []), id])].slice(-500); };
  // Deletes a room; bots deleted with it are forgotten like any deleted bot.
  const dropRoom = (id, moveTo) => {
    const keep = moveTo && moveTo !== id && roomOf(moveTo);
    if (!keep) state.bots.filter((b) => b.room === id).forEach(forget);
    return OA.deleteRoom(state, id, moveTo);
  };

  // ---------- actions (shared by the UI and the chat) ----------
  function apply(a) {
    const ch = a.changes || {};
    if (a.type === 'add_bot') {
      const room = findRoom(a.room) || state.rooms[0];
      if (!room) return null;
      const b = { id: uid('b'), room: room.id, name: a.name || 'New bot', status: OA.STATUS[a.status] ? a.status : 'work', link: a.link || '', note: a.note || '', updated: a.updated || new Date().toISOString(), look: a.look || {} };
      if (a.kind) b.kind = a.kind;
      if (a.chat) b.chat = a.chat;
      if ('web' in a) { b.webName = b.name; b.webStatus = a.web; b.updated = a.updated; }
      if (a.session) { b.session = a.session; b.resume = a.resume || ''; if (a.usage) b.usage = a.usage; }
      state.bots.push(b); return 'Added bot: ' + b.name;
    }
    if (a.type === 'update_bot') {
      const b = botOf(a.id) || state.bots.find((x) => x.name === a.id); if (!b) return null;
      if (ch.room) { const r = findRoom(ch.room); if (r) b.room = r.id; }
      ['name', 'link', 'note'].forEach((k) => { if (k in ch) b[k] = ch[k]; });
      // Bots from a local session take their status from the session, never from the chat.
      if (OA.STATUS[ch.status] && !b.session) b.status = ch.status;
      if (ch.look) b.look = Object.assign({}, b.look, ch.look);
      if (!b.session) b.updated = new Date().toISOString();
      return 'Updated: ' + b.name;
    }
    if (a.type === 'remove_bot') { const b = botOf(a.id); if (!b) return null; forget(b); state.bots = state.bots.filter((x) => x !== b); return 'Removed: ' + b.name; }
    if (a.type === 'add_room') { const r = { id: a.id && !roomOf(a.id) ? String(a.id) : uid('r'), name: a.name || 'New room', color: a.color || COLORS[state.rooms.length % COLORS.length], theme: OA.THEMES[a.theme] ? a.theme : 'lounge' }; state.rooms.push(r); return 'Added room: ' + r.name; }
    if (a.type === 'update_room') { const r = findRoom(a.id); if (!r) return null; ['name', 'color'].forEach((k) => { if (ch[k]) r[k] = ch[k]; }); if (OA.THEMES[ch.theme]) r.theme = ch.theme; return 'Updated room: ' + r.name; }
    if (a.type === 'add_item' || a.type === 'remove_item') {
      const r = findRoom(a.room); if (!r) return null;
      const n = Math.max(1, Math.min(7, parseInt(a.count, 10) || 1));
      let res = null;
      for (let k = 0; k < n; k++) { res = a.type === 'add_item' ? OA.addItem(r, a.item) : OA.removeItem(r, a.item); if (!res.ok) break; }
      return res && (res.ok || n === 1) ? res.msg : (res ? res.msg : null);
    }
    if (a.type === 'remove_room') {
      const r = findRoom(a.id); if (!r) return null;
      const res = dropRoom(r.id, findRoom(a.move_to)?.id);
      if (ui.sel && !botOf(ui.sel)) ui.sel = null;
      return 'Removed room: ' + r.name + (res.moved ? ` (${res.moved} ${res.moved === 1 ? 'bot' : 'bots'} moved to ${res.to.name})` : '');
    }
    if (a.type === 'update_type') {
      const name = Object.keys(state.types).find((k) => k.toLowerCase() === String(a.name || '').toLowerCase()); if (!name) return null;
      const t = state.types[name]; if (ch.color) t.color = ch.color;
      if (ch.emblem && OA.EMBLEMS[ch.emblem.type] && ch.emblem.type !== 'image') t.emblem = Object.assign({}, t.emblem, ch.emblem);
      return 'Updated type: ' + name;
    }
    return null;
  }

  async function send(text) {
    const s = state.settings, p = OA.PROVIDERS[s.provider], key = s.keys[s.provider];
    state.chat.push({ role: 'user', content: text });
    if (!key) { state.chat.push({ role: 'assistant', content: `To talk to ${p.label}, add your API key in Settings.`, err: true }); save(); renderTab(); return; }
    ui.busy = true; renderTab();
    try {
      const history = state.chat.filter((m) => !m.err).slice(-12).map((m) => ({ role: m.role, content: m.content }));
      const out = OA.parseReply(await p.call(key, s.models[s.provider] || p.model, OA.systemPrompt(state), history));
      const done = out.actions.map(apply).filter(Boolean);
      state.chat.push({ role: 'assistant', content: out.reply || (done.length ? 'Done.' : 'I’m not sure what to change.'), actions: done });
    } catch (e) {
      state.chat.push({ role: 'assistant', content: p.label + ' error: ' + e.message, err: true });
    }
    ui.busy = false; save(); render();
  }

  // ---------- dialogs ----------
  const dlg = $('dlg'), form = $('dlgForm');
  function openAddBot() {
    if (!state.rooms.length) { openAddRoom(); return; }
    form.innerHTML = `<h2>New bot</h2>
      <label class="f">Chat link<input type="url" id="nLink" placeholder="https://chatgpt.com/c/…" required></label>
      <div class="detect" id="nDetect">Paste a link from ChatGPT, Claude, Gemini or any other tool.</div>
      <label class="f">Name<input type="text" id="nName" placeholder="What is this chat about?"></label>
      <label class="f">Room<select id="nRoom">${state.rooms.map((r) => `<option value="${esc(r.id)}"${r.id === ui.room ? ' selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label>
      <div class="end"><button class="btn primary" type="submit">Add to office</button><button class="btn" type="button" data-act="cancel">Cancel</button></div>`;
    form.dataset.kind = 'bot'; dlg.showModal();
  }
  function openAddRoom() {
    form.innerHTML = `<h2>New room</h2>
      <label class="f">Project name<input type="text" id="rnName" placeholder="e.g. Research" required></label>
      <div class="f">Style${seg('rnTheme', OA.THEMES, 'factory')}</div>
      <div class="f">Colour${swatches('rnColor', COLORS, COLORS[state.rooms.length % COLORS.length])}</div>
      <div class="end"><button class="btn primary" type="submit">Add room</button><button class="btn" type="button" data-act="cancel">Cancel</button></div>`;
    form.dataset.kind = 'room'; dlg.showModal();
  }

  // Deleting a room asks first, and offers to move its bots to another room instead of losing them.
  function openDeleteRoom(id) {
    const r = roomOf(id); if (!r) return;
    const n = state.bots.filter((b) => b.room === id).length, others = state.rooms.filter((x) => x !== r);
    const bots = n === 1 ? '1 bot' : n + ' bots';
    form.innerHTML = `<h2>Delete ${esc(r.name)}?</h2>
      ${!n ? '<p class="hint">This room has no bots. Its things go with it.</p>'
        : others.length ? `<p class="hint">This room has ${bots}. What should happen to ${n === 1 ? 'it' : 'them'}?</p>
        <label class="check"><input type="radio" name="dBots" value="move" checked> <span style="white-space:nowrap">Move them to</span> <select id="dMove" style="width:auto;min-width:0" aria-label="Room to move the bots to">${others.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></label>
        <label class="check"><input type="radio" name="dBots" value="delete"> Delete ${n === 1 ? 'it' : 'them'} too</label>`
        : `<p class="hint">This is your only room, so its ${bots} will be deleted with it.</p>`}
      <p class="hint">This can't be undone.</p>
      <div class="end"><button class="btn danger" type="submit">Delete room</button><button class="btn" type="button" data-act="cancel">Cancel</button></div>`;
    form.dataset.kind = 'delroom'; form.dataset.room = id; dlg.showModal();
  }

  // ---------- build from local sessions (desktop) ----------
  // `from` is where the plan's entries came from: 'local' (sessions on this computer), 'web' (chats
  // the extension saw) or an export ('Claude', 'ChatGPT').
  let plan = null, sessions = [], from = 'local';
  async function scan() {
    if (ext) { sessions = web; from = 'web'; openPlan(12); return; }
    try { sessions = await invoke('local_sessions'); } catch (e) { sessions = []; }
    from = 'local'; openPlan(6);
  }
  function openPlan(perRoom) {
    plan = OA.buildPlan(sessions, state, perRoom);
    // New projects first; rooms that are already here stay as they are unless ticked.
    if (from === 'web') plan.rooms.sort((a, b) => !!a.existing - !!b.existing);
    const found = sessions.length, n = plan.rooms.length, local = from === 'local', seen = from === 'web';
    const what = local ? (found === 1 ? 'session' : 'sessions') : (found === 1 ? 'chat' : 'chats');
    form.innerHTML = `<h2>${local ? 'Build from my sessions' : seen ? 'Your chats are here' : `Bring in your ${esc(from)} chats`}</h2>
      ${n ? `<p class="hint">${local ? `Found ${found} ${what} from Claude Code and Codex on this computer. Each project folder becomes a room.` : seen ? `Found ${found} ${what} in ChatGPT, Claude and Gemini. Each project becomes a room with a bot that opens it, and the rest share a room per tool. Cubicle learns which chats belong to a project when you open the project or the chat. After this, chats you open join their room by themselves.` : `Found ${found} ${what} in your ${esc(from)} export. ${plan.rooms.length > 1 ? 'Each project becomes a room.' : 'They move into one room.'} Each bot opens its chat in ${esc(from)}.`} Untick what you don't want.</p>
      <label class="f">Bots per room (newest first)<input type="number" id="pPer" min="1" max="50" value="${perRoom}"></label>
      <ul class="plan">${plan.rooms.map((r, i) => `<li><label><input type="checkbox" class="pRoom" value="${esc(r.key)}"${i < (seen ? 12 : 8) && !(seen && r.existing) ? ' checked' : ''}>
        <b>${esc(r.name)}</b> <span class="hint">${r.existing ? 'existing room' : 'new room'} · ${r.sessions.length} of ${r.total} ${what}</span></label>
        <div class="pTitles">${r.sessions.slice(0, 3).map((s) => `<span dir="auto">${esc(s.title)}</span>`).join('')}${r.sessions.length > 3 ? `<span>+${r.sessions.length - 3} more</span>` : ''}</div></li>`).join('')}</ul>`
      : `<p class="hint">${seen ? (found ? 'Every chat Cubicle has seen is already in your office.' : 'No chats yet. Open ChatGPT, Claude or Gemini in another tab, and reload it if it was already open.') : !local ? `Every chat in this export is already in your office.` : found ? 'Every session on this computer is already in your office.' : 'No Claude Code or Codex sessions were found in ~/.claude or ~/.codex.'}</p>`}
      <p class="hint">${local ? 'Sessions are only read on this computer.' : seen ? 'Only names, links and whether a chat is working are read, never your messages.' : 'The export is read in this browser.'} Nothing is uploaded.</p>
      <div class="end">${n ? '<button class="btn primary" type="submit">Build office</button>' : ''}<button class="btn" type="button" data-act="cancel">${n ? 'Cancel' : 'Close'}</button></div>`;
    form.dataset.kind = 'plan'; if (!dlg.open) dlg.showModal();
  }
  // ---------- bring in bots ----------
  // The office's front desk: every way a chat can join, in one place. Coding agents on this
  // computer come in by themselves (desktop); Claude.ai and ChatGPT don't let other apps list
  // your chats, so they come in from the export each one gives you; anything else by its link.
  const EXPORTS = {
    Claude: { where: 'Settings › Privacy', url: 'https://claude.ai/settings/data-privacy-controls' },
    ChatGPT: { where: 'Settings › Data controls', url: 'https://chatgpt.com/#settings/DataControls' },
  };
  function openBringIn(note) {
    const desk = (name, title, body, actions) => `<li class="desk" data-from="${esc(name)}">${typeChar(name)}<div><b>${title}</b><p class="hint">${body}</p><div class="row">${actions}</div></div></li>`;
    const exp = (name) => desk(name, `${name} chats`,
      `${name} doesn't let other apps see your chats, so they come in with your export. In ${name}, open <a href="${EXPORTS[name].url}" target="_blank" rel="noopener">${EXPORTS[name].where}</a> › <b>Export data</b>, and bring in the ZIP it emails you.`,
      `<label class="btn small primary">Bring in the ZIP<input type="file" class="bExport" accept=".zip,.json,application/zip,application/json" hidden></label>`);
    form.innerHTML = `<h2>Bring in bots</h2>
      <p class="hint">Every chat becomes a bot with a desk in your office. Where are they coming from?</p>
      ${note ? `<p class="note" role="alert">${esc(note)}</p>` : ''}
      <ul class="desks">
        ${ext ? desk('ChatGPT', 'ChatGPT, Claude and Gemini', 'They come in by themselves: a chat you open takes a desk in its project’s room, and one from a new project waits at the door.', '<button class="btn small primary" type="button" data-act="scan">Choose rooms</button>')
          : desktop ? '' : desk('ChatGPT', 'ChatGPT, Claude and Gemini, by themselves', 'The browser extension (a trial version) brings your chats and projects into its own office, with no links and no exports.', '<a class="btn small" href="https://cubicle-ai.com/#extension" target="_blank" rel="noopener">Get the extension</a>')}
        ${desk('Claude Code', 'Claude Code and Codex', desktop
          ? 'They come in by themselves: a new session takes a desk in its project’s room, and one from a new project waits at the door.'
          : 'They come in by themselves in the desktop app, which reads the sessions on your computer and keeps their status up to date.',
          desktop ? '<button class="btn small primary" type="button" data-act="scan">Choose rooms</button>' : '<a class="btn small" href="https://cubicle-ai.com/#download" target="_blank" rel="noopener">Get the desktop app</a>')}
        ${exp('Claude')}
        ${exp('ChatGPT')}
        ${desk('Other', 'Gemini, Grok or any other chat', 'Copy the chat’s link and it gets its own bot.', '<button class="btn small" type="button" data-act="bylink">Add by link</button>')}
      </ul>
      <p class="hint">You can also drop an export anywhere on the office. It is read in this browser; nothing is uploaded.</p>
      <div class="end"><button class="btn" type="button" data-act="cancel">Close</button></div>`;
    form.dataset.kind = 'bring'; if (!dlg.open) dlg.showModal();
  }
  async function bringExport(file) {
    try {
      const out = await OA.readExport(file);
      sessions = out.chats; from = out.tool; openPlan(12);
    } catch (e) { openBringIn(`Couldn't bring in ${file.name}: ${e.message}.`); }
  }
  // Drop an export on the page.
  addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
  addEventListener('drop', (e) => { const f = e.dataTransfer?.files?.[0]; if (!f) return; e.preventDefault(); bringExport(f); });

  if (desktop) {
    $('find').placeholder = 'Search names and inside your Claude Code and Codex sessions';
    $('emptyOffice').querySelector('.row').insertAdjacentHTML('afterbegin', '<button class="btn primary" type="button" data-act="scan">Build from my sessions</button>');
    $('emptyOffice').querySelectorAll('.row .primary:not([data-act=scan])').forEach((b) => b.classList.remove('primary'));
    // Keep bots that came from local sessions up to date.
    const refresh = async () => {
      try {
        const before = Object.fromEntries(state.bots.map((b) => [b.id, b.status]));
        const list = await invoke('local_sessions');
        local = list || [];
        // First run: offer to build the office straight away, once.
        if (!state.autoSince) {
          state.autoSince = Date.now(); save();
          if (!state.rooms.length && !state.demo && list.length && !dlg.open) { sessions = list; from = 'local'; openPlan(6); }
        }
        const { join, door } = state.demo ? { join: [], door: [] } : OA.arrivals(list, state);
        join.forEach(apply);
        showDoor(door.length);
        if (!OA.refreshFromSessions(state, list) && !join.length) return;
        save(); render();
        if (state.settings.notify) {
          for (const b of OA.turnedToWait(before, state.bots)) {
            const room = state.rooms.find((r) => r.id === b.room);
            invoke('plugin:notification|notify', { options: { title: `${b.name} needs you`, body: [kindOf(b), room && room.name].filter(Boolean).join(' · ') } }).catch(() => {});
          }
        }
      } catch (e) { /* ignore */ }
    };
    refresh(); setInterval(refresh, 15000);
    $('door').addEventListener('click', scan);
    // Links open in the user's browser, not inside the app window.
    document.addEventListener('click', (e) => { const a = e.target.closest('a[target=_blank]'); if (a) { e.preventDefault(); openLink(a.href); } });
  }

  if (ext) {
    meet = async () => {
      const { chats } = await ext.storage.local.get('chats');
      web = OA.webList(chats, Date.now());
      if (state.demo || !web.length) return;
      // The first time, offer to build the office, once the user is here to see it.
      if (!state.autoSince) {
        if (document.visibilityState !== 'visible' || dlg.open) return;
        state.autoSince = Date.now(); save();
        if (!state.rooms.length) scan();
      }
      const { join, door } = OA.arrivals(web, state);
      join.forEach(apply);
      showDoor(door.length);
      if (!OA.refreshFromWeb(state, web) && !join.length) return;
      save();
      // Don't redraw a form the user is typing in; the next look catches up.
      if (document.activeElement?.closest?.('#tabbody')) renderList(); else render();
    };
    meet(); setInterval(meet, 30000);
    ext.storage.onChanged.addListener((ch) => { if (ch.chats) meet(); });
    document.addEventListener('visibilitychange', () => meet());
    $('door').addEventListener('click', scan);
  }

  // Sessions from a project with no room yet wait at the door, in the header.
  function showDoor(n) {
    const d = $('door'); d.hidden = !n;
    d.textContent = n === 1 ? '1 new bot at the door' : n + ' new bots at the door';
  }

  // ---------- events ----------
  const select = (id) => { ui.sel = id; render(); };
  const setLook = (b, patch) => { b.look = Object.assign({}, b.look, patch); Object.keys(b.look).forEach((k) => b.look[k] === undefined && delete b.look[k]); };

  svg.addEventListener('click', (e) => {
    const g = e.target.closest('.bot'); if (g) { select(g.dataset.b); return; }
    const r = e.target.closest('.room'); if (r && ui.room !== r.dataset.r) { ui.room = r.dataset.r; render(); }
  });
  svg.addEventListener('keydown', (e) => { const g = e.target.closest('.bot'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); select(g.dataset.b); } });
  $('nav').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.act === 'delroom') { openDeleteRoom(ui.room); return; }
    ui.room = b.dataset.room; render();
  });
  $('filters').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { ui.filter = b.dataset.f; renderList(); } });
  $('find').addEventListener('input', (e) => { ui.find = e.target.value; findInside(); renderList(); });
  $('others').addEventListener('click', (e) => {
    const b = e.target.closest('[data-resume]'); if (!b) return;
    const say = b.querySelector('span'), done = (t) => { say.textContent = t; };
    navigator.clipboard?.writeText(b.dataset.resume).then(() => done('Copied. Paste it in a terminal.'), () => done(b.dataset.resume));
  });
  $('types').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { ui.type = ui.type === b.dataset.t ? 'all' : b.dataset.t; renderList(); } });
  $('list').addEventListener('click', (e) => { const c = e.target.closest('.chip'); if (c) select(c.dataset.b); });
  $('card').addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'close') select(null);
    if (a === 'edit') { ui.tab = 'bot'; renderTab(); }
    if (a === 'resume') { const btn = e.target.closest('button'), b = botOf(ui.sel); navigator.clipboard?.writeText(b.resume).then(() => { btn.textContent = 'Copied'; }, () => { btn.textContent = b.resume; }); }
  });
  $('emptyOffice').addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'room') openAddRoom();
    if (a === 'demo') enterDemo();
    if (a === 'scan') scan();
    if (a === 'bring') openBringIn();
  });
  document.querySelector('.tabs').addEventListener('click', (e) => { const t = e.target.closest('button'); if (t) { ui.tab = t.dataset.tab; renderTab(); } });
  $('addBot').addEventListener('click', openAddBot);
  $('bringIn').addEventListener('click', () => openBringIn());
  $('addRoom').addEventListener('click', openAddRoom);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !dlg.open) { ui.sel = null; ui.room = 'all'; render(); } });

  const body = $('tabbody');
  body.addEventListener('submit', (e) => { if (e.target.id !== 'chatForm') return; e.preventDefault(); const t = $('chatInput').value.trim(); if (t && !ui.busy) send(t); });
  body.addEventListener('keydown', (e) => { if (e.target.id === 'chatInput' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); body.querySelector('#chatForm').requestSubmit(); } });
  body.addEventListener('change', (e) => {
    const t = e.target, b = botOf(ui.sel), s = state.settings;
    if (t.id === 'chatProvider') { s.provider = t.value; save(); renderTab(); return; }
    if (b && t.id === 'bName') b.name = t.value.trim() || b.name;
    if (b && t.id === 'bLink') b.link = t.value.trim();
    if (b && t.id === 'bRoom') b.room = t.value;
    if (b && t.id === 'bNote') b.note = t.value;
    if (b && t.closest('#lColor') && t.type === 'color') setLook(b, { color: t.value });
    if (b && t.closest('#lAccColor') && t.type === 'color') setLook(b, { accColor: t.value });
    if (t.id === 'sModel') s.models[s.provider] = t.value.trim();
    if (t.id === 'sKey') s.keys[s.provider] = t.value.trim();
    if (t.id === 'sOffice') state.office = t.value.trim() || state.office;
    if (t.id === 'sNotify') {
      s.notify = t.checked;
      if (t.checked) invoke('plugin:notification|request_permission').then((p) => { if (p === 'denied') { s.notify = false; t.checked = false; save(); alertRow(t.parentElement, 'Notifications are turned off for Cubicle in your system settings.'); } }).catch(() => {});
    }
    if (t.classList.contains('addItem') && t.value) {
      const r = roomOf(t.closest('[data-room]').dataset.room), res = OA.addItem(r, t.value);
      if (!res.ok) alertRow(t.parentElement, res.msg);
      else { save(); render(); renderTab(); }
      return;
    }
    const row = t.closest('[data-room]');
    if (row && ui.tab === 'settings') { const r = roomOf(row.dataset.room); if (t.classList.contains('rName')) r.name = t.value.trim() || r.name; if (t.classList.contains('rColor')) r.color = t.value; if (t.classList.contains('rTheme')) r.theme = t.value; }
    const trow = t.closest('[data-type]');
    if (trow) {
      const ty = state.types[trow.dataset.type];
      if (t.classList.contains('tColor')) ty.color = t.value;
      if (t.classList.contains('tEmblem')) ty.emblem = Object.assign({}, ty.emblem, { type: t.value });
      if (t.classList.contains('tEmColor')) ty.emblem = Object.assign({}, ty.emblem, { color: t.value });
      if (t.classList.contains('tImage') && t.files[0]) {
        if (t.files[0].size > 200000) { alertRow(trow, 'Image is over 200 KB'); return; }
        const rd = new FileReader(); rd.onload = () => { ty.emblem = { type: 'image', src: rd.result }; save(); render(); }; rd.readAsDataURL(t.files[0]); return;
      }
    }
    if (t.id === 'sImport' && t.files[0]) {
      const row = t.closest('.row'), file = t.files[0], name = file.name;
      t.value = ''; // so the same file can be picked again
      const wrong = () => alertRow(row, `${name} is not a Cubicle backup, so nothing changed.`);
      file.text().then((x) => { try { const j = JSON.parse(x); if (!Array.isArray(j.rooms) || !Array.isArray(j.bots)) wrong(); else { state = Object.assign(empty(), j, { demo: false, settings: state.settings }); state.types = Object.assign(DEFAULT_TYPES(), j.types); save(); render(); } } catch (err) { wrong(); } });
      return;
    }
    if (b) b.updated = new Date().toISOString();
    save(); render();
  });
  const backup = () => { const { settings, chat, ...data } = state; return JSON.stringify(data, null, 2); };
  function alertRow(row, msg) { const p = document.createElement('p'); p.className = 'hint'; p.textContent = msg; row.after(p); }
  body.addEventListener('click', (e) => {
    const btn = e.target.closest('button'); if (!btn) return;
    const b = botOf(ui.sel), s = state.settings, segEl = btn.closest('.seg, .swatches');
    if (segEl && btn.dataset.v) {
      const v = btn.dataset.v, id = segEl.id;
      if (id === 'sProvider') s.provider = v;
      if (b && id === 'bStatus' && !b.session) { b.status = v; b.updated = new Date().toISOString(); }
      if (b && id === 'lShape') setLook(b, { shape: v });
      if (b && id === 'lEyes') setLook(b, { eyes: v });
      if (b && id === 'lAcc') setLook(b, { acc: v });
      if (b && id === 'lColor') setLook(b, { color: v === 'type' ? undefined : v });
      if (b && id === 'lAccColor') setLook(b, { accColor: v });
      save(); render(); return;
    }
    const act = btn.dataset.act;
    if (act === 'new') openAddBot();
    if (act === 'scan') scan();
    if (act === 'delete' && b) { forget(b); state.bots = state.bots.filter((x) => x !== b); ui.sel = null; save(); render(); }
    if (act === 'bring') openBringIn();
    if (act === 'describe' && b) { const d = $('lDescribe').value.trim(); if (d) { ui.tab = 'chat'; send(`Redesign the look of the bot "${b.name}" (id: ${b.id}): ${d}`); } }
    if (act === 'delitem') { const r = roomOf(btn.closest('[data-room]').dataset.room); r.items.splice(+btn.dataset.i, 1); save(); render(); renderTab(); }
    if (act === 'delroom') openDeleteRoom(btn.closest('[data-room]').dataset.room);
    if (act === 'savefile') {
      const a = document.createElement('a'), url = URL.createObjectURL(new Blob([backup()], { type: 'application/json' }));
      a.href = url; a.download = `cubicle-${new Date().toISOString().slice(0, 10)}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
    if (act === 'copy') { navigator.clipboard?.writeText(backup()).then(() => { btn.textContent = 'Copied'; }, () => { btn.textContent = 'Copy blocked'; }); }
    if (act === 'demo') enterDemo();
    if (act === 'exitdemo') exitDemo();
    if (act === 'clear' && !btn.dataset.sure) { btn.dataset.sure = '1'; btn.textContent = 'Click again to delete everything'; setTimeout(() => { if (btn.isConnected) { delete btn.dataset.sure; btn.textContent = 'Delete office'; } }, 4000); return; }
    if (act === 'clear') { const keep = state.settings; state = empty(); state.settings = keep; ui.sel = null; ui.room = 'all'; save(); render(); }
  });

  form.addEventListener('input', (e) => {
    if (e.target.id === 'pPer') { const v = +e.target.value; if (v >= 1 && v <= 50) { const keep = new Set([...form.querySelectorAll('.pRoom:checked')].map((x) => x.value)); openPlan(v); form.querySelectorAll('.pRoom').forEach((x) => { x.checked = keep.has(x.value); }); } return; }
    if (e.target.id !== 'nLink') return;
    const v = e.target.value.trim(), ty = typeOf(v), t = typeStyle(ty);
    $('nDetect').innerHTML = v ? `<svg viewBox="-17 -36 34 40" aria-hidden="true">${OA.character({ color: t.color }, false, t.emblem)}</svg> Detected: <b>${esc(ty)}</b>` : 'Paste a link from ChatGPT, Claude, Gemini or any other tool.';
  });
  form.addEventListener('click', (e) => {
    const btn = e.target.closest('button'); if (!btn) return;
    if (btn.dataset.act === 'cancel') { dlg.close(); return; }
    if (btn.dataset.act === 'scan') { scan(); return; }
    if (btn.dataset.act === 'bylink') { dlg.close(); openAddBot(); return; }
    const segEl = btn.closest('.seg, .swatches'); if (segEl && btn.dataset.v) segEl.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === btn));
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const pick = (id) => form.querySelector(`#${id} [aria-pressed=true]`)?.dataset.v;
    if (form.dataset.kind === 'bring') return;
    if (form.dataset.kind === 'plan') {
      const pick = new Set([...form.querySelectorAll('.pRoom:checked')].map((x) => x.value));
      OA.planActions(plan, pick, state).forEach(apply);
      ui.room = 'all'; ui.sel = null;
    } else if (form.dataset.kind === 'delroom') {
      const move = form.querySelector('input[name=dBots]:checked')?.value === 'move';
      dropRoom(form.dataset.room, move ? $('dMove').value : null);
      if (ui.sel && !botOf(ui.sel)) ui.sel = null;
      if (ui.room === form.dataset.room) ui.room = 'all';
    } else if (form.dataset.kind === 'bot') {
      const link = $('nLink').value.trim(), ty = typeOf(link);
      apply({ type: 'add_bot', link, name: $('nName').value.trim() || (ty !== 'Other' ? ty + ' chat' : 'New bot'), room: $('nRoom').value, status: 'wait' });
      ui.sel = state.bots[state.bots.length - 1].id;
    } else {
      const custom = form.querySelector('#rnColor input[type=color]');
      apply({ type: 'add_room', name: $('rnName').value.trim(), theme: pick('rnTheme'), color: pick('rnColor') || custom.value });
    }
    dlg.close(); save(); render();
    if (meet) meet(); // a new project's room takes in its chats that were waiting elsewhere
  });
  form.addEventListener('change', (e) => { if (e.target.classList.contains('bExport') && e.target.files[0]) bringExport(e.target.files[0]); });
  form.addEventListener('change', (e) => { if (e.target.type === 'color') e.target.closest('.swatches')?.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false')); });

  $('demoBar').addEventListener('click', (e) => { if (e.target.closest('[data-act=exitdemo]')) exitDemo(); });

  render();
})();
