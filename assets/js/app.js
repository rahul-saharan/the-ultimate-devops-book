/* ==========================================================================
   app.js - the book itself: pages, sidebar, search, progress, bookmarks, theme.
   ========================================================================== */
window.AB = window.AB || {};
(function (AB) {
  'use strict';
  var BOOK = 'The Ultimate DevOps Book';
  var $ = function (id) { return document.getElementById(id); };
  var esc = AB.escapeHtml;
  var toc = null, flat = [], byId = {}, el = {};

  /* ---------- addresses: each chapter is a real page, ch/<id>/ ---------- */
  // Inside the book, links are written as #/ch/vpc#subnets. This makes the real address of them.
  function address(link) {
    var m = link.match(/^#\/ch\/([\w-]+)(#.*)?$/);
    return AB.root + (m ? 'ch/' + m[1] + '/' + (m[2] || '') : link === '#/' ? '' : link);
  }
  function realLinks(box) { box.querySelectorAll('a[href^="#/"]').forEach(function (a) { a.href = address(a.getAttribute('href')); }); }
  function go(url) { if (url !== location.href) history.pushState(null, '', url); route(); }

  /* ---------- saved in this browser only ---------- */
  // The saved data keeps its first name, 'awsbook-'. A new name would delete the progress of every reader.
  function load(key, def) { try { return JSON.parse(localStorage.getItem('awsbook-' + key)) || def; } catch (e) { return def; } }
  function save(key, val) { try { localStorage.setItem('awsbook-' + key, JSON.stringify(val)); } catch (e) {} }
  var read = new Set(load('read', [])), marks = new Set(load('bookmarks', []));
  function saveRead() { save('read', Array.from(read)); }
  function saveMarks() { save('bookmarks', Array.from(marks)); }

  AB.toast = function (msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(AB.toast.t); AB.toast.t = setTimeout(function () { t.classList.remove('show'); }, 2200);
  };

  /* ---------- sidebar ---------- */
  function buildSidebar() {
    $('nav-tree').innerHTML = toc.parts.map(function (part) {
      return '<details class="nav-part"><summary>' + AB.icon('chevron') + esc(part.title) + '</summary><div>' + part.chapters.map(function (ch) {
        return '<a class="nav-chapter" data-id="' + ch.id + '" href="#/ch/' + ch.id + '"><span class="ch-num">' + ch.num + '</span><span>' + esc(ch.title) + '</span></a>';
      }).join('') + '</div></details>';
    }).join('');
    realLinks($('nav-tree'));
  }
  function setActive(id) {
    var hit = null;
    document.querySelectorAll('.nav-chapter').forEach(function (a) {
      var on = a.dataset.id === id; a.classList.toggle('active', on);
      if (on) { a.setAttribute('aria-current', 'page'); hit = a; } else a.removeAttribute('aria-current');
    });
    var part = hit ? hit.closest('details') : document.querySelector('.nav-part');
    if (part) part.open = true;
    if (hit) {
      var box = $('sidebar'), top = hit.offsetTop;
      if (top < box.scrollTop + 60 || top > box.scrollTop + box.clientHeight - 80) box.scrollTop = top - box.clientHeight / 3;
    }
  }
  function updateProgress() {
    var done = flat.filter(function (c) { return read.has(c.id); }).length;
    $('progress-bar').style.width = done / flat.length * 100 + '%';
    $('progress-label').textContent = done + ' of ' + flat.length + ' chapters read';
    document.querySelectorAll('.nav-chapter').forEach(function (a) { a.classList.toggle('done', read.has(a.dataset.id)); });
    return done;
  }

  /* ---------- search ---------- */
  var index = null;
  function loadIndex() {
    if (index) return;
    index = flat.map(function (c) { return { t: c.title, c: c.part, r: '#/ch/' + c.id, x: (c.summary + ' ' + c.keywords) }; });
    fetch(AB.root + 'data/search-index.json').then(function (r) { return r.ok ? r.json() : []; }).then(function (more) {
      index = index.concat(more); if (el.search.classList.contains('show')) runSearch(el.input.value);
    }).catch(function () {});
  }
  function mark(text, terms) {
    var re = new RegExp('(' + terms.map(function (t) { return esc(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')', 'ig');
    return esc(text).replace(re, '<mark>$1</mark>');
  }
  function runSearch(q) {
    var terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) { el.results.innerHTML = '<div class="search-empty">Try a service like S3, a word like subnet, or a question like free tier.</div>'; return; }
    var hits = [];
    index.forEach(function (e) {
      var title = e.t.toLowerCase(), text = (e._x || (e._x = e.x.toLowerCase())), score = 0, all = true;
      terms.forEach(function (t) {
        var a = title.indexOf(t) >= 0, b = text.indexOf(t) >= 0;
        if (!a && !b) all = false;
        if (a) score += new RegExp('(^|\\W)' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(title) ? 8 : 4;
        if (b) score += 1;
      });
      if (all) hits.push({ e: e, s: score });
    });
    hits.sort(function (a, b) { return b.s - a.s; });
    el.results.innerHTML = hits.length ? hits.slice(0, 25).map(function (h, i) {
      var at = Math.max(0, h.e._x.indexOf(terms[0]) - 40), snip = h.e.x.slice(at, at + 130);
      return '<a class="search-result' + (i ? '' : ' sel') + '" href="' + address(h.e.r) + '"><div class="sr-title">' + mark(h.e.t, terms) + '</div><div class="sr-snip">' + (at ? '…' : '') + mark(snip, terms) + '…</div></a>';
    }).join('') : '<div class="search-empty">Nothing found for “' + esc(q) + '”. Try one shorter word.</div>';
  }
  var before = null;
  function openSearch() { before = document.activeElement; loadIndex(); el.search.classList.add('show'); el.input.value = ''; runSearch(''); el.input.focus(); }
  function closeSearch() { if (!el.search.classList.contains('show')) return; el.search.classList.remove('show'); if (before) before.focus(); }

  /* ---------- pages ---------- */
  function layout(wide) { document.querySelector('.content-wrap').classList.toggle('is-wide', wide); $('toc-right').innerHTML = ''; }
  function footer() {
    return '<footer class="site-footer"><p>The Ultimate DevOps Book. A free guide to DevOps and the cloud, by Rahul Saharan. You may share and change it under the licence <a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="license">CC BY-SA 4.0</a>.</p>' +
      '<p>This is an independent book. It is not made or approved by Amazon, Microsoft, Google or any other company in it. All product names belong to their owners. AWS and Amazon Web Services are trademarks of Amazon.com, Inc. or its affiliates. Prices change, so always check the official price page before you spend money.</p></footer>';
  }
  function renderHome() {
    layout(true); setActive(null); document.title = BOOK + ': Learn DevOps and Cloud, in Simple Words';
    var last = byId[load('last', '')];
    function path(id, title, text, cls) { return '<a class="path ' + (cls || '') + '" href="#/ch/' + id + '"><b>' + title + '</b><span>' + text + '</span></a>'; }
    el.content.innerHTML =
      '<section class="hero"><h1>The Ultimate DevOps Book</h1>' +
      '<p>Learn DevOps and the cloud from zero, in simple words, up to your first job. See what every button does, build ten real projects, repair broken systems, and keep your bill small.</p>' +
      '<div class="btn-row">' + (last ? '<a class="btn btn-primary" href="#/ch/' + last.id + '">Continue: ' + esc(last.title) + '</a><a class="btn" href="#/ch/' + flat[0].id + '">Start from chapter 1</a>'
        : '<a class="btn btn-primary" href="#/ch/' + flat[0].id + '">Start reading</a><a class="btn" href="#/tools/cost">Open the cost calculator</a>') + '</div></section>' +
      '<section class="home-sec"><h2>Where do you want to start?</h2><div class="paths">' +
      path('welcome', 'I am new to all this', 'Prepare your computer, then start with what a server is. No experience needed.') +
      path('devops-roadmap', 'I want a cloud or DevOps job', 'A plan for 24 weeks: Linux, Docker, Kubernetes, Terraform and interviews.') +
      path('project-static-site', 'I want to build', 'Ten complete projects, with every command.') +
      path('one-app-1', 'I am a developer', 'Take one app from the first test to production: Docker, CI/CD, Kubernetes, Terraform, alarms.') +
      path('repair-lab', 'I want to practice', 'Sixteen broken systems on your own computer. Find the reason and repair them.') +
      path('ec2-basics', 'I know the basics', 'Go to servers, storage, databases and serverless.') +
      path('aws-azure-gcp', 'Azure or Google Cloud?', 'Compare the big clouds, and try each of them once.') +
      path('connect-domain', 'I have a domain name', 'Connect it to Vercel, Netlify, GitHub Pages, AWS and many more.') +
      path('home-cloud', 'I have an old computer', 'Make your own cloud at home, for free.') +
      path('billing-basics', 'I am worried about my bill', 'How AWS charges you, and how to pay less.', 'money') +
      '</div></section>' +
      '<section class="home-sec"><h2>All chapters</h2><div class="parts">' + toc.parts.map(function (p) {
        return '<section><h3>' + esc(p.title) + '</h3><ol>' + p.chapters.map(function (c) { return '<li><a href="#/ch/' + c.id + '">' + esc(c.title) + '</a></li>'; }).join('') + '</ol></section>';
      }).join('') + '</div></section>' + footer();
    realLinks(el.content); window.scrollTo(0, 0);
  }

  var watcher = null, spy = null, ticket = 0, shown = null;
  function plainCopy(box) {                    // something did not load: show the text that is already in the page
    if (!box || !box.querySelector('.chapter-nav')) return false;
    document.documentElement.classList.remove('js'); return true;
  }
  function jump(anchor) { var n = anchor && $(anchor); if (n) n.scrollIntoView(); else window.scrollTo(0, 0); }
  function renderChapter(id, anchor) {
    if (shown === id) return jump(anchor);     // the chapter is already here, only the place changes
    var ch = byId[id], mine = ++ticket, plain = el.content.querySelector('.static');
    shown = null;
    if (!ch) { layout(true); setActive(null); document.title = 'Page not found - ' + BOOK; el.content.innerHTML = '<h1>Page not found</h1><p>There is no chapter with this address.</p><p><a class="btn" href="#/">Go to all chapters</a></p>'; return; }
    layout(false); setActive(id); document.title = ch.title + ' - ' + BOOK;
    fetch(AB.root + 'content/' + ch.file, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }).then(function (md) {
      if (mine !== ticket) return;            // the reader already moved to another page
      el.content.innerHTML = '<div class="chapter-meta"><span>' + esc(ch.part) + '</span><span class="lvl ' + ch.level + '">' + ch.level.charAt(0).toUpperCase() + ch.level.slice(1) + '</span><span>' + esc(ch.time) + ' read</span>' +
        '<button class="bookmark-btn" id="bookmark" type="button"></button></div><div id="body"></div>';
      var body = $('body'); body.innerHTML = AB.renderMarkdown(md);
      var heads = AB.enhance(body);
      body.insertAdjacentHTML('beforeend', nav(ch)); realLinks(body); shown = id;
      bookmarkButton(id); rightToc(heads); save('last', id);
      jump(anchor);
      if (anchor) AB.diagramsReady.then(function () { if (mine === ticket) jump(anchor); });
      if (watcher) watcher.disconnect();      // a chapter counts as read when you reach its end
      watcher = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting && !read.has(id)) { read.add(id); saveRead(); updateProgress(); }
      });
      AB.diagramsReady.then(function () { if (mine === ticket) watcher.observe(body.querySelector('.chapter-nav')); });
    }).catch(function (e) {
      if (mine !== ticket) return; console.error(e);
      if (plainCopy(plain)) return;
      el.content.innerHTML = '<h1>' + esc(ch.title) + '</h1><p>This chapter did not load. Check your internet and try again.</p><p><button class="btn" type="button" onclick="location.reload()">Try again</button></p>';
    });
  }
  function nav(ch) {
    var p = flat[ch.index - 1], n = flat[ch.index + 1];
    return (ch.more ? '<aside class="more"><b>Read more about this</b><ul>' + ch.more.map(function (id) { var c = byId[id]; return '<li><a href="#/ch/' + id + '">' + esc(c.title) + '</a><span>' + esc(c.summary) + '</span></li>'; }).join('') + '</ul></aside>' : '') + report(ch) +
      '<nav class="chapter-nav" aria-label="Previous and next chapter">' +
      (p ? '<a class="prev" href="#/ch/' + p.id + '"><div class="dir">Previous</div><div class="title">' + esc(p.title) + '</div></a>' : '') +
      (n ? '<a class="next" href="#/ch/' + n.id + '"><div class="dir">Next</div><div class="title">' + esc(n.title) + '</div></a>' : '') + '</nav>';
  }
  function report(ch) {                        // only when toc.json knows the address of the repository
    if (!/^https:\/\/./.test(toc.repo || '')) return '';
    var repo = toc.repo.replace(/\/$/, '');
    return '<p class="muted report">Is something wrong or hard to understand? <a href="' + esc(repo + '/issues/new?title=' + encodeURIComponent(ch.title + ': ') + '&body=' + encodeURIComponent('Chapter: content/' + ch.file + '\n\nWhat is wrong?\n')) +
      '" target="_blank" rel="noopener">Tell us</a>, or <a href="' + esc(repo + '/edit/main/content/' + ch.file) + '" target="_blank" rel="noopener">repair it yourself</a>.</p>';
  }
  function bookmarkButton(id) {
    var b = $('bookmark');
    function sync() { var on = marks.has(id); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.innerHTML = AB.icon('bookmark') + (on ? 'Bookmarked' : 'Bookmark'); }
    b.addEventListener('click', function () { if (marks.has(id)) marks.delete(id); else marks.add(id); saveMarks(); sync(); AB.toast(marks.has(id) ? 'Bookmark saved' : 'Bookmark removed'); });
    sync();
  }
  function rightToc(heads) {
    var box = $('toc-right'); if (spy) window.removeEventListener('scroll', spy); spy = null;
    if (heads.length < 2) return;
    box.innerHTML = '<h4>On this page</h4>' + heads.map(function (h) { return '<a href="' + address('#/ch/' + shown + '#' + h.slug) + '" data-s="' + h.slug + '" class="lvl-' + h.level + '">' + esc(h.text) + '</a>'; }).join('');
    var links = [].slice.call(box.querySelectorAll('a'));
    links.forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); $(a.dataset.s).scrollIntoView(); history.replaceState(null, '', '#' + a.dataset.s); }); });
    spy = function () { var cur = 0; heads.forEach(function (h, i) { var n = $(h.slug); if (n && n.getBoundingClientRect().top < 110) cur = i; }); links.forEach(function (a, i) { a.classList.toggle('active', i === cur); }); };
    window.addEventListener('scroll', spy, { passive: true }); spy();
  }

  function renderProgress() {
    layout(true); setActive(null); document.title = 'Your progress - ' + BOOK;
    var done = updateProgress(), pct = Math.round(done / flat.length * 100), last = byId[load('last', '')];
    function row(c, rm) { return '<div><a href="#/ch/' + c.id + '">' + esc(c.title) + '</a><small>' + esc(c.part) + '</small>' + (rm ? '<button type="button" data-rm="' + c.id + '" aria-label="Remove bookmark: ' + esc(c.title) + '">Remove</button>' : '') + '</div>'; }
    var saved = flat.filter(function (c) { return marks.has(c.id); });
    el.content.innerHTML = '<h1>Your progress</h1><p class="muted">Saved in this browser only. No account needed. A chapter counts as read when you reach its end.</p>' +
      '<div class="prog-now"><strong>' + pct + '%</strong><div class="grow"><div class="bar"><i style="width:' + pct + '%"></i></div>' + done + ' of ' + flat.length + ' chapters read</div>' +
      '<a class="btn btn-primary" href="#/ch/' + (last || flat[0]).id + '">' + (last ? 'Continue: ' + esc(last.title) : 'Start reading') + '</a></div>' +
      '<h2>Bookmarks</h2>' + (saved.length ? '<div class="row-list">' + saved.map(function (c) { return row(c, true); }).join('') + '</div>' : '<p class="muted">No bookmarks yet. Press Bookmark at the top of any chapter to keep it here.</p>') +
      '<h2>Progress by part</h2>' + toc.parts.map(function (p) { var d = p.chapters.filter(function (c) { return read.has(c.id); }).length; return '<div class="part-row"><span>' + esc(p.title) + '</span><span class="bar"><i style="width:' + d / p.chapters.length * 100 + '%"></i></span><span>' + d + '/' + p.chapters.length + '</span></div>'; }).join('') +
      '<h2>Start again</h2><div class="btn-row"><button class="btn" id="rs-read" type="button">Clear reading progress</button><button class="btn" id="rs-marks" type="button">Clear bookmarks</button></div>' + footer();
    realLinks(el.content); window.scrollTo(0, 0);
    el.content.querySelectorAll('[data-rm]').forEach(function (b) { b.addEventListener('click', function () { marks.delete(b.dataset.rm); saveMarks(); renderProgress(); }); });
    $('rs-read').addEventListener('click', function () { if (confirm('Clear your reading progress? Bookmarks stay.')) { read.clear(); saveRead(); save('last', ''); renderProgress(); } });
    $('rs-marks').addEventListener('click', function () { if (confirm('Remove all bookmarks?')) { marks.clear(); saveMarks(); renderProgress(); } });
  }

  function route() {
    var hash = location.hash, wanted = /^#\//.test(hash) && address(hash);
    if (wanted && wanted !== location.href) { history.replaceState(null, '', wanted); hash = location.hash; }   // old links: #/ch/vpc
    var ch = location.href.slice(AB.root.length).match(/^ch\/([\w-]+)/), parts = hash.replace(/^#\/?/, '').split('/');
    closeSearch(); sidebar(false);
    var real = document.querySelector('link[rel=canonical]');   // phones share this address
    if (real) real.href = toc.site + (ch ? 'ch/' + ch[1] + '/' : '');
    if (ch) return renderChapter(ch[1], hash.slice(1));
    ticket++; shown = null;
    if (parts[0] === 'progress') return renderProgress();
    if (parts[0] === 'tools') { layout(true); setActive(null); document.title = AB.tools.render(el.content, parts[1]) + ' - ' + BOOK; window.scrollTo(0, 0); return; }
    renderHome();
  }

  /* ---------- theme, mobile menu, keys ---------- */
  function theme() {
    var b = $('theme-toggle'), root = document.documentElement;
    function sync() { b.innerHTML = AB.icon(root.getAttribute('data-theme') === 'dark' ? 'sun' : 'moon'); }
    b.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next); try { localStorage.setItem('awsbook-theme', next); } catch (e) {}
      sync(); AB.redrawDiagrams();
    });
    sync();
  }
  function sidebar(open) { $('sidebar').classList.toggle('open', open); $('sidebar-backdrop').classList.toggle('show', open); $('menu-toggle').setAttribute('aria-expanded', open); }
  function wire() {
    $('menu-toggle').addEventListener('click', function () { sidebar(!$('sidebar').classList.contains('open')); });
    $('sidebar-backdrop').addEventListener('click', function () { sidebar(false); });
    $('skip-link').addEventListener('click', function (e) { e.preventDefault(); el.content.focus(); });
    $('header-search').addEventListener('click', openSearch);
    el.search.addEventListener('click', function (e) { if (e.target === el.search || e.target.closest('.search-result')) closeSearch(); });
    el.input.addEventListener('input', function () { runSearch(this.value); });
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); return openSearch(); }
      var open = el.search.classList.contains('show');
      if (e.key === '/' && !open && !/^(input|textarea|select)$/i.test(e.target.tagName)) { e.preventDefault(); return openSearch(); }
      if (e.key === 'Escape') { closeSearch(); sidebar(false); }
      if (!open) return;
      var all = [].slice.call(el.results.querySelectorAll('.search-result')), i = all.findIndex(function (a) { return a.classList.contains('sel'); });
      if (!all.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); all[i].classList.remove('sel');
        var n = all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]; n.classList.add('sel'); n.scrollIntoView({ block: 'nearest' });
      }
      if (e.key === 'Enter') { e.preventDefault(); go(all[i].href); }
    });
    document.addEventListener('click', function (e) {      // links inside the book do not load a new page
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || a.target) return;
      var url = /^#\//.test(a.getAttribute('href')) ? address(a.getAttribute('href')) : a.href;
      if (url.indexOf(AB.root) || !/^(index\.html)?(#.*)?$|^ch\/[\w-]+\/(#.*)?$/.test(url.slice(AB.root.length))) return;
      e.preventDefault(); go(url);
    });
    window.addEventListener('popstate', route);
  }

  function boot() {
    el = { content: $('content'), search: $('search-overlay'), input: $('search-input'), results: $('search-results') };
    document.querySelectorAll('[data-icon]').forEach(function (n) { if (n.tagName === 'I') n.outerHTML = AB.icon(n.dataset.icon); else n.innerHTML = AB.icon(n.dataset.icon); });
    theme(); wire();
    fetch(AB.root + 'toc.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (t) {
      toc = t; var n = 0;
      toc.parts.forEach(function (p) { p.chapters.forEach(function (c) { c.part = p.title; c.index = flat.length; c.num = c.appendix || ++n; flat.push(c); byId[c.id] = c; }); });
      if (/^https:\/\/./.test(t.repo || '')) { $('repo-link').href = t.repo; $('repo-link').hidden = false; }
      buildSidebar(); updateProgress(); route();
    }).catch(function (e) {
      console.error(e); if (plainCopy(el.content.querySelector('.static'))) return;
      el.content.innerHTML = '<h1>The book did not load</h1><p>If you opened <code>index.html</code> by double-clicking it, the browser blocks the chapters. Run this in the book folder, then open <code>http://localhost:8000</code>:</p><pre><code>python3 -m http.server</code></pre>';
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(window.AB);
