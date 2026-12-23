// Browser tests: open app/index.html from disk in Chromium and click through it.
// Run with `npm run test:e2e`. No network: LLM replies and the desktop bridge are mocked.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

const URL = 'file://' + path.join(__dirname, '..', 'app', 'index.html');
let browser;

// A small ZIP with deflated entries, laid out like the exports Claude and ChatGPT send.
function zip(files) {
  const zlib = require('node:zlib');
  const locals = [], central = [];
  let off = 0;
  for (const [name, text] of Object.entries(files)) {
    const n = Buffer.from(name), raw = Buffer.from(text), data = zlib.deflateRawSync(raw);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8);
    h.writeUInt32LE(data.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(8, 10);
    c.writeUInt32LE(data.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(off, 42);
    locals.push(h, n, data); central.push(c, n); off += 30 + n.length + data.length;
  }
  const cd = Buffer.concat(central), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(Object.keys(files).length, 8); e.writeUInt16LE(Object.keys(files).length, 10);
  e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...locals, cd, e]);
}
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { await browser?.close(); });

// A fresh page; fails the test on any page error.
async function open(t, init) {
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  if (init) await page.addInitScript(init.fn, init.arg);
  await page.goto(URL);
  t.after(async () => { await ctx.close(); assert.deepEqual(errors, [], 'page errors'); });
  return page;
}

test('starts with an empty office', async (t) => {
  const page = await open(t);
  await page.locator('#emptyOffice').waitFor();
  assert.equal(await page.locator('#emptyOffice [data-act=scan]').count(), 0, 'no desktop button in the browser');
  assert.match(await page.locator('#counts').textContent(), /0 rooms · 0 bots/);
  const tools = await page.locator('#worksWith').textContent();
  for (const t of ['ChatGPT', 'Claude', 'Gemini', 'Claude Code', 'Codex', 'Grok', 'Perplexity', 'Copilot', 'any link']) assert.match(tools, new RegExp(t));
});

test('the demo office loads and filters work', async (t) => {
  const page = await open(t);
  await page.click('#emptyOffice [data-act=demo]');
  assert.equal(await page.locator('#list .chip').count(), 12);
  await page.click('#f-wait');
  assert.equal(await page.locator('#list .chip').count(), 3);
  await page.click('#f-all');
  // Filter by AI tool: the demo has five ChatGPT bots.
  const chatgpt = page.locator('#types button[data-t="ChatGPT"]');
  assert.match(await chatgpt.textContent(), /ChatGPT 5/);
  await chatgpt.click();
  assert.equal(await page.locator('#list .chip').count(), 5);
  assert.equal(await page.locator('#list .chip', { hasText: 'Gemini' }).count(), 0);
  await chatgpt.click();
  assert.equal(await page.locator('#list .chip').count(), 12);
  await page.click('#room-ra');
  assert.equal(await page.locator('#room-ra').getAttribute('aria-pressed'), 'true');
});

test('exit demo brings back your own office', async (t) => {
  const page = await open(t);
  await page.click('#addRoom');
  await page.fill('#rnName', 'Research');
  await page.click('#dlgForm button[type=submit]');
  assert.equal(await page.locator('#demoBar').isVisible(), false);
  await page.click('#tab-settings');
  await page.click('#tabbody [data-act=demo]');
  assert.equal(await page.locator('#list .chip').count(), 12);
  assert.equal(await page.locator('#demoBar').isVisible(), true);
  // Something added while trying the demo is kept; editing does not hide the way out.
  await page.click('#addBot');
  await page.fill('#nLink', 'https://chatgpt.com/c/mine');
  await page.selectOption('#nRoom', 'ra');
  await page.click('#dlgForm button[type=submit]');
  assert.equal(await page.locator('#demoBar').isVisible(), true);
  await page.reload();
  await page.click('#demoBar [data-act=exitdemo]');
  assert.equal(await page.locator('#demoBar').isVisible(), false);
  assert.match(await page.locator('#nav').textContent(), /Research/);
  assert.equal(await page.locator('#list .chip').count(), 1);
  const saved = await page.evaluate(() => ({ s: JSON.parse(localStorage.getItem('cubicle.v1')), b: localStorage.getItem('cubicle.v1.beforeDemo') }));
  assert.deepEqual(saved.s.rooms.map((r) => r.name), ['Research', 'Recipe App']);
  assert.equal(saved.s.demo, undefined);
  assert.equal(saved.b, null, 'the kept copy is removed');
});

