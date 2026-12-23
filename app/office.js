// Drawing the office: isometric rooms, furniture and characters, as SVG strings.
(function () {
  const OA = (window.OA = window.OA || {});
  const S = 11, H = 56, STEP = 17;
  const SK = 'stroke="#2b2833" stroke-width="1.2" stroke-linejoin="round"';
  const WOOD = '#b9874f', DARK = '#3b3f4e';

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  OA.esc = esc;

  const P = (x, y, z = 0) => [(x - y) * 22, (x + y) * 11 - z];
  const pts = (a) => a.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
  const shade = (hex, f) => {
    const m = /^rgb\((\d+),(\d+),(\d+)\)$/.exec(String(hex).replace(/\s/g, ''));
    const n = m ? (+m[1] << 16) + (+m[2] << 8) + +m[3] : parseInt(String(hex).replace('#', ''), 16) || 0;
    const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f));
    return 'rgb(' + c.join(',') + ')';
  };
  OA.shade = shade;
  const poly = (a, fill, extra = '') => `<polygon points="${pts(a)}" fill="${fill}" ${extra}/>`;

  function box(x, y, w, d, h, col, z = 0) {
    return poly([P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)], shade(col, 1.12), SK) +
      poly([P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)], shade(col, 0.82), SK) +
      poly([P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)], shade(col, 0.66), SK);
  }
  const onR = (ox, oy, a, b, z1, z2, fill, ex = '') => poly([P(ox + a, oy, z1), P(ox + b, oy, z1), P(ox + b, oy, z2), P(ox + a, oy, z2)], fill, ex);
  const onL = (ox, oy, a, b, z1, z2, fill, ex = '') => poly([P(ox, oy + a, z1), P(ox, oy + b, z1), P(ox, oy + b, z2), P(ox, oy + a, z2)], fill, ex);

  function plant(x, y) {
    const [px, py] = P(x, y);
    return box(x - 0.3, y - 0.3, 0.6, 0.6, 14, '#c46b4a') +
      `<g transform="translate(${px},${py - 14})"><ellipse cx="0" cy="-10" rx="9" ry="12" fill="#3f8f5a" ${SK}/><ellipse cx="-6" cy="-4" rx="6" ry="7" fill="#4da86a" ${SK}/><ellipse cx="6" cy="-6" rx="6" ry="8" fill="#367a4d" ${SK}/></g>`;
  }

  OA.THEMES = { factory: 'Factory', class: 'Classroom', studio: 'Studio', lounge: 'Lounge' };

  function furniture(r, ox, oy) {
    const c = r.color; let s = '';
    if (r.theme === 'factory') {
      s += onR(ox, oy, 1.8, 4.6, 24, 46, '#dfe9f7', SK) + onR(ox, oy, 1.8, 4.6, 28, 31, c) + onR(ox, oy, 1.8, 3.4, 35, 38, c) + onR(ox, oy, 1.8, 4.2, 41, 43, '#9fb3cc');
      for (let k = 0; k < 3; k++) {
        s += box(ox + 0.15, oy + 1.2 + k * 1.5, 1.2, 1.2, 50, DARK);
        for (let l = 0; l < 4; l++) { const [lx, ly] = P(ox + 1.35, oy + 1.5 + k * 1.5, 10 + l * 10); s += `<rect class="led" style="animation-delay:${(k * 4 + l) * 0.17}s" x="${lx}" y="${ly}" width="5" height="3" fill="${l % 2 ? '#5fe08a' : c}"/>`; }
      }
      s += box(ox + 5, oy + 0.3, 5.4, 1.3, 16, '#6b7080');
      for (let k = 0; k < 3; k++) s += box(ox + 5.4 + k * 1.7, oy + 0.55, 0.8, 0.8, 10, '#d9a15b', 16);
      s += box(ox + 1.6, oy + 6.2, 2.2, 1.2, 22, WOOD) + box(ox + 2, oy + 6.3, 1.2, 0.15, 16, '#1f2330', 22) + box(ox + 3, oy + 6.3, 0.6, 0.15, 12, '#1f2330', 22);
    } else if (r.theme === 'class') {
      s += onR(ox, oy, 2, 8, 16, 48, '#fbfbf7', SK) + `<polyline points="${pts([P(ox + 2.6, oy, 38), P(ox + 3.6, oy, 43), P(ox + 4.6, oy, 35), P(ox + 5.6, oy, 44)])}" fill="none" stroke="${c}" stroke-width="2.5"/>` + onR(ox, oy, 2.6, 6.8, 27, 30, '#7aa2d8') + onR(ox, oy, 2.6, 5.4, 21, 24, '#7aa2d8');
      s += onL(ox, oy, 3, 6, 22, 48, '#cfe6f5', SK) + onL(ox, oy, 4.45, 4.55, 22, 48, '#2b2833');
      s += box(ox + 0.4, oy + 1, 1.4, 2.4, 26, WOOD) + plant(ox + 0.8, oy + 9.7);
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) s += box(ox + 3.4 + a * 3, oy + 3 + b * 3.2, 1.8, 1, 18, '#d8b07a');
    } else if (r.theme === 'studio') {
      s += onL(ox, oy, 1, 6, 0, 54, shade(c, 1.5)) + poly([P(ox, oy + 1), P(ox + 3, oy + 1), P(ox + 3, oy + 6), P(ox, oy + 6)], shade(c, 1.6));
      s += onR(ox, oy, 4, 9.5, 20, 48, '#fff7e8', SK) + onR(ox, oy, 4.4, 6.6, 25, 43, c) + onR(ox, oy, 7, 9.1, 25, 43, '#f2c14e');
      const [tx, ty] = P(ox + 5, oy + 4);
      s += `<g stroke="#2b2833" stroke-width="2"><line x1="${tx}" y1="${ty - 30}" x2="${tx - 10}" y2="${ty}"/><line x1="${tx}" y1="${ty - 30}" x2="${tx + 10}" y2="${ty}"/><line x1="${tx}" y1="${ty - 30}" x2="${tx}" y2="${ty + 4}"/></g><rect x="${tx - 11}" y="${ty - 44}" width="22" height="14" rx="3" fill="${DARK}" ${SK}/><circle cx="${tx + 9}" cy="${ty - 37}" r="5" fill="#9fc4ff" ${SK}/>`;
      const [lx, ly] = P(ox + 1.6, oy + 8);
      s += `<line x1="${lx}" y1="${ly}" x2="${lx}" y2="${ly - 46}" stroke="#2b2833" stroke-width="2"/><ellipse cx="${lx}" cy="${ly - 58}" rx="12" ry="14" fill="none" stroke="#fff3c4" stroke-width="5"/><ellipse cx="${lx}" cy="${ly - 58}" rx="12" ry="14" fill="none" stroke="#2b2833" stroke-width="1"/>`;
      s += box(ox + 0.4, oy + 8.6, 1.6, 1.2, 24, WOOD) + plant(ox + 10, oy + 0.8);
    } else {
      s += onR(ox, oy, 1.5, 5, 20, 46, '#cfe6f5', SK) + onR(ox, oy, 3.2, 3.3, 20, 46, '#2b2833');
      s += box(ox + 6, oy + 0.3, 3.6, 1, 46, WOOD);
      for (let k = 0; k < 3; k++) s += box(ox + 6.2, oy + 0.25, 3.2, 0.1, 3, '#e8dcc8', 9 + k * 12);
      s += box(ox + 0.3, oy + 2, 1.4, 5, 14, c) + box(ox + 0.3, oy + 2, 0.5, 5, 30, shade(c, 0.9)) + plant(ox + 0.9, oy + 9.4) + plant(ox + 10.2, oy + 0.9);
    }
    return s;
  }

  // ---------- things people add to a room ----------
  // A room has fixed spots: seven on the floor along its open sides, two on the walls. Items fill them in order.
  const FLOOR = [[3, 9.8], [5.6, 9.8], [8.2, 9.8], [10.1, 9.9], [10.1, 7.2], [10.1, 4.6], [10.1, 2.4]];
  const WALL = [['L', 7.2, 9.6], ['R', 9.7, 10.8]];
  OA.ITEMS = {
    plant: { label: 'Plant' }, lamp: { label: 'Floor lamp' }, sofa: { label: 'Sofa' }, bookshelf: { label: 'Bookshelf' },
    coffee: { label: 'Coffee machine' }, cooler: { label: 'Water cooler' }, beanbag: { label: 'Beanbag' },
    whiteboard: { label: 'Whiteboard', wall: true }, poster: { label: 'Poster', wall: true }, clock: { label: 'Clock', wall: true },
  };
  /** Adds an item to a room if a spot is free. Returns a short message for the user. */
  OA.addItem = function (room, type) {
    const it = OA.ITEMS[type];
    if (!it) return { ok: false, msg: 'Unknown item: ' + type };
    room.items = (room.items || []).filter((t) => OA.ITEMS[t]);
    const used = room.items.filter((t) => !!OA.ITEMS[t].wall === !!it.wall).length;
    if (used >= (it.wall ? WALL.length : FLOOR.length)) return { ok: false, msg: `No free ${it.wall ? 'wall' : 'floor'} space in ${room.name}` };
    room.items.push(type);
    return { ok: true, msg: `Added ${it.label.toLowerCase()} to ${room.name}` };
  };
  /** Removes the last item of a type from a room ('all' empties it). */
  OA.removeItem = function (room, type) {
    const list = room.items || [];
    if (type === 'all') { const n = list.length; room.items = []; return { ok: n > 0, msg: `Cleared ${room.name}` }; }
    const i = list.lastIndexOf(type);
    if (i < 0) return { ok: false, msg: `No ${(OA.ITEMS[type] || { label: type }).label.toLowerCase()} in ${room.name}` };
    list.splice(i, 1);
    return { ok: true, msg: `Removed ${OA.ITEMS[type].label.toLowerCase()} from ${room.name}` };
  };

  /**
   * Deletes a room. Its bots move to the room `moveTo` when that room exists, otherwise they are
   * deleted with it. Returns null when there is no such room.
   */
  OA.deleteRoom = function (state, id, moveTo) {
    const room = state.rooms.find((r) => r.id === id);
    if (!room) return null;
    const to = moveTo !== id && state.rooms.find((r) => r.id === moveTo);
    const inside = state.bots.filter((b) => b.room === id);
    state.rooms = state.rooms.filter((r) => r !== room);
    if (to) inside.forEach((b) => { b.room = to.id; });
    else state.bots = state.bots.filter((b) => b.room !== id);
    return { room, moved: to ? inside.length : 0, removed: to ? 0 : inside.length, to: to || null };
  };

  function floorItem(type, x, y, c) {
    const [px, py] = P(x, y);
    if (type === 'plant') return plant(x, y);
    if (type === 'lamp') return `<ellipse cx="${px}" cy="${py}" rx="9" ry="4.5" fill="#2b2833"/><line x1="${px}" y1="${py}" x2="${px}" y2="${py - 52}" stroke="#2b2833" stroke-width="2.5"/><ellipse cx="${px}" cy="${py - 46}" rx="22" ry="11" fill="#fff3c4" opacity=".35"/><path d="M${px - 11},${py - 50} L${px - 7},${py - 66} L${px + 7},${py - 66} L${px + 11},${py - 50} Z" fill="#ffd166" ${SK}/>`;
    if (type === 'sofa') return box(x - 0.9, y - 0.45, 1.8, 0.28, 20, c) + box(x - 0.9, y - 0.17, 1.8, 0.62, 9, c) + box(x - 0.9, y - 0.45, 0.25, 0.9, 14, c) + box(x + 0.65, y - 0.45, 0.25, 0.9, 14, c);
    if (type === 'bookshelf') {
      let s = box(x - 0.8, y - 0.3, 1.6, 0.6, 40, WOOD);
      ['#e2574f', '#3a7bd5', '#f2c14e', '#4da86a', '#7a5af5'].forEach((col, k) => { s += box(x - 0.7 + k * 0.3, y - 0.2, 0.22, 0.4, 8 + (k % 2) * 3, col, 40); });
      return s;
    }
    if (type === 'coffee') { const [cx, cy] = P(x + 0.35, y + 0.1, 18); return box(x - 0.5, y - 0.4, 1, 0.8, 18, '#d9d2c3') + box(x - 0.35, y - 0.35, 0.6, 0.45, 16, DARK, 18) + `<rect x="${cx - 3}" y="${cy - 6}" width="6" height="6" rx="1.5" fill="#fff" ${SK}/><path d="M${cx - 1},${cy - 9} q2,-3 0,-6" stroke="#a29cb0" stroke-width="1.2" fill="none" class="zz"/>`; }
    if (type === 'cooler') { const [bx, by] = P(x, y, 20); return box(x - 0.35, y - 0.35, 0.7, 0.7, 20, '#e8e8f0') + `<rect x="${bx - 8}" y="${by - 22}" width="16" height="22" rx="7" fill="#9fd3ff" ${SK}/><ellipse cx="${bx - 3}" cy="${by - 14}" rx="2" ry="5" fill="#ffffff99"/>`; }
    if (type === 'beanbag') return `<ellipse cx="${px}" cy="${py - 7}" rx="17" ry="11" fill="${shade(c, 1.1)}" ${SK}/><ellipse cx="${px - 5}" cy="${py - 12}" rx="6" ry="3" fill="#ffffff55"/>`;
    return '';
  }
  function wallItem(type, ox, oy, slot, c) {
    const [w, a, b] = slot, on = w === 'L' ? onL : onR, m = (a + b) / 2;
    if (type === 'whiteboard') {
      const line = (z1, z2, col) => { const p1 = w === 'L' ? P(ox, oy + a + 0.3, z1) : P(ox + a + 0.3, oy, z1), p2 = w === 'L' ? P(ox, oy + b - 0.3, z2) : P(ox + b - 0.3, oy, z2); return `<line x1="${p1[0]}" y1="${p1[1]}" x2="${p2[0]}" y2="${p2[1]}" stroke="${col}" stroke-width="2" stroke-linecap="round"/>`; };
      return on(ox, oy, a, b, 18, 46, '#fbfbf7', SK) + line(38, 40, c) + line(32, 30, '#3a7bd5') + line(25, 27, '#a29cb0');
    }
    if (type === 'poster') return on(ox, oy, a + 0.2, b - 0.2, 20, 48, shade(c, 1.35), SK) + on(ox, oy, a + 0.4, b - 0.4, 30, 42, c) + on(ox, oy, a + 0.4, m, 24, 26, '#2b2833');
    if (type === 'clock') {
      const [cx, cy] = w === 'L' ? P(ox, oy + m, 38) : P(ox + m, oy, 38);
      return `<ellipse cx="${cx}" cy="${cy}" rx="9" ry="10" fill="#fff" stroke="#2b2833" stroke-width="2"/><line x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy - 6}" stroke="#2b2833" stroke-width="1.8"/><line x1="${cx}" y1="${cy}" x2="${cx + 4}" y2="${cy + 2}" stroke="${c}" stroke-width="1.8"/>`;
    }
    return '';
  }
  function roomItems(r, ox, oy, wall) {
    let s = '', f = 0, k = 0;
    const out = [];
    for (const t of r.items || []) {
      const it = OA.ITEMS[t]; if (!it) continue;
      if (it.wall) { if (wall && k < WALL.length) s += wallItem(t, ox, oy, WALL[k], r.color); k++; }
      else { if (!wall && f < FLOOR.length) out.push([t, ox + FLOOR[f][0], oy + FLOOR[f][1]]); f++; }
    }
    out.sort((p, q) => p[1] + p[2] - (q[1] + q[2])).forEach(([t, x, y]) => { s += floorItem(t, x, y, r.color); });
    return s;
  }

  // ---------- characters ----------
  OA.SHAPES = { blob: 'Blob', box: 'Box', tall: 'Tall', round: 'Round' };
  OA.EYES = { dot: 'Dots', happy: 'Happy', wide: 'Wide', visor: 'Visor' };
  OA.ACCS = { none: 'None', headphones: 'Headphones', cap: 'Cap', glasses: 'Glasses', bow: 'Bow', antenna: 'Antenna', crown: 'Crown' };
  OA.EMBLEMS = { none: 'None', burst: 'Burst', spark: 'Spark', ring: 'Ring', hex: 'Hexagon', slash: 'Slash', dot: 'Dot', image: 'My image' };
  function emblem(em, y) {
    if (!em || !em.type || em.type === 'none') return '';
    const c = esc(em.color || '#fff'), g = (inner) => `<g transform="translate(0,${y})">${inner}</g>`;
    if (em.type === 'image' && em.src && /^data:image\//.test(em.src)) return g(`<circle r="6.5" fill="#fff" stroke="#2b2833" stroke-width="1"/><image href="${esc(em.src)}" x="-5" y="-5" width="10" height="10" preserveAspectRatio="xMidYMid meet"/>`);
    if (em.type === 'burst') return g([0, 30, 60, 90, 120, 150].map((a) => `<line x1="0" y1="-5.5" x2="0" y2="5.5" transform="rotate(${a})" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`).join(''));
    if (em.type === 'spark') return g(`<path d="M0,-6.5 C0.8,-1.5 1.5,-0.8 6.5,0 C1.5,0.8 0.8,1.5 0,6.5 C-0.8,1.5 -1.5,0.8 -6.5,0 C-1.5,-0.8 -0.8,-1.5 0,-6.5 Z" fill="${c}"/>`);
    if (em.type === 'ring') return g(`<circle r="4.5" fill="none" stroke="${c}" stroke-width="2.2"/>`);
    if (em.type === 'hex') return g(`<polygon points="0,-5.5 4.8,-2.75 4.8,2.75 0,5.5 -4.8,2.75 -4.8,-2.75" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>`);
    if (em.type === 'slash') return g(`<line x1="-3.5" y1="5" x2="3.5" y2="-5" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/>`);
    if (em.type === 'dot') return g(`<circle r="3.5" fill="${c}"/>`);
    return '';
  }
  const BODY = {
    blob: { d: 'M-12,0 C-14,-30 14,-30 12,0 Z', eye: -13, top: -23 },
    box: { d: 'M-11,0 V-20 Q-11,-26 -5,-26 H5 Q11,-26 11,-20 V0 Z', eye: -15, top: -26 },
    tall: { d: 'M-10,0 C-12,-42 12,-42 10,0 Z', eye: -22, top: -32 },
    round: { d: 'M-12,0 A13,13 0 1 1 12,0 Z', eye: -12, top: -25 },
  };

  OA.character = function (look, sleeping, em) {
    const L = Object.assign({ shape: 'blob', color: '#7a5af5', eyes: 'dot', acc: 'none', accColor: '#f2a33a' }, look || {});
    const b = BODY[L.shape] || BODY.blob, e = b.eye, t = b.top, ac = esc(L.accColor), col = esc(L.color);
    let eyes;
    if (sleeping) eyes = `<path d="M-8,${e + 1} q3,2 6,0 M3,${e + 1} q3,2 6,0" stroke="#2b2833" stroke-width="2" fill="none"/>`;
    else if (L.eyes === 'happy') eyes = `<path d="M-8,${e + 1} q3,-4 6,0 M3,${e + 1} q3,-4 6,0" stroke="#2b2833" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
    else if (L.eyes === 'wide') eyes = `<circle cx="-5" cy="${e}" r="4.6" fill="#fff" stroke="#2b2833" stroke-width="1"/><circle cx="6" cy="${e}" r="4.6" fill="#fff" stroke="#2b2833" stroke-width="1"/><circle cx="-4" cy="${e + 0.6}" r="2.2" fill="#2b2833"/><circle cx="7" cy="${e + 0.6}" r="2.2" fill="#2b2833"/>`;
    else if (L.eyes === 'visor') eyes = `<rect x="-10" y="${e - 4}" width="21" height="8" rx="4" fill="#2b2833"/><rect x="-7" y="${e - 2}" width="6" height="3" rx="1.5" fill="#7cf0ff"/><rect x="3" y="${e - 2}" width="6" height="3" rx="1.5" fill="#7cf0ff"/>`;
    else eyes = `<circle cx="-5" cy="${e}" r="3.2" fill="#fff"/><circle cx="6" cy="${e}" r="3.2" fill="#fff"/><circle cx="-4.5" cy="${e + 0.5}" r="1.6" fill="#2b2833"/><circle cx="6.5" cy="${e + 0.5}" r="1.6" fill="#2b2833"/>`;
    let acc = '';
    if (L.acc === 'headphones') acc = `<path d="M-13,${t + 11} C-13,${t - 6} 13,${t - 6} 13,${t + 11}" fill="none" stroke="#2b2833" stroke-width="3"/><rect x="-16" y="${t + 7}" width="6" height="10" rx="2.5" fill="${ac}" stroke="#2b2833" stroke-width="1.5"/><rect x="10" y="${t + 7}" width="6" height="10" rx="2.5" fill="${ac}" stroke="#2b2833" stroke-width="1.5"/>`;
    if (L.acc === 'cap') acc = `<path d="M-11,${t + 6} C-11,${t - 7} 11,${t - 7} 11,${t + 6} Z" fill="${ac}" stroke="#2b2833" stroke-width="1.8"/><path d="M9,${t + 5} h9 q2,0 1,2 h-10 Z" fill="${ac}" stroke="#2b2833" stroke-width="1.5"/>`;
    if (L.acc === 'glasses') acc = `<circle cx="-5" cy="${e}" r="5" fill="none" stroke="${ac}" stroke-width="2"/><circle cx="6" cy="${e}" r="5" fill="none" stroke="${ac}" stroke-width="2"/><line x1="0" y1="${e}" x2="1" y2="${e}" stroke="${ac}" stroke-width="2"/>`;
    if (L.acc === 'bow') acc = `<path d="M0,${t + 2} l-9,-6 v12 Z M0,${t + 2} l9,-6 v12 Z" fill="${ac}" stroke="#2b2833" stroke-width="1.5"/><circle cx="0" cy="${t + 2}" r="2.5" fill="${ac}" stroke="#2b2833" stroke-width="1.5"/>`;
    if (L.acc === 'antenna') acc = `<line x1="0" y1="${t + 2}" x2="0" y2="${t - 9}" stroke="#2b2833" stroke-width="2"/><circle cx="0" cy="${t - 11}" r="3.5" fill="${ac}" stroke="#2b2833" stroke-width="1.5"/>`;
    if (L.acc === 'crown') acc = `<path d="M-8,${t + 3} l-2,-10 l5,5 l5,-8 l5,8 l5,-5 l-2,10 Z" fill="${ac}" stroke="#2b2833" stroke-width="1.5" stroke-linejoin="round"/>`;
    return `<path d="${b.d}" fill="${col}" stroke="#2b2833" stroke-width="2"/><ellipse cx="-5" cy="${t + 5}" rx="3" ry="2" fill="#fff6"/>${emblem(em, Math.min(-5, e + 10))}${eyes}${acc}`;
  };

  OA.STATUS = {
    wait: { label: 'Needs you', c: '#e5484d' },
    work: { label: 'Working', c: '#2f8cff' },
    sched: { label: 'Scheduled', c: '#c98a12' },
    done: { label: 'Done', c: '#8a8395' },
  };

  function statusTop(st, top) {
    const y = top - 16;
    if (st === 'wait') return `<g class="pulse"><circle cx="0" cy="${y}" r="9" fill="#e5484d" stroke="#2b2833" stroke-width="2"/><text x="0" y="${y + 4.5}" text-anchor="middle" font-size="13" font-weight="800" fill="#fff">!</text></g>`;
    if (st === 'work') return `<g><rect x="-14" y="${y - 10}" width="28" height="16" rx="6" fill="var(--panel)" stroke="#2b2833" stroke-width="1.5"/><circle class="led" cx="-6" cy="${y - 2}" r="2" fill="#2f8cff"/><circle class="led" style="animation-delay:.3s" cx="0" cy="${y - 2}" r="2" fill="#2f8cff"/><circle class="led" style="animation-delay:.6s" cx="6" cy="${y - 2}" r="2" fill="#2f8cff"/></g>`;
    if (st === 'sched') return `<g><circle cx="0" cy="${y}" r="9" fill="var(--panel)" stroke="#c98a12" stroke-width="2.5"/><path d="M0,${y - 5} V${y} H4" stroke="#2b2833" stroke-width="2" fill="none"/></g>`;
    return `<text class="zz" x="10" y="${top - 6}">z</text><text class="zz" style="animation-delay:1.3s" x="14" y="${top - 14}">z</text>`;
  }

  // ---------- layout ----------
  /** The office grows as a square: each new ring fills in before the next one starts. Returns [column, row]. */
  OA.roomSpot = function (i) {
    const k = Math.floor(Math.sqrt(i)), j = i - k * k;
    return j === 2 * k ? [k, k] : j % 2 ? [(j - 1) / 2, k] : [k, j / 2];
  };
  const origins = (rooms) => rooms.map((r, i) => OA.roomSpot(i).map((v) => v * STEP));

  const DRAWN = 36; // characters drawn in one room; the list below the office has them all
  const URGENT = { wait: 0, work: 1, sched: 2, done: 3 };
  /**
   * Where a room's bots stand. Up to 16 stand at full size; more stand closer and smaller, and past
   * DRAWN the ones that need the user, then the newest, are drawn (and always the selected one).
   * Returns {spots: [{b, x, y}] in room units, scale, more: how many are not drawn}.
   */
  OA.seats = function (bots, sel) {
    let list = bots;
    if (bots.length > DRAWN) {
      const keep = new Set(bots.slice().sort((a, b) => (b.id === sel) - (a.id === sel) || URGENT[a.status] - URGENT[b.status] || new Date(b.updated || 0) - new Date(a.updated || 0)).slice(0, DRAWN));
      list = bots.filter((b) => keep.has(b));
    }
    const cols = Math.max(4, Math.ceil(Math.sqrt(list.length))), full = cols === 4;
    const from = full ? 4.1 : 3.8, dx = full ? 1.85 : 6 / (cols - 1), dy = full ? 1.9 : dx;
    return {
      spots: list.map((b, k) => ({ b, x: from + (k % cols) * dx, y: from + Math.floor(k / cols) * dy })),
      scale: full ? 1 : dx / 1.7, more: bots.length - list.length,
    };
  };

  OA.renderOffice = function (svg, state, sel, styleOf) {
    const rooms = state.rooms, og = origins(rooms);
    const order = rooms.map((r, i) => i).sort((a, b) => og[a][0] + og[a][1] - (og[b][0] + og[b][1]));
    let html = '';
    const boxes = {};
    order.forEach((i) => {
      const r = rooms[i], [ox, oy] = og[i], c = r.color;
      let s = `<g class="room" data-r="${esc(r.id)}">`;
      s += poly([P(ox + S, oy), P(ox + S, oy + S), P(ox + S, oy + S, -12), P(ox + S, oy, -12)], 'var(--slab)', SK);
      s += poly([P(ox, oy + S), P(ox + S, oy + S), P(ox + S, oy + S, -12), P(ox, oy + S, -12)], 'var(--slab2)', SK);
      s += poly([P(ox, oy), P(ox + S, oy), P(ox + S, oy + S), P(ox, oy + S)], 'var(--floor)', SK);
      for (let k = 1; k < S; k++) s += `<line x1="${P(ox + k, oy)[0]}" y1="${P(ox + k, oy)[1]}" x2="${P(ox + k, oy + S)[0]}" y2="${P(ox + k, oy + S)[1]}" stroke="#0000000f"/>`;
      s += poly([P(ox + 3.4, oy + 3.4), P(ox + 10, oy + 3.4), P(ox + 10, oy + 10), P(ox + 3.4, oy + 10)], c, 'opacity=".2"');
      s += poly([P(ox, oy), P(ox + S, oy), P(ox + S, oy, H), P(ox, oy, H)], 'var(--wallR)', SK);
      s += poly([P(ox, oy), P(ox, oy + S), P(ox, oy + S, H), P(ox, oy, H)], 'var(--wallL)', SK);
      s += onR(ox, oy, 0, S, 0, 6, c) + onL(ox, oy, 0, S, 0, 6, c);
      s += poly([P(ox, oy, H), P(ox + S, oy, H), P(ox + S, oy - 0.4, H), P(ox - 0.4, oy - 0.4, H), P(ox - 0.4, oy + S, H), P(ox, oy + S, H)], shade(c, 0.7), SK);
      s += furniture(r, ox, oy) + roomItems(r, ox, oy, true);
      const [sx, sy] = P(ox, oy, H + 26), w = Math.max(60, String(r.name).length * 9.6 + 22);
      s += `<g class="sign"><rect x="${sx - w / 2}" y="${sy - 13}" width="${w}" height="26" rx="5" fill="${esc(c)}" stroke="#2b2833" stroke-width="2"/><text x="${sx}" y="${sy + 5}" text-anchor="middle">${esc(r.name)}</text></g>`;
      const mine = state.bots.filter((b) => b.room === r.id);
      if (!mine.length) { const [ex, ey] = P(ox + 6.7, oy + 6.7); s += `<g transform="translate(${ex},${ey})"><rect x="-62" y="-16" width="124" height="30" rx="8" fill="var(--panel)" stroke="#2b2833" stroke-width="1.5" stroke-dasharray="4 3"/><text x="0" y="4" text-anchor="middle" font-size="13" fill="var(--mute)">No bots here yet</text></g>`; }
      const { spots, scale, more } = OA.seats(mine, sel);
      spots.forEach(({ b, x, y }) => {
        const [px, py] = P(ox + x, oy + y);
        const st = styleOf(b), look = st.look, top = (BODY[look.shape] || BODY.blob).top;
        const cushion = b.status === 'done' ? `<ellipse cx="0" cy="2" rx="17" ry="7" fill="${shade(c, 1.45)}" stroke="#2b2833" stroke-width="1.5"/>` : '';
        s += `<g class="bot${b.id === sel ? ' sel' : ''}" data-b="${esc(b.id)}" tabindex="0" role="button" aria-label="${esc(b.name)}, ${OA.STATUS[b.status]?.label || ''}" transform="translate(${px},${py})${scale < 1 ? ` scale(${scale.toFixed(2)})` : ''}"><title>${esc(b.name)}</title><ellipse class="ring" cx="0" cy="1" rx="20" ry="9"/><ellipse cx="0" cy="2" rx="13" ry="5" fill="#0003"/>${cushion}<g class="${b.status === 'work' ? 'bob' : ''}">${OA.character(look, b.status === 'done', st.emblem)}${statusTop(b.status, top)}</g></g>`;
      });
      s += roomItems(r, ox, oy, false);
      if (more) { const [mx, my] = P(ox + S, oy + S); s += `<g class="more" transform="translate(${mx},${my})"><rect x="-44" y="-13" width="88" height="24" rx="8" fill="var(--panel)" stroke="#2b2833" stroke-width="1.5"/><text x="0" y="4" text-anchor="middle" font-size="13" fill="var(--ink)">+${more} more</text></g>`; }
      html += s + '</g>';
      boxes[r.id] = [P(ox, oy + S)[0] - 20, P(ox, oy, H + 50)[1], S * 44 + 40, P(ox + S, oy + S, -14)[1] - P(ox, oy, H + 50)[1] + 10];
    });
    svg.innerHTML = html;
    const a = Object.values(boxes);
    if (!a.length) return { all: [-200, -100, 400, 300], rooms: {} };
    const x0 = Math.min(...a.map((v) => v[0])), y0 = Math.min(...a.map((v) => v[1])), x1 = Math.max(...a.map((v) => v[0] + v[2])), y1 = Math.max(...a.map((v) => v[1] + v[3]));
    return { all: [x0, y0, x1 - x0, y1 - y0], rooms: boxes };
  };
})();
