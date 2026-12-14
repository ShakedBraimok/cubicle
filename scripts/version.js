// Keeps the version the same in package.json, src-tauri/tauri.conf.json and src-tauri/Cargo.toml.
//   node scripts/version.js 0.3.0   set a new version everywhere
//   node scripts/version.js --check fail if the three files disagree
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const files = {
  pkg: path.join(root, 'package.json'),
  conf: path.join(root, 'src-tauri', 'tauri.conf.json'),
  cargo: path.join(root, 'src-tauri', 'Cargo.toml'),
};
const read = (f) => fs.readFileSync(f, 'utf8');
const cargoRe = /^(version\s*=\s*")([^"]+)(")/m;
const current = () => ({
  'package.json': JSON.parse(read(files.pkg)).version,
  'tauri.conf.json': JSON.parse(read(files.conf)).version,
  'Cargo.toml': read(files.cargo).match(cargoRe)[2],
});

const arg = process.argv[2];
if (!arg || arg === '--check') {
  const v = current();
  const all = new Set(Object.values(v));
  if (all.size !== 1) { console.error('Versions differ:', v); process.exit(1); }
  console.log('Version', [...all][0]);
} else {
  if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(arg)) { console.error('Not a version: ' + arg); process.exit(1); }
  for (const f of [files.pkg, files.conf]) { const j = JSON.parse(read(f)); j.version = arg; fs.writeFileSync(f, JSON.stringify(j, null, 2) + '\n'); }
  fs.writeFileSync(files.cargo, read(files.cargo).replace(cargoRe, `$1${arg}$3`));
  console.log(`Version set to ${arg}. Next: commit, then  git tag v${arg} && git push origin v${arg}`);
}
