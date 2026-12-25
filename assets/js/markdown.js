/* ==========================================================================
   markdown.js - turns chapter Markdown into the page.
   Handles: code boxes, callouts, quiz blocks, diagrams, heading links.
   ========================================================================== */
window.AB = window.AB || {};
(function (AB) {
  'use strict';

  AB.root = new URL('../../', document.currentScript.src).href;   // the folder of the book, also when the page is ch/<id>/

  AB.escapeHtml = function (s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  /* ---- icons: one small set of line icons used everywhere ---- */
  var ICONS = {
    cloud: '<path d="M7 18a4.5 4.5 0 0 1-.4-9 6 6 0 0 1 11.5 1.6A3.7 3.7 0 0 1 17.6 18z"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8.5 7.5h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>',
    check: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12.2l2.4 2.4 4.6-5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
    code: '<path d="M8.5 7L3.5 12l5 5M15.5 7l5 5-5 5"/>',
    chevron: '<path d="M9 5l7 7-7 7"/>',
    bookmark: '<path d="M7 4h10v16l-5-4-5 4z"/>',
    copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="1.5"/><path d="M15.5 5.5v-1h-11v11h1"/>',
    bulb: '<path d="M9 17.5h6M10 20.5h4M8.5 14.5a5.5 5.5 0 1 1 7 0c-.6.6-.8 1.7-.8 3H9.3c0-1.3-.2-2.4-.8-3z"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>',
    alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4.5M12 17.3h.01"/>',
    cross: '<circle cx="12" cy="12" r="8.5"/><path d="M9 9l6 6M15 9l-6 6"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l8.5-8.5M16 7l3 3"/>',
    book: '<path d="M5 4.5h11a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3z"/><path d="M5 16.5a3 3 0 0 1 3-3h11"/>',
    money: '<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.3c-.5-.9-1.5-1.3-2.8-1.3-1.6 0-2.7.7-2.7 1.9 0 2.8 5.6 1.3 5.6 4.2 0 1.2-1.2 2-2.9 2-1.4 0-2.5-.5-3-1.5M12 6.3v11.4"/>',
    pencil: '<path d="M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19z"/>'
  };
  AB.icon = function (name) {
    return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  };

  AB.slugify = function (t) {
    return String(t).toLowerCase().replace(/<[^>]+>/g, '').replace(/[^\w\s-]/g, '').trim()
      .replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'section';
  };

  var LANG = { bash: 'Terminal', sh: 'Terminal', json: 'JSON', yaml: 'YAML', python: 'Python', hcl: 'Terraform',
    sql: 'SQL', text: 'Text', output: 'Sample output', dockerfile: 'Dockerfile', html: 'HTML' };

  function codeBox(raw, info) {
    var parts = (info || 'text').trim().split(/\s+/);
    var lang = parts[0].toLowerCase(), file = null;
    parts.slice(1).forEach(function (p) { var m = p.match(/^file=(.+)$/); if (m) file = m[1]; });
    raw = raw.replace(/\n$/, '');

    if (lang === 'mermaid') return '<div class="figure"><div class="mermaid">' + AB.escapeHtml(raw) + '</div></div>';
    if (lang === 'quiz') return quiz(raw);
    if (lang === 'arch') return AB.archHtml(raw);
    if (lang === 'screen') return AB.screenHtml(raw);

    var name = file ? '<span class="filename">' + AB.escapeHtml(file) + '</span>' : '<span>' + (LANG[lang] || lang) + '</span>';
    var isOut = lang === 'output';
    return '<div class="code-block' + (isOut ? ' is-output' : '') + '"><div class="code-top">' + name +
      (isOut ? '' : '<button class="code-btn copy" type="button">' + AB.icon('copy') + 'Copy</button>') + '</div>' +
      '<pre tabindex="0"><code class="language-' + (isOut ? 'text' : lang) + '">' + AB.escapeHtml(raw) + '</code></pre></div>';
  }

  /* ---- ```quiz  Q: ... / A: ... ---- */
  function quiz(raw) {
    var items = [], cur = null;
    raw.split('\n').forEach(function (ln) {
      var m = ln.match(/^(Q|A):\s*(.*)$/);
      if (m && m[1] === 'Q') { cur = { q: m[2], a: '' }; items.push(cur); }
      else if (m && cur) cur.a = m[2];
      else if (cur && ln.trim()) cur.a += ' ' + ln.trim();
    });
    return '<div class="quiz"><p>Check yourself</p>' + items.map(function (i) {
      return '<details><summary>' + marked.parseInline(i.q) + '</summary><p>' + marked.parseInline(i.a) + '</p></details>';
    }).join('') + '</div>';
  }

  var ready = false;
  AB.renderMarkdown = function (md) {
    if (!ready) {
      marked.use({ gfm: true, breaks: false, renderer: { code: function (code, info) {
        return typeof code === 'object' ? codeBox(code.text, code.lang) : codeBox(code, info);
      } } });
      ready = true;
    }
    return marked.parse(md);
  };

  /* ---- > [!tip] Title  ---- */
  var CALLOUTS = {
    tip: ['Tip', 'good', 'bulb'], best: ['Good habit', 'good', 'check'],
    note: ['Note', '', 'info'], jargon: ['Word meaning', '', 'book'],
    warning: ['Warning', 'bad', 'alert'], mistake: ['Common mistake', 'bad', 'cross'],
    cost: ['Cost note', 'cost', 'money'],
    key: ['Main idea', 'plain', 'key'], deep: ['Extra detail', 'plain', 'info'], exercise: ['Try it yourself', 'plain', 'pencil']
  };
  function callouts(root) {
    root.querySelectorAll('blockquote').forEach(function (bq) {
      var first = bq.querySelector('p'); if (!first) return;
      var m = first.innerHTML.match(/^\s*\[!(\w+)\]([^\n]*)(\n|$)/);
      var def = m && CALLOUTS[m[1].toLowerCase()]; if (!def) return;
      first.innerHTML = first.innerHTML.slice(m[0].length);
      var div = document.createElement('div');
      div.className = 'callout ' + def[1] + (m[1].toLowerCase() === 'exercise' ? ' is-exercise' : '');
      div.innerHTML = '<p class="callout-title">' + AB.icon(def[2]) + '<span>' + (m[2].trim() || def[0]) + '</span></p>';
      if (!first.textContent.trim()) first.remove();
      while (bq.firstChild) div.appendChild(bq.firstChild);
      div.querySelectorAll('p').forEach(function (p) { p.innerHTML = p.innerHTML.trim().replace(/\n/g, '<br>'); });
      bq.replaceWith(div);
    });
  }

  /* ---- exercises: the answers open with a click. First think, then look. ---- */
  AB.numbered = function (html) {                  // "1. ... 2. ... 3. ..." becomes [[1, ...], [2, ...], [3, ...]]
    var m = html.match(/^(\d{1,2})\. /), out = [], n, hit;
    if (!m) return null;
    n = +m[1]; html = html.slice(m[0].length);
    while (true) {                                 // look for the next number first; an answer can be missing, so then one or two later
      for (var k = n + 1; k <= n + 3; k++) { hit = html.match(new RegExp('\\s' + k + '\\. (?=\\S)')); if (hit) break; }
      if (!hit) break;
      out.push([n, html.slice(0, hit.index)]); n = k; html = html.slice(hit.index + hit[0].length);
    }
    out.push([n, html]);
    return out.length > 1 ? out : null;
  };
  function answers(root) {
    root.querySelectorAll('.callout.is-exercise').forEach(function (box) {
      var p = [].slice.call(box.children, 2).find(function (n) { return n.tagName === 'P' && /^<strong>/.test(n.innerHTML); });
      if (!p) return;
      var d = document.createElement('details'), after = p.nextSibling, label = p.firstElementChild;
      d.className = 'answers';
      d.innerHTML = '<summary>' + label.innerHTML.replace(/[.:]\s*$/, '') + '</summary>';
      label.remove(); p.innerHTML = p.innerHTML.trim();
      var list = AB.numbered(p.innerHTML);
      if (list) d.insertAdjacentHTML('beforeend', '<ol>' + list.map(function (i) { return '<li value="' + i[0] + '">' + i[1] + '</li>'; }).join('') + '</ol>');
      p.replaceWith(d);
      if (!list && p.innerHTML) d.appendChild(p);
      while (after) { var follow = after.nextSibling; d.appendChild(after); after = follow; }
    });
  }

  function headings(root) {
    var toc = [], used = {};
    root.querySelectorAll('h2, h3').forEach(function (h) {
      var base = AB.slugify(h.textContent), slug = base, i = 2;
      while (used[slug]) slug = base + '-' + (i++);
      used[slug] = true; h.id = slug;
      toc.push({ level: h.tagName === 'H2' ? 2 : 3, text: h.textContent, slug: slug });
    });
    return toc;
  }

  /* ---- diagrams: mermaid is big, so load it only when a page needs it ---- */
  var loading = null;
  function loadMermaid() {
    if (!loading) loading = new Promise(function (ok, bad) {
      var s = document.createElement('script');
      s.src = AB.root + 'assets/vendor/mermaid.min.js';
      s.onload = function () { ok(window.mermaid); }; s.onerror = bad;
      document.head.appendChild(s);
    });
    return loading;
  }
  function draw(root) {
    var nodes = [].slice.call(root.querySelectorAll('.mermaid'));
    if (!nodes.length) return Promise.resolve();
    nodes.forEach(function (n) {
      if (!n.dataset.src) n.dataset.src = n.textContent;
      n.removeAttribute('data-processed');
    });
    return loadMermaid().then(function (mermaid) {
      var dark = document.documentElement.getAttribute('data-theme') === 'dark';
      var c = dark
        ? { box: '#1f2a36', line: '#8291a1', text: '#e8ecf0', group: '#161d25', edge: '#465463', hl: '#3a2a12', hll: '#ee9233', bad: '#3a1d1b', badl: '#f28b80', ok: '#173024', okl: '#63c98c', bg: '#11171e' }
        : { box: '#f1f4f8', line: '#5f6b78', text: '#18222e', group: '#fafbfc', edge: '#bcc5cf', hl: '#fdeedd', hll: '#d9730d', bad: '#fdeeec', badl: '#b42318', ok: '#e9f6ee', okl: '#1a7f47', bg: '#ffffff' };
      mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'base', flowchart: { htmlLabels: true, curve: 'linear', padding: 18 },
        themeVariables: { fontFamily: getComputedStyle(document.body).fontFamily, fontSize: '15px', primaryColor: c.box, primaryTextColor: c.text, primaryBorderColor: c.edge,
          lineColor: c.line, textColor: c.text, clusterBkg: c.group, clusterBorder: c.edge, titleColor: c.text, edgeLabelBackground: c.bg, background: c.bg,
          secondaryColor: c.box, tertiaryColor: c.group, noteBkgColor: c.hl, noteTextColor: c.text, noteBorderColor: c.hll,
          actorBkg: c.box, actorBorder: c.edge, actorTextColor: c.text, actorLineColor: c.edge, signalColor: c.line, signalTextColor: c.text,
          labelBoxBkgColor: c.box, labelBoxBorderColor: c.edge, labelTextColor: c.text, loopTextColor: c.text, activationBkgColor: c.box, activationBorderColor: c.edge } });
      var defs = '\nclassDef hl fill:' + c.hl + ',stroke:' + c.hll + ',color:' + c.text +
                 '\nclassDef bad fill:' + c.bad + ',stroke:' + c.badl + ',color:' + c.text +
                 '\nclassDef ok fill:' + c.ok + ',stroke:' + c.okl + ',color:' + c.text;
      return nodes.reduce(function (p, n, i) {
        return p.then(function () {
          var src = n.dataset.src;
          if (/^\s*(graph|flowchart)/.test(src)) src += defs;
          return mermaid.render('mmd-' + Date.now() + '-' + i, src).then(function (r) {
            n.innerHTML = r.svg; n.setAttribute('data-processed', '1');
            var svg = n.firstElementChild, w = svg.viewBox.baseVal.width;   // never shrink so much that text is unreadable
            n.dataset.w = Math.round(w); svg.style.maxWidth = w + 'px'; svg.style.minWidth = Math.round(w * 0.74) + 'px';
          }).catch(function (e) { console.error('diagram', e); n.textContent = n.dataset.src; n.classList.add('failed'); });
        });
      }, Promise.resolve());
    }).catch(function (e) {
      console.error('diagrams', e);
      nodes.forEach(function (n) { n.classList.add('failed'); });
    });
  }
  AB.redrawDiagrams = function () { return draw(document); };

  /* ---- run after the HTML is on the page; returns the heading list ---- */
  AB.enhance = function (root) {
    callouts(root); answers(root);
    var toc = headings(root);
    root.querySelectorAll('table').forEach(function (t) {
      if (t.closest('.screen')) return;
      if (t.tHead && !t.tHead.textContent.trim()) t.tHead.remove();   // tables written without column names
      var w = document.createElement('div'); w.className = 'table-scroll'; t.replaceWith(w); w.appendChild(t);
    });
    root.querySelectorAll('a[href^="http"]').forEach(function (a) { a.target = '_blank'; a.rel = 'noopener'; });
    if (window.Prism) Prism.highlightAllUnder(root);
    root.querySelectorAll('.code-btn.copy').forEach(function (b) {
      b.addEventListener('click', function () {
        var text = b.closest('.code-block').querySelector('code').textContent;
        navigator.clipboard.writeText(text).then(function () { AB.toast('Copied'); }, function () { AB.toast('Copy did not work. Please select the text and copy it.'); });
      });
    });
    AB.bindVisuals(root);
    AB.diagramsReady = draw(root);
    return toc;
  };
})(window.AB);
