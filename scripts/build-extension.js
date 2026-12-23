// Puts the browser extension together in _extension/ (load it in chrome://extensions):
//   extension/*   the parts that read the chat sites
//   office/       a copy of app/, unchanged
//   icons/        from src-tauri/icons
// Run: npm run extension
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const out = path.join(root, '_extension');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(root, 'extension'), out, { recursive: true });
fs.cpSync(path.join(root, 'app'), path.join(out, 'office'), { recursive: true });
fs.mkdirSync(path.join(out, 'icons'));
for (const n of ['32', '64', '128']) fs.copyFileSync(path.join(root, 'src-tauri', 'icons', `${n}x${n}.png`), path.join(out, 'icons', `${n}.png`));
const file = path.join(out, 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
manifest.version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version.split('-')[0];
fs.writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n');
console.log('Built', path.relative(root, out), manifest.version);
