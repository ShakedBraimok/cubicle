// The browser extension, loaded into Chromium. The three chat sites are small local copies of
// the parts the extension reads, so these tests can't tell when a real site changes its page.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const dir = path.join(root, '_extension');
const CLAUDE = '01234567-89ab-cdef-0123-456789abcdef';
const PAGES = {
  'https://chatgpt.com/': `<title>ChatGPT</title><nav>
      <a href="/g/g-p-0a1b2c3d-recipe-app/project">Recipe App</a>
      <a href="/c/chat-budget-1"><span dir="auto">Monthly budget</span></a><a href="/c/chat-poem-22"><span dir="auto">A &lt;img src=x onerror=boom()&gt; poem</span></a>
      <a href="/g/g-p-0a1b2c3d-recipe-app/c/chat-login-3"><span dir="auto">Login screen</span></a></nav>
    <main><a href="/c/linked-in-a-message">not mine</a><form></form></main>`,
  [`https://claude.ai/chat/${CLAUDE}`]: `<title>Trip route - Claude</title><nav><a href="/project/p0">Projects list</a></nav>
    <header><a href="/project/p1">Japan</a></header><main><div data-is-streaming="false">hi</div></main>`,
  'https://gemini.google.com/app': `<title>Google Gemini</title><div data-test-id="conversation" jslog='1;BardVeMetadataKey:[["c_0123456789abcdef"]]'>
    <div class="conversation-title">Packing list</div></div>`,
};

let ctx, profile;
test.before(async () => {
  execFileSync(process.execPath, [path.join(root, 'scripts', 'build-extension.js')]);
  profile = fs.mkdtempSync(path.join(os.tmpdir(), 'cubicle-ext-'));
  ctx = await chromium.launchPersistentContext(profile, { channel: 'chromium', viewport: { width: 1360, height: 900 }, args: [`--disable-extensions-except=${dir}`, `--load-extension=${dir}`] });
  await ctx.route(/^https:\/\//, (r) => {
    const body = PAGES[r.request().url()];
    return body ? r.fulfill({ contentType: 'text/html; charset=utf-8', body }) : r.abort();
  });
});
test.after(async () => { await ctx?.close(); if (profile) fs.rmSync(profile, { recursive: true, force: true }); });

test('chats come in from the three sites, get their status, and can be searched', async () => {
  const office = ctx.pages().find((p) => p.url().startsWith('chrome-extension:')) || await ctx.waitForEvent('page', (p) => p.url().startsWith('chrome-extension:'));
  const errors = [];
  office.on('pageerror', (e) => errors.push(e.message));
  await office.locator('#extHint').waitFor();

  const gpt = await ctx.newPage();
  await gpt.goto('https://chatgpt.com/');
  await office.bringToFront();
  await office.locator('.plan li').nth(1).waitFor();
  const plan = await office.locator('.plan').textContent();
  assert.match(plan, /ChatGPT chats/); assert.match(plan, /Recipe App/); assert.doesNotMatch(plan, /not mine/);
  await office.click('#dlgForm button[type=submit]');
  assert.equal(await office.locator('#list .chip').count(), 3);
  assert.equal(await office.locator('#list img').count(), 0, 'chat titles are escaped');

  // A new chat is opened and starts to answer: it takes a desk by itself.
  await gpt.evaluate(() => {
    history.pushState({}, '', '/c/chat-fresh-99'); document.title = 'Fresh idea';
    document.querySelector('form').innerHTML = '<button data-testid="stop-button">x</button>';
  });
  await office.locator('#list .chip', { hasText: 'Fresh idea' }).filter({ hasText: 'Working' }).waitFor();
  await gpt.evaluate(() => { document.querySelector('form').innerHTML = ''; });
  await office.locator('#list .chip', { hasText: 'Fresh idea' }).filter({ hasText: 'Done' }).waitFor();

  // An opened chat from a new project waits at the door; one only listed does not.
  await (await ctx.newPage()).goto(`https://claude.ai/chat/${CLAUDE}`);
  await (await ctx.newPage()).goto('https://gemini.google.com/app');
  await office.locator('#door', { hasText: '1 new bot at the door' }).waitFor();

  // One search over every tool, with or without a bot.
  await office.bringToFront();
  await office.fill('#find', 'packing');
  const other = office.locator('#others a', { hasText: 'Packing list' });
  await other.waitFor();
  assert.equal(await other.getAttribute('href'), 'https://gemini.google.com/app/0123456789abcdef');
  await office.fill('#find', 'budget');
  assert.equal(await office.locator('#list .chip').count(), 1);
  assert.equal(await office.locator('#others a').count(), 0);
  await office.fill('#find', '');

  await office.click('#door');
  await office.locator('.plan li', { hasText: 'Japan' }).waitFor();
  assert.match(await office.locator('.plan').textContent(), /Trip route/);
  await office.click('#dlgForm button[type=submit]');
  assert.equal(await office.locator('#nav button', { hasText: 'Japan' }).count(), 1);

  // Everything is still there after a reload, and nothing comes in twice.
  await office.reload();
  await office.locator('#list .chip').first().waitFor();
  assert.equal(await office.locator('#list .chip').count(), 6);
  if (process.env.SHOT) { await office.fill('#find', 'e'); await office.screenshot({ path: process.env.SHOT, fullPage: true }); }
  assert.deepEqual(errors, [], 'page errors');
});
