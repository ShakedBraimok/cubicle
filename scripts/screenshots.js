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
  await page.screenshot({ path: out('0-empty-office.png') });

  await page.click('#emptyOffice [data-act=demo]');
  await page.waitForTimeout(300);
  await page.click('.chip[data-b="b12"]');
  await page.waitForTimeout(700);
  await page.screenshot({ path: out('1-office-chat.png') });

  await page.click('#room-cc');
  await page.click('#tab-bot');
  await page.waitForTimeout(700);
  await page.screenshot({ path: out('2-character-editor.png') });

  await page.click('#room-all');
  await page.click('#tab-settings');
  await page.evaluate(() => { const h = [...document.querySelectorAll('#tabbody h3')].find((x) => x.textContent === 'Bot types'); document.getElementById('tabbody').scrollTop = h.offsetTop - 12; });
  await page.waitForTimeout(700);
  await page.screenshot({ path: out('3-bot-types.png') });

  await page.click('#addBot');
  await page.fill('#nLink', 'https://gemini.google.com/app/sample-launch');
  await page.fill('#nName', 'Course launch plan');
  await page.selectOption('#nRoom', 'dc');
  await page.waitForTimeout(400);
  await page.screenshot({ path: out('4-add-bot.png') });
  await page.click('#dlgForm button[type=submit]');

  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const m = await ctx.newPage();
  m.on('pageerror', (e) => errors.push('mobile: ' + e.message));
  await m.goto(url);
  await m.waitForTimeout(600);
  await m.click('#emptyOffice [data-act=demo]');
  await m.waitForTimeout(600);
  await m.screenshot({ path: out('5-mobile.png') });

  // The desktop plan screen, with sample sessions standing in for the desktop bridge.
  const h = 3.6e6, t = Date.now();
  const sample = [
    ['shop-api', 'Fix the checkout total rounding', 0.02, 'work'], ['shop-api', 'Add coupon codes to the cart', 3], ['shop-api', 'Write tests for refunds', 26],
    ['shop-api', 'Upgrade the payment SDK', 50], ['landing-page', 'Hero section copy, three options', 1], ['landing-page', 'Make the pricing table responsive', 30],
    ['course-builder', 'Lesson 4 quiz generator', 5], ['course-builder', 'Export slides to PDF', 70], ['infra', 'Terraform for the staging cluster', 9],
  ].map(([project, title, hrs, status], i) => ({ tool: i % 4 === 3 ? 'Codex' : 'Claude Code', id: 's' + i, title, project, cwd: '/work/' + project, updated_ms: t - hrs * h, status: status || 'done', resume: 'claude --resume s' + i }));
  const d = await browser.newPage({ viewport: { width: 1440, height: 980 }, deviceScaleFactor: 2 });
  d.on('pageerror', (e) => errors.push('desktop: ' + e.message));
  await d.addInitScript((list) => { window.__TAURI__ = { core: { invoke: async (c) => (c === 'local_sessions' ? list : null) } }; }, sample);
  await d.goto(url);
  await d.click('#emptyOffice [data-act=scan]');
  await d.waitForTimeout(300);
  await d.screenshot({ path: out('6-build-from-sessions.png') });
  await d.click('#dlgForm button[type=submit]');
  await d.waitForTimeout(800);
  await d.screenshot({ path: out('7-built-office.png') });

  console.log(errors.length ? errors : 'no page errors');
  await browser.close();
})();
