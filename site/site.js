// The landing page's moving parts. Uses the app's own drawing code (app/office.js) for the office and characters.
(function () {
  const $ = (id) => document.getElementById(id);
  const OA = window.OA || {};
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const base = 'https://github.com/ShakedBraimok/cubicle/releases/latest/download/';

  // The same kinds, colours and emblems as the app (app/app.js DEFAULT_TYPES).
  const TYPES = {
    ChatGPT: { color: '#10a37f', emblem: { type: 'hex', color: '#ffffff' } },
    Claude: { color: '#d97757', emblem: { type: 'burst', color: '#ffffff' } },
    'Claude Code': { color: '#b8573a', emblem: { type: 'burst', color: '#ffe9c7' } },
    Gemini: { color: '#4f7cff', emblem: { type: 'spark', color: '#ffffff' } },
    Codex: { color: '#3d4a5c', emblem: { type: 'ring', color: '#9fe7d0' } },
    Grok: { color: '#3b3f4e', emblem: { type: 'slash', color: '#ffffff' } },
    Perplexity: { color: '#20808d', emblem: { type: 'ring', color: '#ffffff' } },
    Copilot: { color: '#6b5bd6', emblem: { type: 'dot', color: '#ffffff' } },
    Other: { color: '#8a8395', emblem: { type: 'none', color: '#ffffff' } },
  };
  const STATUS = { wait: 'Needs you', work: 'Working', done: 'Done' };
  const draw = (kind, look, sleeping) => (OA.character ? OA.character(Object.assign({ color: TYPES[kind].color }, look), sleeping, TYPES[kind].emblem) : '');
  const charSvg = (kind, look, sleeping, vb) => `<svg viewBox="${vb || '-17 -36 34 40'}" aria-hidden="true">${draw(kind, look, sleeping)}</svg>`;
  const pill = (s) => `<b class="pill ${s}">${STATUS[s]}</b>`;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Runs fn only while el is on screen.
  function whileVisible(el, fn, ms) {
    let timer = null;
    const start = () => { if (!timer) { fn(); timer = setInterval(fn, ms); } };
    const stop = () => { clearInterval(timer); timer = null; };
    new IntersectionObserver(([e]) => (e.isIntersecting && !document.hidden ? start() : stop()), { threshold: 0.25 }).observe(el);
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  }

  // ---------- header and download button ----------
  const top = $('top');
  const onScroll = () => top.classList.toggle('stuck', scrollY > 10);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  (function pickOS() {
    const ua = navigator.userAgent, p = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
    const mobile = /Android|iPhone|iPad|iPod/i.test(ua) || (navigator.maxTouchPoints > 1 && /Mac/.test(p));
    const os = mobile ? 'web' : /Win/i.test(p + ua) ? 'windows' : /Mac/i.test(p + ua) ? 'mac' : /Linux|X11|CrOS/i.test(p + ua) ? 'linux' : '';
    if (!os) return;
    const card = document.querySelector('.card[data-os="' + os + '"]');
    if (card) card.classList.add('mine');
    const main = $('ctaMain'), note = $('ctaNote');
    if (os === 'windows') { main.href = base + 'Cubicle-windows-x64-setup.exe'; main.textContent = 'Download for Windows'; }
    if (os === 'linux') { main.href = base + 'Cubicle-linux-x86_64.AppImage'; main.textContent = 'Download for Linux'; note.innerHTML = 'AppImage for any distribution. <a href="#download">.deb, .rpm and ARM</a>'; }
    if (os === 'mac') { main.href = '#download'; main.textContent = 'Download for Mac'; note.textContent = 'Apple silicon and Intel. No account, nothing to set up.'; }
    if (os === 'web') { main.href = 'app/'; main.textContent = 'Open Cubicle'; note.textContent = 'On a phone, Cubicle runs in your browser. The desktop app is for macOS, Windows and Linux.'; main.nextElementSibling.remove(); }
  })();

  // ---------- scroll reveals ----------
  const reveal = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); reveal.unobserve(e.target); } }), { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
  document.querySelectorAll('.reveal').forEach((el) => {
    const sib = el.parentElement.querySelectorAll(':scope > .reveal');
    el.style.transitionDelay = Math.min(0.3, [].indexOf.call(sib, el) * 0.08) + 's';
    if (still) el.classList.add('in'); else reveal.observe(el);
  });

  // ---------- 1. the live office ----------
  const demo = {
    rooms: [
      { id: 'r1', name: 'shop-api', color: '#3a7bd5', theme: 'factory' },
      { id: 'r2', name: 'trip-planner', color: '#f2a33a', theme: 'lounge' },
      { id: 'r3', name: 'launch', color: '#e2574f', theme: 'studio' },
    ],
    bots: [
      { id: 'a', room: 'r1', kind: 'Claude Code', name: 'Fix the checkout total', status: 'work', look: { eyes: 'visor' } },
      { id: 'b', room: 'r1', kind: 'Codex', name: 'Payment SDK upgrade', status: 'done', look: { shape: 'box' } },
      { id: 'c', room: 'r1', kind: 'ChatGPT', name: 'API error messages', status: 'wait', look: { acc: 'glasses', accColor: '#2b2833' } },
      { id: 'd', room: 'r2', kind: 'Claude', name: 'Kyoto day plan', status: 'done', look: { acc: 'crown', accColor: '#f2c14e' } },
      { id: 'e', room: 'r2', kind: 'Gemini', name: 'Packing list', status: 'work', look: { shape: 'tall', eyes: 'happy' } },
      { id: 'f', room: 'r3', kind: 'ChatGPT', name: 'Hero section copy', status: 'wait', look: { shape: 'round', acc: 'cap', accColor: '#f2a33a' } },
      { id: 'g', room: 'r3', kind: 'Perplexity', name: 'Competitor scan', status: 'done', look: { acc: 'headphones', accColor: '#3a7bd5' } },
      { id: 'h', room: 'r3', kind: 'Claude', name: 'Launch tweet thread', status: 'work', look: { acc: 'bow', accColor: '#e2574f' } },
    ],
  };
  const styleOf = (b) => ({ look: Object.assign({ color: TYPES[b.kind].color }, b.look), emblem: TYPES[b.kind].emblem });
  // What happens in the office, one step at a time, forever.
  const script = [
    ['a', 'wait', 'asks to run the tests'], ['e', 'done', 'finished the list'], ['c', 'work', 'you answered, back to work'],
    ['h', 'wait', 'has three drafts for you'], ['b', 'work', 'started the next step'], ['f', 'work', 'you picked option B'],
    ['a', 'work', 'tests are running'], ['d', 'wait', 'asks which day goes first'], ['g', 'work', 'is reading five sites'],
    ['c', 'done', 'error messages are ready'], ['h', 'work', 'writing the thread'], ['e', 'wait', 'asks for your travel dates'],
    ['a', 'done', 'checkout is fixed'], ['g', 'done', 'the comparison table is ready'], ['d', 'work', 'planning day one'],
    ['f', 'wait', 'wants a headline choice'], ['b', 'done', 'SDK upgraded'], ['e', 'work', 'checking the weather'], ['h', 'done', 'thread is ready'], ['d', 'done', 'day one is planned'],
  ];
  const svg = $('demo');
  function paint(changed) {
    if (!OA.renderOffice) return;
    const v = OA.renderOffice(svg, demo, null, styleOf);
    const a = v.all, pad = 16;
    svg.setAttribute('viewBox', [a[0] - pad, a[1] - pad, a[2] + pad * 2, a[3] + pad * 2].map((n) => n.toFixed(0)).join(' '));
    if (changed) { const g = svg.querySelector(`.bot[data-b="${changed}"] > g:last-child`); if (g) g.classList.add('pop'); }
    const n = (s) => demo.bots.filter((b) => b.status === s).length;
    $('demoCounts').textContent = `${n('wait')} need you · ${n('work')} working`;
  }
  function toast(b, what) {
    const box = $('toasts');
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = `${charSvg(b.kind, b.look, b.status === 'done')}<div><b>${esc(b.name)}</b><small>${esc(b.kind)} · ${esc(what)}</small></div>${pill(b.status)}`;
    box.appendChild(t);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, 5200);
  }
  paint();
  let step = 0;
  if (!still) whileVisible(svg, () => {
    const [id, s, what] = script[step++ % script.length], b = demo.bots.find((x) => x.id === id);
    b.status = s; paint(id);
    if (s !== 'work') toast(b, what);
  }, 2600);

  // ---------- 2. the sentence ----------
  $('sentenceChars').innerHTML = ['ChatGPT', 'Claude', 'Gemini', 'Codex'].map((k, i) => charSvg(k, [{}, { eyes: 'happy' }, { shape: 'tall' }, { shape: 'box' }][i])).join('');

  // ---------- 3. after ----------
  $('afterRows').innerHTML = [
    ['ChatGPT', 'Pricing ideas', 'launch', 'wait', { shape: 'round' }],
    ['Claude Code', 'Refactor plan', 'shop-api', 'work', { eyes: 'visor' }],
    ['Gemini', 'Roadmap', 'launch', 'wait', { shape: 'tall' }],
    ['Claude', 'Kyoto day plan', 'trip-planner', 'done', { acc: 'crown', accColor: '#f2c14e' }],
    ['Perplexity', 'CI tools compared', 'shop-api', 'done', {}],
  ].map(([k, name, room, s, look], i) => `<li style="transition-delay:${0.3 + i * 0.12}s">${charSvg(k, look, s === 'done')}<div><b>${name}</b><small>${k} · ${room}</small></div>${pill(s)}</li>`).join('');

  // ---------- browser extension ----------
  $('extRows').innerHTML = [
    ['ChatGPT', 'Monthly budget', 'Home', { shape: 'round' }],
    ['Claude', 'Two-week route', 'Trip to Japan', { acc: 'crown', accColor: '#f2c14e' }],
    ['Gemini', 'Packing list', 'Trip to Japan', { shape: 'tall', eyes: 'happy' }],
    ['Claude', 'Login screen copy', 'Recipe App', { shape: 'box', acc: 'glasses', accColor: '#2b2833' }],
    ['ChatGPT', 'Poster ideas', 'Band Website', { acc: 'cap', accColor: '#f2a33a' }],
  ].map(([k, name, room, look]) => `<li>${charSvg(k, look)}<div><b>${name}</b><small>${k}</small></div><span class="tag">→ ${room}</span></li>`).join('');

  // ---------- 4. marquee ----------
  const kinds = ['ChatGPT', 'Claude', 'Claude Code', 'Gemini', 'Codex', 'Grok', 'Perplexity', 'Copilot', 'Other'];
  const label = { Other: 'Any chat link' };
  const sub = { ChatGPT: 'chatgpt.com', Claude: 'claude.ai', 'Claude Code': 'found on your computer', Gemini: 'gemini.google.com', Codex: 'found on your computer', Grok: 'grok.com', Perplexity: 'perplexity.ai', Copilot: 'copilot.microsoft.com', Other: 'anything with a URL' };
  const looks = [{}, { eyes: 'happy' }, { eyes: 'visor' }, { shape: 'tall' }, { shape: 'box' }, { eyes: 'wide' }, { acc: 'headphones', accColor: '#f2a33a' }, { shape: 'round' }, {}];
  const chip = (k, i) => `<div class="tool">${charSvg(k, looks[i])}<div>${label[k] || k}<small>${sub[k]}</small></div></div>`;
  const row1 = kinds.map(chip).join(''), row2 = kinds.slice().reverse().map((k) => chip(k, kinds.indexOf(k))).join('');
  $('m1').innerHTML = row1 + row1; $('m2').innerHTML = row2 + row2;

  // ---------- 5. night ----------
  const night = [
    ['09:30', 'Claude Code', 'Fix the checkout total', 'work', { eyes: 'visor' }],
    ['11:00', 'Codex', 'Release notes', 'done', { shape: 'box' }],
    ['12:30', 'Claude Code', 'Asks: run the migration?', 'wait', { eyes: 'visor' }],
    ['14:00', 'Codex', 'Payment SDK upgrade', 'work', { shape: 'box' }],
    ['16:30', 'Claude Code', 'Checkout is fixed', 'done', { eyes: 'visor' }],
    ['18:00', 'Codex', 'Asks: open a pull request?', 'wait', { shape: 'box' }],
    ['20:30', 'Claude Code', 'Write tests for refunds', 'work', { eyes: 'happy' }],
    ['23:00', 'Claude Code', 'Tests written, 42 passing', 'done', { eyes: 'happy' }],
  ];
  const feed = $('feed'), clock = $('clock');
  let ni = 0;
  function nightStep() {
    const [time, k, text, s, look] = night[ni++ % night.length];
    clock.textContent = time;
    const n = document.createElement('div');
    n.className = 'note';
    n.innerHTML = `${charSvg(k, look, s === 'done')}<div><b>${esc(text)}</b><small>${k} · ${time}</small></div>${pill(s)}`;
    n.style.opacity = '0'; n.style.transform = 'translateY(-20px) scale(.96)';
    feed.prepend(n);
    requestAnimationFrame(() => [...feed.children].forEach((el, i) => {
      el.style.opacity = i > 2 ? '0' : String(1 - i * 0.22);
      el.style.transform = `translateY(${i * 78}px) scale(${1 - i * 0.04})`;
      el.style.zIndex = String(10 - i);
      if (i > 3) el.remove();
    }));
  }
  if (still) { nightStep(); nightStep(); } else whileVisible(feed, nightStep, 1900);

  // ---------- 7. feature tabs that play by themselves ----------
  const tabs = [...document.querySelectorAll('.ftabs button')], shots = [...document.querySelectorAll('#fp img')], tabBar = document.querySelector('.ftabs');
  function pick(i) {
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); const bar = t.querySelector('i'); bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; });
    shots.forEach((s, k) => s.classList.toggle('on', k === i));
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(i));
    t.querySelector('i').addEventListener('animationend', () => pick((i + 1) % tabs.length));
  });
  if (still) tabBar.classList.add('paused');
  tabBar.addEventListener('mouseenter', () => tabBar.classList.add('paused'));
  tabBar.addEventListener('mouseleave', () => { if (!still) tabBar.classList.remove('paused'); });
  pick(0);

  // ---------- 8. character maker ----------
  const parts = {
    kind: ['ChatGPT', 'Claude', 'Gemini', 'Claude Code', 'Codex', 'Perplexity', 'Copilot'],
    shape: Object.keys(OA.SHAPES || { blob: 1 }), eyes: Object.keys(OA.EYES || { dot: 1 }), acc: Object.keys(OA.ACCS || { none: 1 }),
  };
  const names = { kind: 'AI', shape: 'Body', eyes: 'Eyes', acc: 'Accessory' };
  const accColors = ['#f2a33a', '#e2574f', '#3a7bd5', '#2b2833', '#f2c14e', '#ffffff'];
  const me = { kind: 'Gemini', shape: 'blob', eyes: 'happy', acc: 'headphones', accColor: '#f2a33a' };
  function drawMe() {
    $('makerChar').innerHTML = `<ellipse cx="0" cy="3" rx="18" ry="5" fill="#0002"/><g>${draw(me.kind, { shape: me.shape, eyes: me.eyes, acc: me.acc, accColor: me.accColor }, false)}</g>`;
    $('makerOpts').innerHTML = Object.keys(parts).map((k) => `<button type="button" data-k="${k}">${names[k]}: ${esc((OA[k === 'shape' ? 'SHAPES' : k === 'eyes' ? 'EYES' : 'ACCS'] || {})[me[k]] || me[k])}</button>`).join('');
  }
  $('makerOpts').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const list = parts[b.dataset.k]; me[b.dataset.k] = list[(list.indexOf(me[b.dataset.k]) + 1) % list.length];
    drawMe();
  });
  const any = (a) => a[Math.floor(Math.random() * a.length)];
  $('shuffle').addEventListener('click', () => { Object.keys(parts).forEach((k) => { me[k] = any(parts[k]); }); me.accColor = any(accColors); drawMe(); });
  drawMe();

  // ---------- 12. the sleepy one wakes up ----------
  const last = document.querySelector('.last'), lastChar = $('lastChar');
  const sleepy = (awake) => { lastChar.innerHTML = draw('Claude', { shape: 'round', acc: 'antenna', accColor: '#e2574f' }, !awake); };
  sleepy(false);
  const moon = document.querySelector('.moon');
  moon.addEventListener('mouseenter', () => sleepy(true)); moon.addEventListener('mouseleave', () => sleepy(false));
  new IntersectionObserver(([e]) => { if (e.isIntersecting) setTimeout(() => { last.classList.add('awake'); sleepy(true); }, 900); }, { threshold: 0.6 }).observe(last);

  // ---------- the character that peeks in ----------
  const peek = $('peek');
  $('peekChar').innerHTML = draw('Copilot', { eyes: 'wide' }, false);
  let shown = false;
  try { shown = sessionStorage.getItem('cubicle.peek') === '1'; } catch (e) { /* private mode */ }
  const show = () => { if (shown) return; shown = true; peek.hidden = false; try { sessionStorage.setItem('cubicle.peek', '1'); } catch (e) { /* ignore */ } };
  if (!still) {
    setTimeout(show, 30000);
    addEventListener('scroll', () => { if (scrollY > document.body.scrollHeight * 0.45) show(); }, { passive: true });
  }
  peek.querySelector('.peek-x').addEventListener('click', () => { peek.hidden = true; });
})();
