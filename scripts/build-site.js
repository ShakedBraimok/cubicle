// Puts the landing page together in _site/ for GitHub Pages:
//   site/*              the landing page
//   app/                the web version, at /app/
//   docs/screenshots/*  and the social preview, at /img/
//   assets/logo.svg     at /logo.svg
//   the browser extension, packed at /cubicle-extension.zip
// Run: node scripts/build-site.js, then open _site/index.html.
const fs = require('node:fs');
const path = require('node:path');
const extension = require('./build-extension.js');

const root = path.join(__dirname, '..');
const out = path.join(root, '_site');
fs.rmSync(out, { recursive: true, force: true });
const copy = (from, to) => fs.cpSync(path.join(root, from), path.join(out, to), { recursive: true });

copy('site', '.');
copy('app', 'app');
copy('docs/screenshots', 'img');
copy('docs/brand/social-preview.png', 'img/social-preview.png');
copy('assets/logo.svg', 'logo.svg');
extension.build();
fs.writeFileSync(path.join(out, 'cubicle-extension.zip'), extension.pack());
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log('Built', path.relative(root, out));
