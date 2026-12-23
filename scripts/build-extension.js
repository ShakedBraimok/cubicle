// Puts the browser extension together in _extension/ (load it in chrome://extensions):
//   extension/*   the parts that read the chat sites
//   office/       a copy of app/, unchanged
//   icons/        from src-tauri/icons
// Run: npm run extension. build-site.js also packs it into the ZIP the website offers.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const root = path.join(__dirname, '..');
const out = path.join(root, '_extension');

function build() {
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(path.join(root, 'extension'), out, { recursive: true });
  fs.cpSync(path.join(root, 'app'), path.join(out, 'office'), { recursive: true });
  fs.mkdirSync(path.join(out, 'icons'));
  for (const n of ['32', '64', '128']) fs.copyFileSync(path.join(root, 'src-tauri', 'icons', `${n}x${n}.png`), path.join(out, 'icons', `${n}.png`));
  const file = path.join(out, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
  manifest.version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version.split('-')[0];
  fs.writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n');
  return manifest.version;
}

/** The built extension as a ZIP holding one folder, cubicle-extension/. */
function pack() {
  const names = fs.readdirSync(out, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
    .map((e) => path.relative(out, path.join(e.parentPath, e.name)).split(path.sep).join('/')).sort();
  const locals = [], central = [];
  let offset = 0;
  for (const n of names) {
    const raw = fs.readFileSync(path.join(out, n)), data = zlib.deflateRawSync(raw), name = Buffer.from('cubicle-extension/' + n);
    const h = Buffer.alloc(26); // the fields the two headers share: version, flags, method, time, date, crc, sizes, name length
    h.writeUInt16LE(20, 0); h.writeUInt16LE(8, 4); h.writeUInt16LE(0x21, 8); // 1 January 1980, so the same files make the same ZIP
    h.writeUInt32LE(zlib.crc32(raw), 10); h.writeUInt32LE(data.length, 14); h.writeUInt32LE(raw.length, 18); h.writeUInt16LE(name.length, 22);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); h.copy(c, 6); c.writeUInt32LE(offset, 42);
    locals.push(Buffer.from([0x50, 0x4b, 3, 4]), h, name, data); central.push(c, name);
    offset += 30 + name.length + data.length;
  }
  const dir = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(names.length, 8); end.writeUInt16LE(names.length, 10);
  end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, dir, end]);
}

module.exports = { build, pack };
if (require.main === module) console.log('Built', path.relative(root, out), build());
