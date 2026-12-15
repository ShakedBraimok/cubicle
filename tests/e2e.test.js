// Browser tests: open app/index.html from disk in Chromium and click through it.
// Run with `npm run test:e2e`. No network: LLM replies and the desktop bridge are mocked.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

const URL = 'file://' + path.join(__dirname, '..', 'app', 'index.html');
let browser;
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
  await page.click('#emptyOffice [data-act=scan]');
  const items = page.locator('#dlgForm .plan li');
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
  await page.click('#emptyOffice [data-act=scan]');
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