test('an old demo save, edited before Exit demo existed, can still leave the demo', async (t) => {
  const page = await open(t);
  await page.click('#emptyOffice [data-act=demo]');
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('cubicle.v1')); s.demo = false; localStorage.setItem('cubicle.v1', JSON.stringify(s)); localStorage.removeItem('cubicle.v1.beforeDemo'); });
  await page.reload();
  await page.click('#tab-settings');
  await page.click('#tabbody [data-act=exitdemo]');
  await page.locator('#emptyOffice').waitFor();
  assert.equal(await page.locator('#list .chip').count(), 0);
});

test('add a room, then a bot whose type comes from its link', async (t) => {
  const page = await open(t);
  await page.click('#addRoom');
  await page.fill('#rnName', 'Research');
  await page.click('#dlgForm button[type=submit]');
  await page.click('#addBot');
  await page.fill('#nLink', 'https://gemini.google.com/app/abc');
  assert.match(await page.locator('#nDetect').textContent(), /Gemini/);
  await page.fill('#nName', '<b>Market scan</b>');
  await page.click('#dlgForm button[type=submit]');
  const card = page.locator('#card');
  assert.match(await card.textContent(), /<b>Market scan<\/b>/, 'names are shown as text, never as HTML');
  assert.match(await card.textContent(), /Research/);
  assert.match(await card.textContent(), /Gemini/);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('cubicle.v1')).bots.length), 1, 'saved');
});

test('the chat applies what the model sends back', async (t) => {
  const page = await open(t, {
    fn: () => { if (!localStorage.getItem('cubicle.v1')) localStorage.setItem('cubicle.v1', JSON.stringify({ settings: { provider: 'anthropic', models: {}, keys: { anthropic: 'test-key' } } })); },
  });
  let sent;
  await page.route('https://api.anthropic.com/**', async (route) => {
    sent = route.request();
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ reply: 'Added Studio.', actions: [{ type: 'add_room', name: 'Studio', theme: 'studio' }] }) }] }) });
  });
  await page.click('#tab-chat');
  await page.fill('#chatInput', 'Add a room called Studio');
  await page.press('#chatInput', 'Enter');
  await page.locator('#nav button', { hasText: 'Studio' }).waitFor();
  assert.equal(sent.headers()['x-api-key'], 'test-key', 'the key goes only to its provider');
  assert.match(await page.locator('#tabbody').textContent(), /Added Studio/);
});

test('the chat cannot change a status that comes from a session', async (t) => {
  const page = await open(t, {
    fn: () => {
      if (localStorage.getItem('cubicle.v1')) return;
      localStorage.setItem('cubicle.v1', JSON.stringify({
        settings: { provider: 'anthropic', models: {}, keys: { anthropic: 'test-key' } },
        rooms: [{ id: 'r1', name: 'shop', color: '#3a7bd5', theme: 'factory' }],
        bots: [
          { id: 'b1', room: 'r1', name: 'From session', status: 'work', session: 's1', kind: 'Claude Code', link: '', updated: new Date().toISOString(), look: {} },
          { id: 'b2', room: 'r1', name: 'From link', status: 'work', link: 'https://chatgpt.com/c/x', updated: new Date().toISOString(), look: {} },
        ],
      }));
    },
  });
  let prompt = '';
  await page.route('https://api.anthropic.com/**', async (route) => {
    prompt = route.request().postData();
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ reply: 'Done.', actions: [
        { type: 'update_bot', id: 'b1', changes: { status: 'done', note: 'checked' } },
        { type: 'update_bot', id: 'b2', changes: { status: 'done' } },
      ] }) }] }) });
  });
  await page.click('#tab-chat');
  await page.fill('#chatInput', 'Mark everything done');
  await page.press('#chatInput', 'Enter');
  await page.locator('#tabbody', { hasText: 'Done.' }).waitFor();
  const bots = await page.evaluate(() => JSON.parse(localStorage.getItem('cubicle.v1')).bots);
  assert.equal(bots[0].status, 'work', 'the session decides this one');
  assert.equal(bots[0].note, 'checked', 'other changes still apply');
  assert.equal(bots[1].status, 'done', 'a link bot can still be set by hand');
  assert.match(prompt, /autoStatus/);
});

