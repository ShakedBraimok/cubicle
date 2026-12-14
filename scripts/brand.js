// Renders every brand image from assets/logo.svg:  node scripts/brand.js
//   assets/icon.png                 1024px source for `npx tauri icon` (app icons for macOS and Linux)
//   app/logo.svg                    the in-app logo and favicon
//   docs/brand/logo-512.png         the logo as a PNG
//   docs/brand/banner.png           README header
//   docs/brand/social-preview.png   GitHub social preview, 1280x640
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const logo = fs.readFileSync(path.join(root, 'assets', 'logo.svg'), 'utf8');
const logoData = 'data:image/svg+xml;base64,' + Buffer.from(logo).toString('base64');
const fonts = '<link href="https://fonts.googleapis.com/css2?family=Rubik:wght@500;800&family=Silkscreen&display=swap" rel="stylesheet">';
const out = (...p) => path.join(root, ...p);
fs.mkdirSync(out('docs', 'brand'), { recursive: true });

// A dotted isometric floor behind the wordmark, the same grid the logo uses.
const page = (w, h, body, extra = '') => `<!doctype html><html><head>${fonts}<style>
  html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden}
  body{background:#efe6d6;font-family:Rubik,sans-serif;color:#22202b;display:flex;align-items:center;
    background-image:url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="32"><path d="M0 16 L32 0 L64 16 L32 32 Z" fill="none" stroke="#22202b" stroke-opacity=".07" stroke-width="1.5"/></svg>')}")}
  .name{font-weight:800;letter-spacing:-.02em;line-height:.9}
  .tag{font-weight:500;color:#5d5666}
  .pill{display:inline-flex;align-items:center;gap:8px;font-family:Silkscreen,monospace;border:3px solid #22202b;border-radius:999px;background:#fffaf1;box-shadow:3px 3px 0 #22202b}
  .dot{width:12px;height:12px;border-radius:50%;display:inline-block}
  ${extra}</style></head><body>${body}</body></html>`;

const statuses = `<span class="pill"><span class="dot" style="background:#e5484d"></span>Needs you</span>
  <span class="pill"><span class="dot" style="background:#2f8cff"></span>Working</span>
  <span class="pill"><span class="dot" style="background:#8a8395"></span>Done</span>`;

(async () => {
  const browser = await chromium.launch();
  const shot = async (w, h, scale, html, file, transparent = false) => {
    const p = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale });
    await p.setContent(html, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: file, omitBackground: transparent });
    await p.close();
    console.log('wrote', path.relative(root, file));
  };
  const img = (size) => `<img src="${logoData}" width="${size}" height="${size}" style="display:block">`;
  const bare = (size) => `<!doctype html><html><body style="margin:0;background:transparent">${img(size)}</body></html>`;

  await shot(1024, 1024, 1, bare(1024), out('assets', 'icon.png'), true);
  await shot(512, 512, 1, bare(512), out('docs', 'brand', 'logo-512.png'), true);

  await shot(1280, 400, 1, page(1280, 400, `
    <div style="display:flex;align-items:center;gap:36px;padding:0 70px">
      ${img(300)}
      <div><div class="name" style="font-size:120px">Cubicle</div>
      <div class="tag" style="font-size:31px;margin:14px 0 22px">A game-like office for all your AI conversations</div>
      <div style="display:flex;gap:12px;font-size:15px" class="row">${statuses.replace(/class="pill"/g, 'class="pill" style="padding:6px 14px"')}</div></div>
    </div>`), out('docs', 'brand', 'banner.png'));

  await shot(1280, 640, 1, page(1280, 640, `
    <div style="display:flex;align-items:center;gap:40px;padding:0 80px">
      ${img(440)}
      <div><div class="name" style="font-size:140px">Cubicle</div>
      <div class="tag" style="font-size:36px;margin:18px 0 30px;max-width:620px">A game-like office for all your AI conversations</div>
      <div style="display:flex;gap:12px;font-size:17px">${statuses.replace(/class="pill"/g, 'class="pill" style="padding:7px 16px"')}</div>
      <div class="tag" style="font-size:22px;margin-top:30px">Open source · macOS · Linux · Web</div></div>
    </div>`), out('docs', 'brand', 'social-preview.png'));

  // Small sizes, to check the logo still reads in a dock or a file manager.
  if (process.argv.includes('--check')) {
    await shot(360, 80, 1, `<!doctype html><body style="margin:0;display:flex;gap:12px;align-items:center;padding:8px;background:#ddd">${[16, 32, 48, 64].map(img).join('')}</body>`,
      process.argv[process.argv.indexOf('--check') + 1]);
  }
  await browser.close();
})();
