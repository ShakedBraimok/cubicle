// Bringing chats in from the data exports of Claude.ai and ChatGPT.
// Neither service lets another page list your conversations, but both let you export them:
// a ZIP with conversations.json. This file reads that ZIP (or the JSON alone) in the browser
// and turns each conversation into a plan entry, so nothing is uploaded anywhere.
(function (root) {
  const OA = root.OA || (root.OA = {});

  const ms = (v) => {
    if (typeof v === 'number') return v < 1e12 ? Math.round(v * 1000) : v; // ChatGPT uses seconds
    const t = Date.parse(v || '');
    return Number.isFinite(t) ? t : 0;
  };
  const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 120);

  /**
   * conversations: the parsed conversations.json of a Claude.ai or ChatGPT export.
   * projects: Claude's projects.json, if the export had one (gives room names).
   * Returns {tool, chats: [{tool, id, title, project, link, updated_ms, status}]}, or null
   * when this is not an export we know.
   */
  OA.chatsFromExport = function (conversations, projects) {
    const list = Array.isArray(conversations) ? conversations : conversations && Array.isArray(conversations.conversations) ? conversations.conversations : null;
    if (!list || !list.length) return null;
    const first = list.find((c) => c && typeof c === 'object') || {};
    let tool = null;
    if ('uuid' in first && ('chat_messages' in first || 'name' in first)) tool = 'Claude';
    else if ('mapping' in first || ('create_time' in first && ('id' in first || 'conversation_id' in first))) tool = 'ChatGPT';
    if (!tool) return null;
    const names = new Map((Array.isArray(projects) ? projects : []).filter((p) => p && p.uuid).map((p) => [p.uuid, clean(p.name)]));
    const room = tool + ' chats';
    const chats = [];
    for (const c of list) {
      if (!c || typeof c !== 'object') continue;
      if (tool === 'Claude') {
        if (!c.uuid) continue;
        const pid = c.project_uuid || (c.project && c.project.uuid);
        chats.push({
          tool, id: c.uuid, title: clean(c.name) || 'Untitled chat', project: names.get(pid) || clean(c.project && c.project.name) || room,
          link: 'https://claude.ai/chat/' + encodeURIComponent(c.uuid), updated_ms: ms(c.updated_at || c.created_at), status: 'done',
        });
      } else {
        const id = c.conversation_id || c.id;
        if (!id) continue;
        chats.push({
          tool, id, title: clean(c.title) || 'Untitled chat', project: room,
          link: 'https://chatgpt.com/c/' + encodeURIComponent(id), updated_ms: ms(c.update_time || c.create_time), status: 'done',
        });
      }
    }
    return chats.length ? { tool, chats } : null;
  };

  /**
   * The files a ZIP holds, read from its central directory: {name: {method, size, offset}}.
   * Only stored (0) and deflated (8) entries can be opened. Throws on anything that is not a ZIP.
   */
  OA.zipEntries = function (buf) {
    const v = new DataView(buf.buffer || buf, buf.byteOffset || 0, buf.byteLength);
    let end = -1;
    for (let i = v.byteLength - 22; i >= Math.max(0, v.byteLength - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { end = i; break; }
    if (end < 0) throw new Error('not a ZIP file');
    const count = v.getUint16(end + 10, true);
    let p = v.getUint32(end + 16, true);
    const out = {};
    const dec = new TextDecoder();
    for (let k = 0; k < count && p + 46 <= v.byteLength; k++) {
      if (v.getUint32(p, true) !== 0x02014b50) break;
      const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true);
      const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true);
      const local = v.getUint32(p + 42, true);
      const name = dec.decode(new Uint8Array(v.buffer, v.byteOffset + p + 46, nl));
      out[name] = { method, size, local };
      p += 46 + nl + xl + cl;
    }
    return out;
  };

  /** The text of one ZIP entry. Deflated entries need DecompressionStream (Safari 16.4 and later). */
  OA.zipText = async function (buf, entry) {
    const v = new DataView(buf);
    const at = entry.local;
    if (v.getUint32(at, true) !== 0x04034b50) throw new Error('broken ZIP file');
    const start = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true);
    const data = new Uint8Array(buf, start, entry.size);
    if (entry.method === 0) return new TextDecoder().decode(data);
    if (entry.method !== 8) throw new Error('this ZIP is packed in a way Cubicle cannot open');
    if (typeof DecompressionStream !== 'function') throw new Error('unzip it first, then bring in conversations.json');
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Response(stream).text();
  };

  /**
   * A dropped or picked file: a ZIP export, or conversations.json on its own.
   * Resolves to what chatsFromExport returns, or rejects with a message for the user.
   */
  OA.readExport = async function (file) {
    const buf = await file.arrayBuffer();
    const head = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
    let conv, projects;
    if (head[0] === 0x50 && head[1] === 0x4b) {
      const entries = OA.zipEntries(buf);
      const find = (n) => Object.keys(entries).find((k) => k === n || k.endsWith('/' + n));
      const c = find('conversations.json');
      if (!c) throw new Error('this ZIP has no conversations.json');
      conv = JSON.parse(await OA.zipText(buf, entries[c]));
      const p = find('projects.json');
      if (p) { try { projects = JSON.parse(await OA.zipText(buf, entries[p])); } catch (e) { projects = null; } }
    } else {
      try { conv = JSON.parse(new TextDecoder().decode(buf)); } catch (e) { throw new Error('this is not a Claude or ChatGPT export'); }
    }
    const out = OA.chatsFromExport(conv, projects);
    if (!out) throw new Error('this is not a Claude or ChatGPT export');
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
