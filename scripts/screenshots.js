// Makes the README screenshots: node scripts/screenshots.js
const { chromium, devices } = require('playwright');
const path = require('path');
const url = 'file://' + path.resolve(__dirname, '../app/index.html');
const out = (n) => path.resolve(__dirname, '../docs/screenshots', n);

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 1440, height: 980 }, deviceScaleFactor: 2 });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForTimeout(900);
  await page.screenshot({ path: out('empty-office.png') });

  await page.click('#emptyOffice [data-act=demo]');
  await page.waitForTimeout(300);
  await page.click('.chip[data-b="b12"]');
  await page.waitForTimeout(700);
  await page.screenshot({ path: out('office-chat.png') });

  await page.click('#room-bw');
  await page.click('#tab-bot');
  await page.waitForTimeout(700);
  await page.screenshot({ path: out('character-editor.png') });

  await page.click('#room-all');
  await page.click('#tab-settings');
  await page.evaluate(() => { const h = [...document.querySelectorAll('#tabbody h3')].find((x) => x.textContent === 'Bot types'); document.getElementById('tabbody').scrollTop = h.offsetTop - 12; });
  await page.waitForTimeout(700);
  await page.screenshot({ path: out('bot-types.png') });

  await page.click('#addBot');
  await page.fill('#nLink', 'https://gemini.google.com/app/sample-setlist');
  await page.fill('#nName', 'Setlist for the release show');
  await page.selectOption('#nRoom', 'bw');
  await page.waitForTimeout(400);
  await page.screenshot({ path: out('add-bot.png') });
  await page.click('#dlgForm button[type=submit]');

  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const m = await ctx.newPage();
  m.on('pageerror', (e) => errors.push('mobile: ' + e.message));
  await m.goto(url);
  await m.waitForTimeout(600);
  await m.click('#emptyOffice [data-act=demo]');
  await m.waitForTimeout(600);
  await m.screenshot({ path: out('mobile.png') });

  // The desktop plan screen, with sample sessions standing in for the desktop bridge.
  const h = 3.6e6, t = Date.now();
  const sample = [
    ['shop-api', 'Fix the checkout total rounding', 0.02, 'work'], ['shop-api', 'Add coupon codes to the cart', 3], ['shop-api', 'Write tests for refunds', 26],
    ['shop-api', 'Upgrade the payment SDK', 50], ['landing-page', 'Hero section copy, three options', 1, 'wait'], ['landing-page', 'Make the pricing table responsive', 30],
    ['weather-bot', 'Add an hourly forecast', 5], ['weather-bot', 'Fix the time zone bug', 70], ['infra', 'Terraform for the staging cluster', 9],
  ].map(([project, title, hrs, status], i) => ({ tool: i % 4 === 3 ? 'Codex' : 'Claude Code', id: 's' + i, title, project, cwd: '/work/' + project, updated_ms: t - hrs * h, status: status || 'done', resume: 'claude --resume s' + i, usage: { [new Date(t).toISOString().slice(0, 7)]: Math.round(2.4e6 / (i + 1.3)) } }));
  const d = await browser.newPage({ viewport: { width: 1440, height: 980 }, deviceScaleFactor: 2 });
  d.on('pageerror', (e) => errors.push('desktop: ' + e.message));
  await d.addInitScript((list) => { window.__TAURI__ = { core: { invoke: async (c) => (c === 'local_sessions' ? list : null) } }; }, sample);
  await d.goto(url);
  await d.click('#emptyOffice [data-act=scan]');
  await d.waitForTimeout(300);
  await d.screenshot({ path: out('build-from-sessions.png') });
  await d.click('#dlgForm button[type=submit]');
  await d.waitForTimeout(800);
  await d.screenshot({ path: out('built-office.png') });
  await d.click('#tab-settings');
  await d.waitForTimeout(500);
  await d.screenshot({ path: out('tokens.png') });

  // Things in a room, added from Settings or by asking the chat.
  await page.click('#card [data-act=close]');
  await page.click('#room-ra');
  await page.click('#tab-settings');
  await page.evaluate(() => { const h = [...document.querySelectorAll('#tabbody h3')].find((x) => x.textContent === 'Rooms'); document.getElementById('tabbody').scrollTop = h.offsetTop - 12; });
  await page.waitForTimeout(700);
  await page.screenshot({ path: out('furniture.png') });

  console.log(errors.length ? errors : 'no page errors');
  await browser.close();
})();
