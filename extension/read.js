// What Cubicle reads on a chat site: the titles and links in the sidebar, and whether the open
// chat is still answering. Never the messages, and nothing on the page is changed or clicked.
// The selectors depend on each site's page, so they all live here; when a site changes, fix them here.
(function (root) {
  const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  const words = (slug) => clean(String(slug || '').replace(/-/g, ' '));

  // Each site: `chat(path)` finds a chat in an address, `rows` are its sidebar entries, `busy`
  // matches while an answer is being written, `titles` is what the site adds to the tab's title.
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
      // A project's own sidebar link carries its real name; a chat's link only has a slug.
      projects(doc) {
        const out = {};
        doc.querySelectorAll('a[href*="/g/g-p-"][href$="/project"]').forEach((a) => {
          const m = /\/g\/(g-p-[0-9a-f]+)/.exec(a.getAttribute('href'));
          if (m && !a.closest('main')) out[m[1]] = clean(a.textContent);
        });
        return out;
      },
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
      // The open chat links to its project at the top of the page.
      openProject(doc) {
        const a = [...doc.querySelectorAll('a[href^="/project/"]')].find((x) => !x.closest('nav, aside'));
        return a ? clean(a.textContent) : '';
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

  function rowTitle(el) {
    const t = el.querySelector('.conversation-title, [data-test-id="conversation-title"], .truncate, [dir="auto"]');
    return clean((t && t.textContent) || el.textContent || el.getAttribute('aria-label'));
  }

  /**
   * One look at the page. Returns {chats: [{id, title, project, link}], open: {id, status} | null}.
   * Temporary and incognito chats are left alone.
   */
  function read(doc, loc) {
    const site = siteOf(loc.hostname);
    if (!site || /temporary-chat|incognito/.test(loc.search)) return { chats: [], open: null };
    const names = site.projects ? site.projects(doc) : {};
    const seen = new Map();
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
      if (el.closest('main, [role="main"]')) return; // links inside messages are not the user's list
      const a = el.matches('a[href]') ? el : el.querySelector('a[href]');
      let path = '';
      if (a) { try { const u = new URL(a.getAttribute('href'), loc.origin); if (u.origin === loc.origin) path = u.pathname; } catch (e) { /* not a link */ } }
      if (!site.chat(path) && site.rowPath) path = site.rowPath(el, loc.pathname);
      add(path, rowTitle(el), '');
    });
    const tab = clean(doc.title).replace(site.titles, '').trim();
    const id = add(loc.pathname, tab, site.openProject ? site.openProject(doc) : '');
    return { chats: [...seen.values()], open: id ? { id, status: doc.querySelector(site.busy) ? 'work' : 'done' } : null };
  }

  root.CubicleRead = { read, siteOf };
})(globalThis);