test('things go into rooms by chat and from Settings', async (t) => {
  const page = await open(t, {
    fn: () => {
      if (localStorage.getItem('cubicle.v1')) return;
      localStorage.setItem('cubicle.v1', JSON.stringify({ settings: { provider: 'anthropic', models: {}, keys: { anthropic: 'test-key' } }, rooms: [{ id: 'r1', name: 'Research', color: '#3a7bd5', theme: 'class' }], bots: [] }));
    },
  });
  await page.route('https://api.anthropic.com/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ reply: 'Done.', actions: [{ type: 'add_item', room: 'Research', item: 'whiteboard' }, { type: 'add_item', room: 'r1', item: 'plant', count: 2 }] }) }] }) }));
  await page.click('#tab-chat');
  await page.fill('#chatInput', 'Put a whiteboard and two plants in the Research room');
  await page.press('#chatInput', 'Enter');
  await page.locator('#tabbody', { hasText: 'Done.' }).waitFor();
  const items = () => page.evaluate(() => JSON.parse(localStorage.getItem('cubicle.v1')).rooms[0].items);
  assert.deepEqual(await items(), ['whiteboard', 'plant', 'plant']);
  await page.click('#tab-settings');
  await page.selectOption('.items select.addItem', 'sofa');
  assert.deepEqual(await items(), ['whiteboard', 'plant', 'plant', 'sofa']);
  await page.click('.items .item >> nth=0');
  assert.deepEqual(await items(), ['plant', 'plant', 'sofa']);
  assert.equal(await page.locator('.items .item').count(), 3);
});

test('desktop: build the office from local sessions', async (t) => {
  const now = Date.now();
  const sessions = [
    { tool: 'Claude Code', id: 's1', title: 'Fix the checkout', cwd: '/w/shop', project: 'shop', updated_ms: now - 6e4, status: 'work', resume: 'claude --resume s1' },
    { tool: 'Claude Code', id: 's2', title: 'Add coupons', cwd: '/w/shop', project: 'shop', updated_ms: now - 9e6, status: 'done', resume: 'claude --resume s2' },
    { tool: 'Codex', id: 's3', title: 'Release notes', cwd: '/w/blog', project: 'blog', updated_ms: now - 5e6, status: 'done', resume: 'codex resume s3' },
  ];
  const page = await open(t, {
    fn: (list) => { window.__TAURI__ = { core: { invoke: async (cmd) => { window.__calls = (window.__calls || []).concat(cmd); return cmd === 'local_sessions' ? list : null; } } }; },
    arg: sessions,
  });
  // On the first run the office offers to build itself: no button to find.
  const items = page.locator('#dlgForm .plan li');
  await items.first().waitFor();
  assert.equal(await items.count(), 2);
  assert.match(await items.nth(0).textContent(), /shop.*2 of 2 sessions/s);
  await items.nth(1).locator('input').uncheck();
  await page.click('#dlgForm button[type=submit]');
  assert.match(await page.locator('#counts').textContent(), /1 rooms · 2 bots/);
  assert.equal(await page.locator('#nav button', { hasText: 'shop' }).count(), 1);
  await page.click('#list .chip >> nth=0');
  assert.match(await page.locator('#card').textContent(), /Fix the checkout.*Copy resume command/s);
  assert.match(await page.locator('#card').textContent(), /Claude Code/);
  // The status comes from the session file: no picker for these bots.
  await page.click('#tab-bot');
  assert.match(await page.locator('#bAuto').textContent(), /Working.*updates by itself/s);
  assert.equal(await page.locator('#bStatus').count(), 0);
  // A second scan offers only what is not in the office yet.
  await page.click('#tab-settings');
  await page.click('#tabbody [data-act=scan]');
  assert.equal(await page.locator('#dlgForm .plan li').count(), 1);
  assert.match(await page.locator('#dlgForm .plan li').textContent(), /blog/);
});

test('desktop: tokens this month, and a notification when a session bot turns to Needs you', async (t) => {
  const now = Date.now();
  const sessions = [{ tool: 'Claude Code', id: 's1', title: 'Fix the checkout', cwd: '/w/shop', project: 'shop', updated_ms: now - 6e4, status: 'work', resume: 'claude --resume s1', usage: { [new Date().toISOString().slice(0, 7)]: 12345, '2020-01': 999 } }];
  const page = await open(t, {
    fn: (list) => {
      window.__list = list; window.__sent = [];
      window.__TAURI__ = { core: { invoke: async (cmd, args) => {
        if (cmd === 'local_sessions') return window.__list;
        if (cmd === 'plugin:notification|request_permission') return 'granted';
        if (cmd === 'plugin:notification|notify') window.__sent.push(args.options);
        return null;
      } } };
      const si = window.setInterval;
      window.setInterval = (f, ms) => { if (ms === 15000) window.__tick = f; return si(f, ms); };
    },
    arg: sessions,
  });
  await page.locator('#dlgForm .plan li').first().waitFor();
  await page.click('#dlgForm button[type=submit]');
  const turn = (status) => page.evaluate(async (st) => { window.__list = [Object.assign({}, window.__list[0], { status: st, updated_ms: window.__list[0].updated_ms + 1000 })]; await window.__tick(); }, status);
  // Off by default: nothing is sent.
  await turn('wait');
  assert.deepEqual(await page.evaluate(() => window.__sent), []);
  await page.click('#tab-settings');
  // Tokens this month, from the same session files.
  assert.match(await page.locator('#usage').textContent(), /12K tokens.*By room.*shop.*12K.*By tool.*Claude Code.*Busiest bots.*Fix the checkout/s);
  await page.check('#sNotify');
  await turn('work');
  await turn('wait');
  await turn('wait');
  const sent = await page.evaluate(() => window.__sent);
  assert.equal(sent.length, 1, 'once per change, not every refresh');
  assert.equal(sent[0].title, 'Fix the checkout needs you');
  assert.match(sent[0].body, /Claude Code · shop/);
});

test('desktop: new sessions join their room by themselves, new projects wait at the door', async (t) => {
  const now = Date.now();
  const S = (id, project, mins) => ({ tool: 'Claude Code', id, title: 'Task ' + id, cwd: '/w/' + project, project, updated_ms: now - mins * 6e4, status: 'work', resume: 'claude --resume ' + id });
  const page = await open(t, {
    fn: (list) => {
      window.__list = list;
      window.__TAURI__ = { core: { invoke: async (cmd) => (cmd === 'local_sessions' ? window.__list : null) } };
      const si = window.setInterval;
      window.setInterval = (f, ms) => { if (ms === 15000) window.__tick = f; return si(f, ms); };
    },
    arg: [S('s1', 'shop', 5)],
  });
  await page.locator('#dlgForm .plan li').first().waitFor();
  await page.click('#dlgForm button[type=submit]');
  assert.match(await page.locator('#counts').textContent(), /1 rooms · 1 bots/);
  assert.equal(await page.locator('#door').isVisible(), false);
  // Two new sessions start: one in shop, one in a project with no room.
  await page.evaluate(async (more) => { window.__list = window.__list.concat(more); await window.__tick(); }, [S('s2', 'shop', -1), S('s3', 'blog', -1)]);
  assert.match(await page.locator('#counts').textContent(), /1 rooms · 2 bots/);
  assert.equal(await page.locator('#door').textContent(), '1 new bot at the door');
  // A deleted session bot stays out.
  await page.click('#list .chip', { hasText: 'Task s2' });
  await page.click('#card [data-act=edit]');
  await page.click('#tabbody [data-act=delete]');
  await page.evaluate(async () => { window.__list = window.__list.map((s) => Object.assign({}, s, { updated_ms: s.updated_ms + 1000 })); await window.__tick(); });
  assert.match(await page.locator('#counts').textContent(), /1 rooms · 1 bots/);
  // The door opens the plan with the new project.
  await page.click('#door');
  assert.match(await page.locator('#dlgForm .plan').textContent(), /blog/);
});

test('desktop: the search looks inside sessions, with or without a bot', async (t) => {
  const now = Date.now();
  const S = (id, project, title) => ({ tool: 'Claude Code', id, title, cwd: '/w/' + project, project, updated_ms: now - 6e4, status: 'done', resume: 'claude --resume ' + id });
  const page = await open(t, {
    fn: (list) => {
      window.__TAURI__ = { core: { invoke: async (cmd, args) => {
        if (cmd === 'local_sessions') return list;
        if (cmd === 'search_sessions') return args.query === 'webhook' ? [{ id: 's1', who: 'ai', snippet: 'The <b>webhook</b> failed' }, { id: 's2', who: 'you', snippet: 'Add a webhook' }] : [];
        return null;
      } } };
    },
    arg: [S('s1', 'shop', 'Fix the checkout'), S('s2', 'blog', 'Release notes')],
  });
  await page.locator('#dlgForm .plan li').first().waitFor();
  await page.locator('#dlgForm .plan li', { hasText: 'blog' }).locator('input').uncheck();
  await page.click('#dlgForm button[type=submit]');
  await page.fill('#find', 'webhook');
  await page.locator('#list .hit').waitFor();
  assert.match(await page.locator('#list').textContent(), /Fix the checkout.*The <b>webhook<\/b> failed/s, 'escaped');
  assert.match(await page.locator('#others').textContent(), /Not in the office \(1\).*Release notes.*You: Add a webhook/s);
  assert.equal(await page.locator('#others [data-resume]').getAttribute('data-resume'), 'claude --resume s2');
  await page.fill('#find', 'checkout');
  assert.equal(await page.locator('.hit').count(), 0, 'old finds are gone');
  assert.equal(await page.locator('#list .chip').count(), 1);
  // Sessions without a bot are found by name too.
  await page.fill('#find', 'release');
  assert.match(await page.locator('#others').textContent(), /Release notes/);
});

test('bring in bots: Claude and ChatGPT exports, in the office\'s own words', async (t) => {
  const page = await open(t);
  await page.click('#emptyOffice [data-act=bring]');
  const desk = await page.locator('#dlgForm').textContent();
  assert.match(desk, /Bring in bots.*Claude Code and Codex.*desktop app.*Claude chats.*Settings › Privacy.*ChatGPT chats.*Settings › Data controls.*any other chat/s);
  // A ChatGPT export, zipped as ChatGPT sends it.
  const conv = JSON.stringify([
    { id: 'c1', title: 'Trip budget', create_time: 1765000000, update_time: 1765100000, mapping: {} },
    { id: 'c2', title: 'Cover <letter>', create_time: 1765000000, update_time: 1765200000, mapping: {} },
  ]);
  await page.setInputFiles('#dlgForm .desk[data-from=ChatGPT] input[type=file]', { name: 'export.zip', mimeType: 'application/zip', buffer: zip({ 'conversations.json': conv, 'chat.html': '<html></html>' }) });
  await page.locator('#dlgForm .plan li').first().waitFor();
  assert.match(await page.locator('#dlgForm h2').textContent(), /Bring in your ChatGPT chats/);
  assert.match(await page.locator('#dlgForm .plan li').textContent(), /ChatGPT chats.*new room.*2 of 2 chats/s);
  await page.click('#dlgForm button[type=submit]');
  assert.match(await page.locator('#counts').textContent(), /1 rooms · 2 bots/);
  await page.click('#list .chip', { hasText: 'Cover <letter>' });
  assert.equal(await page.locator('#card a.go').getAttribute('href'), 'https://chatgpt.com/c/c2');
  assert.match(await page.locator('#card').textContent(), /ChatGPT/);
  // Status stays the user's: the picker is there.
  await page.click('#tab-bot');
  assert.equal(await page.locator('#bStatus').count(), 1);
  // Bringing the same export in again finds nothing new.
  await page.click('#bringIn');
  await page.setInputFiles('#dlgForm .desk[data-from=Claude] input[type=file]', { name: 'conversations.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify([{ uuid: 'u1', name: 'Essay outline', created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-02T10:00:00Z', chat_messages: [] }])) });
  await page.locator('#dlgForm .plan li').first().waitFor();
  await page.click('#dlgForm button[type=submit]');
  assert.match(await page.locator('#counts').textContent(), /2 rooms · 3 bots/);
  // Something that is not an export says so, in the dialog.
  await page.click('#bringIn');
  await page.setInputFiles('#dlgForm .desk[data-from=Claude] input[type=file]', { name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
  await page.locator('#dlgForm .note').waitFor();
  assert.match(await page.locator('#dlgForm .note').textContent(), /not a Claude or ChatGPT export/);
});

