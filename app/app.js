// Cubicle app: state, editing, chat and the office view.
(function () {
  const OA = window.OA, esc = OA.esc;
  const KEY = 'cubicle.v1';
  const $ = (id) => document.getElementById(id);
  const uid = (p) => p + '_' + Math.random().toString(36).slice(2, 8);
  const COLORS = ['#3a7bd5', '#e39a24', '#e2574f', '#21998e', '#7a5af5', '#d9539a', '#5c8f2f', '#3b3f4e'];
  const ACC_COLORS = ['#f2a33a', '#e2574f', '#3a7bd5', '#fbfbf7', '#2b2833', '#f2c14e'];

  const PROVIDERS_BY_HOST = [
    [/chatgpt\.com|chat\.openai\.com/, 'ChatGPT'], [/claude\.ai\/code/, 'Claude Code'], [/claude\.ai/, 'Claude'],
    [/gemini\.google\.com|aistudio\.google\.com/, 'Gemini'], [/grok\.com|x\.com\/i\/grok/, 'Grok'],
    [/perplexity\.ai/, 'Perplexity'], [/copilot\.microsoft\.com/, 'Copilot'], [/notebooklm\.google/, 'NotebookLM'],
  ];
  const detect = (link) => { for (const [re, n] of PROVIDERS_BY_HOST) if (re.test(link || '')) return n; return link ? 'אחר' : ''; };

  const now = Date.now(), ago = (h) => new Date(now - h * 3.6e6).toISOString();
  function sample() {
    return {
      v: 1, office: 'המשרד שלי',
      rooms: [
        { id: 'sf', name: 'Software Factory', color: '#3a7bd5', theme: 'factory' },
        { id: 'dc', name: 'Digital-Courses', color: '#e39a24', theme: 'class' },
        { id: 'cc', name: 'Content Creation', color: '#e2574f', theme: 'studio' },
      ],
      bots: [
        { id: 'b1', room: 'sf', name: 'PRD לממשק הניהול', status: 'wait', link: 'https://claude.ai/chat/sample-prd', note: 'צריך לאשר את רשימת המסכים לפני שממשיכים.', updated: ago(3), look: { shape: 'box', eyes: 'dot', acc: 'glasses', accColor: '#2b2833' } },
        { id: 'b2', room: 'sf', name: 'סקירת קוד: שירות תשלומים', status: 'work', link: 'https://claude.ai/code/sample-review', note: 'עובר על 14 קבצים ששונו.', updated: ago(0.2), look: { shape: 'blob', eyes: 'visor', acc: 'headphones', accColor: '#f2a33a' } },
        { id: 'b3', room: 'sf', name: 'השוואת כלי CI', status: 'done', link: 'https://chatgpt.com/c/sample-ci', note: 'טבלת השוואה של ארבעה כלים.', updated: ago(30), look: { shape: 'round' } },
        { id: 'b4', room: 'sf', name: 'מפת דרכים 2027', status: 'done', link: 'https://gemini.google.com/app/sample-roadmap', note: 'ארבעה רבעונים ושלושה שערי החלטה.', updated: ago(80), look: { shape: 'tall', acc: 'antenna', accColor: '#e2574f' } },
        { id: 'b5', room: 'sf', name: 'תסריט דמו למוצר', status: 'wait', link: 'https://chatgpt.com/c/sample-demo', note: 'מחכה לבחירה בין שתי גרסאות פתיחה.', updated: ago(20), look: { shape: 'blob', eyes: 'wide' } },
        { id: 'b6', room: 'dc', name: 'מבנה הקורס: 6 פרקים', status: 'done', link: 'https://claude.ai/chat/sample-course', note: 'שישה פרקים עם תרגול בסוף כל אחד.', updated: ago(50), look: { shape: 'blob', acc: 'crown', accColor: '#f2c14e' } },
        { id: 'b7', room: 'dc', name: 'מצגת לשיעור 1', status: 'work', link: 'https://gemini.google.com/app/sample-deck', note: '12 שקפים מתוך 20.', updated: ago(0.5), look: { shape: 'box', eyes: 'happy' } },
        { id: 'b8', room: 'dc', name: 'שאלות לתרגול', status: 'sched', link: 'https://chatgpt.com/c/sample-quiz', note: 'נשלח לסטודנטים כל יום ראשון ב-09:00.', updated: ago(12), look: { shape: 'round', acc: 'bow', accColor: '#e2574f' } },
        { id: 'b9', room: 'cc', name: 'פוסטים ללינקדאין, שבוע 51', status: 'wait', link: 'https://claude.ai/chat/sample-posts', note: 'שלוש טיוטות, צריך לבחור אחת.', updated: ago(5), look: { shape: 'blob', acc: 'headphones', accColor: '#3a7bd5' } },
        { id: 'b10', room: 'cc', name: 'כתוביות לסרטון', status: 'done', link: 'https://chatgpt.com/c/sample-subs', note: 'קובץ SRT מוכן.', updated: ago(40), look: { shape: 'tall' } },
        { id: 'b11', room: 'cc', name: 'רעיונות לניוזלטר', status: 'done', link: 'https://gemini.google.com/app/sample-news', note: 'עשרה רעיונות, שלושה מסומנים.', updated: ago(70), look: { shape: 'box', acc: 'glasses', accColor: '#e2574f' } },
        { id: 'b12', room: 'cc', name: 'תמונת כותרת לפוסט', status: 'work', link: 'https://chatgpt.com/c/sample-123', note: 'שתי גרסאות ראשונות מוכנות.', updated: ago(0.1), look: { shape: 'blob', eyes: 'happy', acc: 'cap', accColor: '#f2a33a' } },
      ],
      chat: [
        { role: 'user', content: 'תוסיף בוט לחדר Content Creation: https://chatgpt.com/c/sample-123\nזו תמונת כותרת לפוסט, עדיין בעבודה. ותן לו כובע כתום 🙂' },
        { role: 'assistant', content: 'הוספתי את "תמונת כותרת לפוסט" לחדר Content Creation, בסטטוס בעבודה, עם כובע כתום ועיניים שמחות.', actions: ['נוסף בוט: תמונת כותרת לפוסט'] },
        { role: 'user', content: 'הסקירה של שירות התשלומים עברה לקלוד קוד, תשים לו אוזניות' },
        { role: 'assistant', content: 'עדכנתי את "סקירת קוד: שירות תשלומים": קישור ל-Claude Code ואוזניות כתומות.', actions: ['עודכן: סקירת קוד: שירות תשלומים'] },
      ],
      settings: { provider: 'anthropic', models: {}, keys: {} },
      sample: true,
    };
  }

  let state;
  try { state = JSON.parse(localStorage.getItem(KEY)) || sample(); } catch (e) { state = sample(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage off */ } };

  let ui = { room: 'all', filter: 'all', sel: null, tab: 'chat', busy: false };
  let views = { all: [0, 0, 1, 1], rooms: {} }, vb = null, raf = 0;
  const svg = $('map');

  const roomOf = (id) => state.rooms.find((r) => r.id === id);
  const findRoom = (v) => state.rooms.find((r) => r.id === v || r.name.toLowerCase() === String(v || '').toLowerCase());
  const botOf = (id) => state.bots.find((b) => b.id === id);
  const lookOf = (b) => Object.assign({ color: roomOf(b.room)?.color || '#7a5af5' }, b.look);
  const when = (iso) => { if (!iso) return ''; const d = (Date.now() - new Date(iso)) / 6e4; if (d < 60) return 'לפני ' + Math.max(1, Math.round(d)) + ' דק׳'; if (d < 1440) return 'לפני ' + Math.round(d / 60) + ' שע׳'; const n = Math.round(d / 1440); return n === 1 ? 'אתמול' : 'לפני ' + n + ' ימים'; };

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
    views = OA.renderOffice(svg, state, ui.sel);
    if (ui.room !== 'all' && !roomOf(ui.room)) ui.room = 'all';
    go(ui.room === 'all' ? views.all : views.rooms[ui.room]);
    $('officeName').textContent = state.office;
    const n = (s) => state.bots.filter((b) => b.status === s).length;
    $('counts').innerHTML = `${state.rooms.length} חדרים · ${state.bots.length} בוטים · <b>${n('wait')} מחכים לך</b> · ${n('work')} בעבודה`;
    $('nav').innerHTML = `<button type="button" id="room-all" data-room="all" aria-pressed="${ui.room === 'all'}">כל המשרד</button>` +
      state.rooms.map((r) => `<button type="button" id="room-${esc(r.id)}" data-room="${esc(r.id)}" aria-pressed="${ui.room === r.id}"><span class="sw" style="background:${esc(r.color)}"></span>${esc(r.name)}</button>`).join('');
    renderCard(); renderList(); renderTab();
  }

  function renderCard() {
    const c = $('card'), b = botOf(ui.sel);
    if (!b) { c.classList.remove('on'); return; }
    const r = roomOf(b.room), st = OA.STATUS[b.status], prov = detect(b.link);
    c.innerHTML = `<button class="x" type="button" data-act="close" aria-label="סגירה">×</button>
      <div class="row"><span class="tag" style="background:${esc(r?.color)}">${esc(r?.name)}</span><span class="tag" style="background:${st.c}">${st.he}</span>${prov ? `<span class="tag prov">${esc(prov)}</span>` : ''}<span class="when">${when(b.updated)}</span></div>
      <h2>${esc(b.name)}</h2>${b.note ? `<p>${esc(b.note)}</p>` : ''}
      <div class="row">${b.link ? `<a class="go" href="${esc(b.link)}" target="_blank" rel="noopener">פתיחת השיחה</a>` : ''}<button class="btn small" type="button" data-act="edit">עריכה</button></div>`;
    c.classList.add('on');
  }

  function renderList() {
    const counts = (k) => (k === 'all' ? state.bots.length : state.bots.filter((b) => b.status === k).length);
    $('filters').innerHTML = [['all', 'הכל'], ['wait', 'מחכים לך'], ['work', 'בעבודה'], ['sched', 'מתוזמן'], ['done', 'סיימו']]
      .map(([k, l]) => `<button type="button" id="f-${k}" data-f="${k}" aria-pressed="${ui.filter === k}">${k !== 'all' ? `<span class="dot" style="background:${OA.STATUS[k].c}"></span>` : ''}${l} (${counts(k)})</button>`).join('');
    const ord = { wait: 0, work: 1, sched: 2, done: 3 };
    const rows = state.bots.filter((b) => (ui.filter === 'all' || b.status === ui.filter) && (ui.room === 'all' || b.room === ui.room))
      .sort((a, b) => ord[a.status] - ord[b.status] || new Date(b.updated || 0) - new Date(a.updated || 0));
    $('list').innerHTML = rows.length ? rows.map((b) => `<button type="button" class="chip${b.id === ui.sel ? ' sel' : ''}" data-b="${esc(b.id)}"><svg viewBox="-17 -36 34 40" aria-hidden="true">${OA.character(lookOf(b), b.status === 'done')}</svg><div><b dir="auto">${esc(b.name)}</b><span><span class="dot" style="background:${OA.STATUS[b.status].c}"></span>${OA.STATUS[b.status].he} · ${esc(detect(b.link) || 'בלי קישור')} · ${when(b.updated)}</span></div></button>`).join('')
      : '<p class="empty">אין בוטים בסינון הזה.</p>';
  }

  // ---------- panel tabs ----------
  function renderTab() {
    document.querySelectorAll('.tabs button').forEach((t) => t.setAttribute('aria-selected', t.dataset.tab === ui.tab));
    const body = $('tabbody');
    if (ui.tab === 'chat') body.innerHTML = chatHTML();
    if (ui.tab === 'bot') body.innerHTML = botHTML();
    if (ui.tab === 'settings') body.innerHTML = settingsHTML();
    body.classList.toggle('chatmode', ui.tab === 'chat');
    if (ui.tab === 'chat') { const c = body.querySelector('.chat'); if (c) c.scrollTop = c.scrollHeight; }
  }

  function chatHTML() {
    const s = state.settings, p = OA.PROVIDERS[s.provider];
    const msgs = state.chat.map((m) => `<div class="msg ${m.role}${m.err ? ' err' : ''}">${esc(m.content)}${(m.actions || []).map((a) => `<div class="act">✓ ${esc(a)}</div>`).join('')}</div>`).join('');
    return `<div class="provider"><label for="chatProvider">מודל</label><select id="chatProvider">${Object.entries(OA.PROVIDERS).map(([k, v]) => `<option value="${k}"${k === s.provider ? ' selected' : ''}>${esc(v.label)}</option>`).join('')}</select><span class="when">${s.keys[s.provider] ? 'מפתח שמור' : 'אין מפתח'}</span></div>
      <div class="chat">${msgs || '<p class="empty">כתבו מה לשנות במשרד, למשל: "תוסיף את השיחה הזאת לחדר Course ותן לה אוזניות".</p>'}${ui.busy ? `<div class="msg assistant">${esc(p.label)} חושב…</div>` : ''}</div>
      <form class="composer" id="chatForm"><textarea id="chatInput" placeholder="מה לשנות במשרד?" aria-label="הודעה"></textarea><button class="btn primary" type="submit"${ui.busy ? ' disabled' : ''}>שליחה</button></form>
      ${state.sample ? '<p class="hint">השיחה והבוטים כאן הם דוגמה.</p>' : ''}`;
  }

  function seg(id, map, cur) { return `<div class="seg" id="${id}">${Object.entries(map).map(([k, v]) => `<button type="button" data-v="${k}" aria-pressed="${k === cur}">${esc(v)}</button>`).join('')}</div>`; }
  function swatches(id, list, cur) { return `<div class="swatches" id="${id}">${list.map((c) => `<button type="button" data-v="${c}" style="background:${c}" aria-label="${c}" aria-pressed="${c === cur}"></button>`).join('')}<input type="color" data-v="custom" value="${esc(cur || list[0])}" aria-label="צבע אחר"></div>`; }

  function botHTML() {
    const b = botOf(ui.sel);
    if (!b) return `<p class="empty">בחרו בוט במשרד, או</p><button class="btn primary" type="button" data-act="new">+ בוט חדש</button>`;
    const L = lookOf(b);
    return `<div class="preview"><svg viewBox="-24 -46 48 54" aria-hidden="true"><ellipse cx="0" cy="2" rx="15" ry="5" fill="#0002"/>${OA.character(L, false)}</svg><div><b>${esc(b.name)}</b><div class="when">${esc(detect(b.link) || 'בלי קישור')}</div></div></div>
      <div class="f">גוף${seg('lShape', OA.SHAPES, L.shape || 'blob')}</div>
      <div class="f">צבע${swatches('lColor', COLORS, L.color)}</div>
      <div class="f">עיניים${seg('lEyes', OA.EYES, L.eyes || 'dot')}</div>
      <div class="f">אביזר${seg('lAcc', OA.ACCS, L.acc || 'none')}</div>
      <div class="f">צבע האביזר${swatches('lAccColor', ACC_COLORS, L.accColor || ACC_COLORS[0])}</div>
      <label class="f">או תארו את הדמות לצ׳אט<textarea id="lDescribe" placeholder="למשל: רובוט גבוה בירוק עם אנטנה אדומה ועיניים שמחות"></textarea></label>
      <div class="row"><button class="btn small" type="button" data-act="describe">עיצוב עם AI</button></div>
      <h3>פרטים</h3>
      <label class="f">שם<input type="text" id="bName" value="${esc(b.name)}"></label>
      <label class="f">קישור לשיחה<input type="url" id="bLink" value="${esc(b.link || '')}" dir="ltr"></label>
      <label class="f">חדר<select id="bRoom">${state.rooms.map((r) => `<option value="${esc(r.id)}"${r.id === b.room ? ' selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label>
      <div class="f">סטטוס${seg('bStatus', Object.fromEntries(Object.entries(OA.STATUS).map(([k, v]) => [k, v.he])), b.status)}</div>
      <label class="f">הערה<textarea id="bNote">${esc(b.note || '')}</textarea></label>
      <div class="row"><button class="btn small danger" type="button" data-act="delete">מחיקת הבוט</button></div>`;
  }

  function settingsHTML() {
    const s = state.settings, p = OA.PROVIDERS[s.provider];
    return `<h3>המודל לצ׳אט</h3>${seg('sProvider', Object.fromEntries(Object.entries(OA.PROVIDERS).map(([k, v]) => [k, v.label])), s.provider)}
      <label class="f">מודל<input type="text" id="sModel" dir="ltr" value="${esc(s.models[s.provider] || p.model)}"></label>
      <label class="f">מפתח API<input type="password" id="sKey" dir="ltr" autocomplete="off" placeholder="${esc(p.keyHint)}" value="${esc(s.keys[s.provider] || '')}"></label>
      <p class="hint">המפתח נשמר רק בדפדפן הזה ונשלח רק ל-${esc(p.label)}. ChatGPT עובד דרך OpenRouter, כי OpenAI לא מאפשרת קריאות ישירות מדפדפן.</p>
      <h3>המשרד</h3><label class="f">שם המשרד<input type="text" id="sOffice" value="${esc(state.office)}"></label>
      <h3>חדרים</h3>${state.rooms.map((r) => `<div class="row" data-room="${esc(r.id)}"><input type="color" class="rColor" value="${esc(r.color)}" aria-label="צבע"><input type="text" class="rName" value="${esc(r.name)}" aria-label="שם החדר" style="flex:1"><select class="rTheme" aria-label="עיצוב" style="width:auto">${Object.entries(OA.THEMES).map(([k, v]) => `<option value="${k}"${k === r.theme ? ' selected' : ''}>${v}</option>`).join('')}</select><button class="btn small danger" type="button" data-act="delroom" aria-label="מחיקת החדר">×</button></div>`).join('')}
      <h3>גיבוי</h3><div class="row"><button class="btn small" type="button" data-act="copy">העתקת JSON</button><label class="btn small" style="display:inline-flex;align-items:center">ייבוא<input type="file" id="sImport" accept="application/json" hidden></label><button class="btn small danger" type="button" data-act="reset">איפוס לדוגמה</button></div>`;
  }

  // ---------- actions (shared by the UI and the chat) ----------
  function apply(a) {
    const changes = a.changes || {};
    if (a.type === 'add_bot') {
      const room = findRoom(a.room) || state.rooms[0];
      if (!room) return null;
      const b = { id: uid('b'), room: room.id, name: a.name || 'בוט חדש', status: OA.STATUS[a.status] ? a.status : 'work', link: a.link || '', note: a.note || '', updated: new Date().toISOString(), look: a.look || {} };
      state.bots.push(b); return 'נוסף בוט: ' + b.name;
    }
    if (a.type === 'update_bot') {
      const b = botOf(a.id) || state.bots.find((x) => x.name === a.id); if (!b) return null;
      if (changes.room) { const r = findRoom(changes.room); if (r) b.room = r.id; }
      ['name', 'link', 'note'].forEach((k) => { if (k in changes) b[k] = changes[k]; });
      if (OA.STATUS[changes.status]) b.status = changes.status;
      if (changes.look) b.look = Object.assign({}, b.look, changes.look);
      b.updated = new Date().toISOString(); return 'עודכן: ' + b.name;
    }
    if (a.type === 'remove_bot') { const b = botOf(a.id); if (!b) return null; state.bots = state.bots.filter((x) => x !== b); return 'הוסר: ' + b.name; }
    if (a.type === 'add_room') { const r = { id: uid('r'), name: a.name || 'חדר חדש', color: a.color || COLORS[state.rooms.length % COLORS.length], theme: OA.THEMES[a.theme] ? a.theme : 'lounge' }; state.rooms.push(r); return 'נוסף חדר: ' + r.name; }
    if (a.type === 'update_room') { const r = findRoom(a.id); if (!r) return null; ['name', 'color'].forEach((k) => { if (changes[k]) r[k] = changes[k]; }); if (OA.THEMES[changes.theme]) r.theme = changes.theme; return 'עודכן חדר: ' + r.name; }
    if (a.type === 'remove_room') { const r = findRoom(a.id); if (!r) return null; state.rooms = state.rooms.filter((x) => x !== r); state.bots = state.bots.filter((b) => b.room !== r.id); return 'הוסר חדר: ' + r.name; }
    return null;
  }

  async function send(text) {
    const s = state.settings, p = OA.PROVIDERS[s.provider], key = s.keys[s.provider];
    state.chat.push({ role: 'user', content: text });
    if (!key) { state.chat.push({ role: 'assistant', content: `כדי לדבר עם ${p.label} צריך מפתח API. אפשר להוסיף אותו בלשונית ההגדרות.`, err: true }); save(); renderTab(); return; }
    ui.busy = true; renderTab();
    try {
      const history = state.chat.filter((m) => !m.err).slice(-12).map((m) => ({ role: m.role, content: m.content }));
      const out = OA.parseReply(await p.call(key, s.models[s.provider] || p.model, OA.systemPrompt(state), history));
      const done = out.actions.map(apply).filter(Boolean);
      state.chat.push({ role: 'assistant', content: out.reply || (done.length ? 'בוצע.' : 'לא הבנתי מה לשנות.'), actions: done });
    } catch (e) {
      state.chat.push({ role: 'assistant', content: 'השגיאה מ-' + p.label + ': ' + e.message, err: true });
    }
    ui.busy = false; state.sample = false; save(); render();
  }

  // ---------- dialogs ----------
  const dlg = $('dlg'), form = $('dlgForm');
  function openAddBot() {
    form.innerHTML = `<h2>בוט חדש</h2>
      <label class="f">קישור לשיחה<input type="url" id="nLink" dir="ltr" placeholder="https://chatgpt.com/c/…" required></label>
      <div class="detect" id="nDetect">הדביקו קישור מ-ChatGPT, Claude, Gemini או כל כלי אחר.</div>
      <label class="f">שם<input type="text" id="nName" placeholder="על מה השיחה?"></label>
      <label class="f">חדר<select id="nRoom">${state.rooms.map((r) => `<option value="${esc(r.id)}"${r.id === ui.room ? ' selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label>
      <div class="f">סטטוס${seg('nStatus', Object.fromEntries(Object.entries(OA.STATUS).map(([k, v]) => [k, v.he])), 'wait')}</div>
      <div class="end"><button class="btn primary" type="submit" value="ok">הוספה למשרד</button><button class="btn" type="button" data-act="cancel">ביטול</button></div>`;
    form.dataset.kind = 'bot';
    dlg.showModal();
  }
  function openAddRoom() {
    form.innerHTML = `<h2>חדר חדש</h2>
      <label class="f">שם הפרויקט<input type="text" id="rnName" required></label>
      <div class="f">עיצוב${seg('rnTheme', OA.THEMES, 'lounge')}</div>
      <div class="f">צבע${swatches('rnColor', COLORS, COLORS[state.rooms.length % COLORS.length])}</div>
      <div class="end"><button class="btn primary" type="submit" value="ok">הוספת חדר</button><button class="btn" type="button" data-act="cancel">ביטול</button></div>`;
    form.dataset.kind = 'room';
    dlg.showModal();
  }
  OA.openAddBot = openAddBot;

  // ---------- events ----------
  function select(id) { ui.sel = id; render(); }

  svg.addEventListener('click', (e) => {
    const g = e.target.closest('.bot'); if (g) { select(g.dataset.b); return; }
    const r = e.target.closest('.room'); if (r && ui.room !== r.dataset.r) { ui.room = r.dataset.r; render(); }
  });
  svg.addEventListener('keydown', (e) => { const g = e.target.closest('.bot'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); select(g.dataset.b); } });
  $('nav').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { ui.room = b.dataset.room; render(); } });
  $('filters').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { ui.filter = b.dataset.f; renderList(); } });
  $('list').addEventListener('click', (e) => { const c = e.target.closest('.chip'); if (c) select(c.dataset.b); });
  $('card').addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'close') select(null);
    if (a === 'edit') { ui.tab = 'bot'; renderTab(); }
  });
  document.querySelector('.tabs').addEventListener('click', (e) => { const t = e.target.closest('button'); if (t) { ui.tab = t.dataset.tab; renderTab(); } });
  $('addBot').addEventListener('click', openAddBot);
  $('addRoom').addEventListener('click', openAddRoom);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !dlg.open) { ui.sel = null; ui.room = 'all'; render(); } });

  const body = $('tabbody');
  body.addEventListener('submit', (e) => {
    if (e.target.id !== 'chatForm') return;
    e.preventDefault(); const t = $('chatInput').value.trim(); if (t && !ui.busy) send(t);
  });
  body.addEventListener('keydown', (e) => { if (e.target.id === 'chatInput' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); body.querySelector('#chatForm').requestSubmit(); } });
  body.addEventListener('change', (e) => {
    const t = e.target, b = botOf(ui.sel), s = state.settings;
    if (t.id === 'chatProvider') { s.provider = t.value; save(); renderTab(); return; }
    if (b && t.id === 'bName') b.name = t.value.trim() || b.name;
    if (b && t.id === 'bLink') b.link = t.value.trim();
    if (b && t.id === 'bRoom') b.room = t.value;
    if (b && t.id === 'bNote') b.note = t.value;
    if (b && t.closest('#lColor') && t.type === 'color') b.look = Object.assign({}, b.look, { color: t.value });
    if (b && t.closest('#lAccColor') && t.type === 'color') b.look = Object.assign({}, b.look, { accColor: t.value });
    if (t.id === 'sModel') s.models[s.provider] = t.value.trim();
    if (t.id === 'sKey') s.keys[s.provider] = t.value.trim();
    if (t.id === 'sOffice') state.office = t.value.trim() || state.office;
    const row = t.closest('[data-room]');
    if (row && ui.tab === 'settings') { const r = roomOf(row.dataset.room); if (t.classList.contains('rName')) r.name = t.value.trim() || r.name; if (t.classList.contains('rColor')) r.color = t.value; if (t.classList.contains('rTheme')) r.theme = t.value; }
    if (t.id === 'sImport' && t.files[0]) { t.files[0].text().then((x) => { try { const j = JSON.parse(x); if (j.rooms && j.bots) { state = Object.assign(sample(), j, { sample: false }); save(); render(); } } catch (err) { /* bad file */ } }); return; }
    if (b) b.updated = new Date().toISOString();
    save(); render();
  });
  body.addEventListener('click', (e) => {
    const btn = e.target.closest('button'); if (!btn) return;
    const b = botOf(ui.sel), s = state.settings, segEl = btn.closest('.seg, .swatches');
    if (segEl && btn.dataset.v) {
      const v = btn.dataset.v, id = segEl.id;
      if (id === 'sProvider') s.provider = v;
      if (b && id === 'bStatus') { b.status = v; b.updated = new Date().toISOString(); }
      if (b && id === 'lShape') b.look = Object.assign({}, b.look, { shape: v });
      if (b && id === 'lEyes') b.look = Object.assign({}, b.look, { eyes: v });
      if (b && id === 'lAcc') b.look = Object.assign({}, b.look, { acc: v });
      if (b && id === 'lColor') b.look = Object.assign({}, b.look, { color: v });
      if (b && id === 'lAccColor') b.look = Object.assign({}, b.look, { accColor: v });
      save(); render(); return;
    }
    const act = btn.dataset.act;
    if (act === 'new') openAddBot();
    if (act === 'delete' && b) { state.bots = state.bots.filter((x) => x !== b); ui.sel = null; save(); render(); }
    if (act === 'describe' && b) { const d = $('lDescribe').value.trim(); if (d) { ui.tab = 'chat'; send(`עצב מחדש את המראה של הבוט "${b.name}" (id: ${b.id}): ${d}`); } }
    if (act === 'delroom') { const id = btn.closest('[data-room]').dataset.room; state.rooms = state.rooms.filter((r) => r.id !== id); state.bots = state.bots.filter((x) => x.room !== id); save(); render(); }
    if (act === 'copy') { navigator.clipboard?.writeText(JSON.stringify({ office: state.office, rooms: state.rooms, bots: state.bots }, null, 2)).then(() => { btn.textContent = 'הועתק'; }, () => { btn.textContent = 'ההעתקה נחסמה'; }); }
    if (act === 'reset') { state = sample(); ui.sel = null; ui.room = 'all'; save(); render(); }
  });

  form.addEventListener('input', (e) => {
    if (e.target.id !== 'nLink') return;
    const p = detect(e.target.value.trim());
    $('nDetect').innerHTML = p ? `זוהה: <b>${esc(p)}</b>` : 'הדביקו קישור מ-ChatGPT, Claude, Gemini או כל כלי אחר.';
  });
  form.addEventListener('click', (e) => {
    const btn = e.target.closest('button'); if (!btn) return;
    if (btn.dataset.act === 'cancel') { dlg.close(); return; }
    const segEl = btn.closest('.seg, .swatches'); if (segEl && btn.dataset.v) { segEl.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === btn)); }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const pick = (id) => form.querySelector(`#${id} [aria-pressed=true]`)?.dataset.v;
    if (form.dataset.kind === 'bot') {
      const link = $('nLink').value.trim();
      apply({ type: 'add_bot', link, name: $('nName').value.trim() || (detect(link) ? 'שיחה ב-' + detect(link) : 'בוט חדש'), room: $('nRoom').value, status: pick('nStatus') || 'wait' });
      ui.sel = state.bots[state.bots.length - 1].id;
    } else {
      apply({ type: 'add_room', name: $('rnName').value.trim(), theme: pick('rnTheme'), color: pick('rnColor') });
    }
    state.sample = false; dlg.close(); save(); render();
  });

  render();
})();
