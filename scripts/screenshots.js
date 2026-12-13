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
  await page.click('.chip[data-b="b12"]');
  await page.waitForTimeout(600);
  await page.screenshot({ path: out('1-office-chat.png') });

  await page.click('#room-cc');
  await page.click('#tab-bot');
  await page.waitForTimeout(700);
  await page.screenshot({ path: out('2-character-editor.png') });

  await page.click('#room-all');
  await page.click('#addBot');
  await page.fill('#nLink', 'https://gemini.google.com/app/sample-launch');
  await page.fill('#nName', 'תוכנית השקה לקורס');
  await page.selectOption('#nRoom', 'dc');
  await page.waitForTimeout(400);
  await page.screenshot({ path: out('3-add-bot.png') });
  await page.click('#dlgForm button[type=submit]');
  await page.click('#tab-settings');
  await page.waitForTimeout(700);
  await page.screenshot({ path: out('4-settings.png') });

  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const m = await ctx.newPage();
  m.on('pageerror', (e) => errors.push('mobile: ' + e.message));
  await m.goto(url);
  await m.waitForTimeout(900);
  await m.screenshot({ path: out('5-mobile.png'), fullPage: true });

  console.log(errors.length ? errors : 'no page errors');
  await browser.close();
})();