test('dark mode: panels and dialogs are solid, not see-through', async () => {
  const ctx = await browser.newContext({ colorScheme: 'dark', viewport: { width: 1360, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(URL);
  await page.click('#addRoom');
  const bg = (sel) => page.$eval(sel, (el) => getComputedStyle(el).backgroundColor);
  const dialog = await bg('#dlg'), panel = await bg('.panel'), body = await bg('body');
  await ctx.close();
  assert.equal(dialog, 'rgb(36, 34, 47)');
  assert.equal(panel, 'rgb(36, 34, 47)');
  assert.equal(body, 'rgb(23, 22, 31)');
});

test('phone layout has no sideways scrolling', async () => {
  const { devices } = require('playwright');
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  await page.goto(URL);
  await page.click('#emptyOffice [data-act=demo]');
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await ctx.close();
  assert.ok(over <= 1, `page is ${over}px wider than the screen`);
});

test('landing page: live office, GitHub button, downloads', async (t) => {
  require('node:child_process').execFileSync('node', [path.join(__dirname, '..', 'scripts', 'build-site.js')]);
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  t.after(() => ctx.close());
  await page.goto('file://' + path.join(__dirname, '..', '_site', 'index.html'));
  assert.equal(await page.locator('#demo .bot').count(), 8, 'the hero office is drawn by the app\'s own code');
  assert.match(await page.getAttribute('header a.gh', 'href'), /github\.com\/ShakedBraimok\/cubicle$/);
  assert.equal(await page.locator('#download .card').count(), 4);
  // The extension's download is really there, and is a ZIP with the extension in one folder.
  const zipFile = path.join(__dirname, '..', '_site', await page.getAttribute('#extension a[download]', 'href'));
  const inZip = require('node:fs').readFileSync(zipFile).toString('latin1');
  for (const f of ['manifest.json', 'read.js', 'office/index.html', 'icons/128.png']) assert.ok(inZip.includes('cubicle-extension/' + f), f);
  await page.click('#shuffle');
  assert.ok((await page.locator('#makerChar path').count()) > 0, 'the character maker draws');
  assert.deepEqual(errors, []);
});

test('delete a room from the office, moving its bots or deleting them', async (t) => {
  const page = await open(t, {
    fn: () => {
      if (localStorage.getItem('cubicle.v1')) return;
      localStorage.setItem('cubicle.v1', JSON.stringify({ rooms: [{ id: 'r1', name: 'Test room', color: '#3a7bd5', theme: 'class' }, { id: 'r2', name: 'Research', color: '#e39a24', theme: 'lounge' }],
        bots: [{ id: 'b1', room: 'r1', name: 'Try', status: 'wait', link: '' }, { id: 'b2', room: 'r2', name: 'Keep', status: 'done', link: '' }] }));
    },
  });
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('cubicle.v1')));
  assert.equal(await page.locator('#roomDel').count(), 0, 'no delete button on the whole office');
  await page.click('#room-r1');
  await page.click('#roomDel');
  assert.match(await page.locator('#dlgForm h2').textContent(), /Delete Test room\?/);
  await page.click('#dlgForm [data-act=cancel]');
  assert.equal((await saved()).rooms.length, 2, 'cancel keeps the room');
  await page.click('#roomDel');
  await page.click('#dlgForm button[type=submit]');
  let s = await saved();
  assert.deepEqual(s.rooms.map((r) => r.id), ['r2']);
  assert.deepEqual(s.bots.map((b) => [b.id, b.room]), [['b1', 'r2'], ['b2', 'r2']], 'bots move by default');
  assert.equal(await page.locator('#room-all').getAttribute('aria-pressed'), 'true');
  // From Settings, deleting the bots too.
  await page.click('#tab-settings');
  await page.click('[data-room=r2] [data-act=delroom]');
  assert.match(await page.locator('#dlgForm').textContent(), /only room/);
  await page.click('#dlgForm button[type=submit]');
  s = await saved();
  assert.equal(s.rooms.length, 0); assert.equal(s.bots.length, 0);
  assert.equal(await page.locator('#emptyOffice').isVisible(), true);
});

test('a backup file brings the office back, and other files change nothing', async (t) => {
  const fs = require('node:fs');
  const page = await open(t);
  await page.click('#emptyOffice [data-act=demo]');
  assert.equal(await page.title(), '(3) Cubicle', 'the tab counts the bots that need you');
  await page.click('#tab-settings');
  await page.fill('#sKey', 'sk-secret'); await page.locator('#sKey').blur();
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('#tabbody [data-act=savefile]')]);
  assert.match(file.suggestedFilename(), /^cubicle-\d{4}-\d\d-\d\d\.json$/);
  const saved = fs.readFileSync(await file.path());
  assert.ok(!saved.includes('sk-secret'), 'keys stay out of the file');
  await page.click('#tabbody [data-act=exitdemo]');
  assert.equal(await page.title(), 'Cubicle');
  await page.setInputFiles('#sImport', { name: 'other.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
  await page.getByText('other.json is not a Cubicle backup').waitFor();
  assert.match(await page.locator('#counts').textContent(), /0 rooms/);
  await page.setInputFiles('#sImport', { name: 'mine.json', mimeType: 'application/json', buffer: saved });
  await page.waitForFunction(() => /3 rooms · 12 bots/.test(document.getElementById('counts').textContent));
});

test('the office can be deleted from Settings, after a second click', async (t) => {
  const page = await open(t);
  await page.click('#emptyOffice [data-act=demo]');
  await page.click('#tab-settings');
  await page.click('#sClear');
  assert.match(await page.locator('#sClear').textContent(), /Click again/);
  assert.match(await page.locator('#counts').textContent(), /3 rooms/, 'nothing deleted after one click');
  await page.click('#sClear');
  assert.match(await page.locator('#counts').textContent(), /0 rooms · 0 bots/);
  await page.locator('#emptyOffice').waitFor();
});
