// What Cubicle reads on a chat site: the names and links of chats and projects, and whether the open
// chat is still answering. Never the messages, and nothing on the page is changed or clicked.
// The selectors depend on each site's page, so they all live here; when a site changes, fix them here.
(function (root) {
  const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  const words = (slug) => clean(String(slug || '').replace(/-/g, ' '));

  // Each site: `chat(path)` finds a chat in an address, `project(path)` finds a project, `rows` are
  // the entries of its lists, `lists(path)` are pages whose main part is such a list, `busy` matches
  // while an answer is being written, `titles` is what the site adds to the tab's title.
  const SITES = {
    'chatgpt.com': {
      tool: 'ChatGPT',
      rows: 'a[href*="/c/"]',
      busy: '[data-testid="stop-button"], [data-testid="composer-stop-button"], .result-streaming, form button[aria-label="Stop"], form button[aria-label^="Stop answering"], form button[aria-label^="Stop streaming"], form button[aria-label^="Stop generating"]',
      titles: /^ChatGPT$|\s+[-|–]\s+ChatGPT$|^ChatGPT\s+[-|–]\s+/,
      chat(path) {
        const m = /^(?:\/g\/(g-[\w-]+))?\/c\/([\w-]{8,80})\/?$/.exec(path);
        if (!m) return null;
        const p = /^(g-p-[0-9a-f]+)(?:-([\w-]+))?$/.exec(m[1] || '');
        return { id: m[2], projectId: p ? p[1] : '', project: p ? words(p[2]) : '' };
      },
      // A project's own link carries its real name; a chat's link only has a slug.
      project(path) {
        const m = /^\/g\/(g-p-[0-9a-f]+)(?:-[\w-]+)?\/project\/?$/.exec(path);
        return m ? m[1] : '';
      },
      lists: (path) => /^\/g\/g-p-[\w-]+\/project\/?$/.test(path),
    },
    'claude.ai': {
      tool: 'Claude',
      rows: 'a[href*="/chat/"]',
      busy: '[data-is-streaming="true"], button[aria-label^="Stop response"]',
      titles: /^Claude$|\s+[-\\|–]\s+Claude$/,
      chat(path) {
        const m = /^\/chat\/([0-9a-f-]{36})\/?$/.exec(path);
        return m && { id: m[1], projectId: '', project: '' };
      },
      // Regular projects are at /project/ or /cowork/project/, Claude Code's at /code/project/.
      project(path) {
        const m = /^\/(?:(?:cowork\/)?project\/([0-9a-f-]{36})|code\/project\/(chan_\w+))\/?$/.exec(path);
        return m ? m[1] || m[2] : '';
      },
      lists: (path) => /^\/(?:cowork\/|code\/)?projects\/?$|^\/(?:cowork\/)?project\/[0-9a-f-]{36}\/?$/.test(path),
      // A project opened up in the sidebar holds its chats in a block marked with its id.
      groupOf(el) {
        const g = el.closest('[data-group-list]');
        return g ? g.getAttribute('data-group-list') : '';
      },
      // The open chat links back to its project above the messages.
      openProject(doc) {
        const a = [...doc.querySelectorAll('a[href*="/project/"]')].find((x) =>
          !x.closest('nav, aside, [data-testid="sidebar"], [data-group-list], [data-is-streaming], [data-testid="user-message"]'));
        return a ? this.project(a.getAttribute('href')) : '';
      },
    },
    'gemini.google.com': {
      tool: 'Gemini',
      rows: '[data-test-id="conversation"]',
      busy: 'button.send-button.stop, .input-area-container button.stop, input-area-v2 button.stop, button[aria-label^="Stop response"]',
      titles: /^(Google )?Gemini$|\s+[-|–]\s+(Google )?Gemini$/,
      chat(path) {
        const m = /^(\/u\/\d+)?\/(?:app|gem\/[\w-]+)\/([0-9a-f]{8,40})\/?$/.exec(path);
        return m && { id: m[2], projectId: '', project: '' };
      },
      // Rows are not always links; the chat's id is then only in the row's jslog attribute.
      rowPath(el, path) {
        const m = /["']c_([0-9a-f]{8,40})["']/.exec(el.getAttribute('jslog') || '');
        return m ? ((/^\/u\/\d+/.exec(path) || [''])[0] + '/app/' + m[1]) : '';
      },
    },
  };

  const siteOf = (host) => SITES[host] || null;

  // The first words in an entry: its name. What follows can be a description or a time.
  function firstText(el) {
    const label = el.querySelector('[data-row-label]');
    if (label) return clean(label.textContent);
    const walk = el.ownerDocument.createTreeWalker(el, 4 /* text */);
    while (walk.nextNode()) if (!walk.currentNode.parentElement.closest('svg, style')) { const t = clean(walk.currentNode.data); if (t) return t; }
    return clean(el.getAttribute('aria-label'));
  }

  function rowTitle(el) {
    const t = el.querySelector('.conversation-title, [data-test-id="conversation-title"], .truncate, [dir="auto"]');
    return clean((t && t.textContent) || el.textContent || el.getAttribute('aria-label'));
  }

  /**
   * One look at the page. Returns {chats: [{id, title, project, link}], open: {id, status} | null}.
   * A project is in `chats` too, with isProject: it gets a room, and a bot that opens it.
   * Temporary and incognito chats are left alone.
   */
  function read(doc, loc) {
    const site = siteOf(loc.hostname);
    if (!site || /temporary-chat|incognito/.test(loc.search)) return { chats: [], open: null };
    const seen = new Map(), here = loc.pathname;
    const tab = clean(doc.title).replace(site.titles, '').trim();
    const pathOf = (a) => { try { const u = new URL(a.getAttribute('href'), loc.origin); return u.origin === loc.origin ? u.pathname : ''; } catch (e) { return ''; } };
    // Links inside messages are not the user's lists; on a page that is a list, the main part counts.
    const listed = (el) => site.lists?.(here) || !el.closest('main, [role="main"]');

    // Projects first, so chats can be given their project's name.
    const names = {};
    const addProject = (path, title) => {
      const id = site.project(path);
      if (id && title && !names[id]) { names[id] = title; seen.set(id, { id, title, project: title, link: loc.origin + path, isProject: true }); }
      return id;
    };
    let current = '';
    if (site.project) {
      doc.querySelectorAll('a[href*="/project"]').forEach((a) => { if (listed(a)) addProject(pathOf(a), firstText(a)); });
      current = addProject(here, tab);
    }

    const add = (path, title, project) => {
      const c = site.chat(path);
      if (!c) return null;
      const old = seen.get(c.id) || { id: c.id, title: '', project: '', link: loc.origin + path };
      old.title = old.title || title;
      old.project = old.project || project || names[c.projectId] || c.project;
      seen.set(c.id, old);
      return c.id;
    };
    doc.querySelectorAll(site.rows).forEach((el) => {
      if (!listed(el)) return;
      const a = el.matches('a[href]') ? el : el.querySelector('a[href]');
      let path = a ? pathOf(a) : '';
      if (!site.chat(path) && site.rowPath) path = site.rowPath(el, loc.pathname);
      const inMain = !!el.closest('main, [role="main"]');
      const project = names[(site.groupOf && site.groupOf(el)) || (inMain && current) || ''] || '';
      add(path, inMain ? firstText(el) : rowTitle(el), project);
    });
    let mine = site.openProject ? site.openProject(doc) : '';
    if (mine && !names[mine]) { // its project isn't in the sidebar: take the name from the link itself
      const a = [...doc.querySelectorAll('a[href*="/project/"]')].find((x) => site.project(pathOf(x)) === mine);
      addProject(pathOf(a), firstText(a));
    }
    mine = names[mine] || '';
    const id = add(here, tab, mine);
    return { chats: [...seen.values()], open: id ? { id, status: doc.querySelector(site.busy) ? 'work' : 'done' } : null };
  }

  root.CubicleRead = { read, siteOf };
})(globalThis);
