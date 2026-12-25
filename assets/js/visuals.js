/* ==========================================================================
   visuals.js - the two picture types of the book.
   ```arch    an architecture diagram with service icons and "follow the steps"
   ```screen  a simple drawing of a console page with numbered buttons
   The README explains how to write them.
   ========================================================================== */
window.AB = window.AB || {};
(function (AB) {
  'use strict';
  var esc = function (s) { return AB.escapeHtml(s); };
  var SPRITE = AB.root + 'assets/img/aws-icons.svg#';

  /* ---- small white line drawings for everything that is not an AWS service ---- */
  var G = {
    user: '<circle cx="12" cy="8" r="3.6"/><path d="M4.8 20a7.2 7.2 0 0 1 14.4 0"/>',
    users: '<circle cx="9" cy="8.5" r="3.1"/><path d="M3 19.5a6 6 0 0 1 12 0M15.5 5.8a3 3 0 0 1 0 5.6M17 14.2a6 6 0 0 1 4 5.3"/>',
    browser: '<rect x="3" y="4.5" width="18" height="15" rx="1.5"/><path d="M3 9h18M6 6.8h.01M8.5 6.8h.01"/>',
    mobile: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
    laptop: '<rect x="5" y="5" width="14" height="10" rx="1"/><path d="M2.5 18.5h19"/>',
    server: '<rect x="4" y="4" width="16" height="6.5" rx="1"/><rect x="4" y="13.5" width="16" height="6.5" rx="1"/><path d="M7.5 7.3h.01M7.5 16.8h.01M11 7.3h6M11 16.8h6"/>',
    db: '<ellipse cx="12" cy="6" rx="7" ry="2.7"/><path d="M5 6v12c0 1.5 3.1 2.7 7 2.7s7-1.2 7-2.7V6M5 12c0 1.5 3.1 2.7 7 2.7s7-1.2 7-2.7"/>',
    disk: '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="12" cy="12" r="3.4"/><path d="M12 12h.01"/>',
    bucket: '<path d="M4.5 6.5h15L17.5 20h-11z"/><ellipse cx="12" cy="6.5" rx="7.5" ry="2.2"/>',
    file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    files: '<path d="M8 3h7l4 4v10H8z"/><path d="M5 7v14h10"/>',
    code: '<path d="M8.5 7L3.5 12l5 5M15.5 7l5 5-5 5"/>',
    terminal: '<rect x="3" y="4.5" width="18" height="15" rx="1.5"/><path d="M7 9.5l3 2.5-3 2.5M12.5 15h4"/>',
    git: '<circle cx="7" cy="5.5" r="2.2"/><circle cx="7" cy="18.5" r="2.2"/><circle cx="17" cy="9" r="2.2"/><path d="M7 7.7v8.6M17 11.2c0 3-4 3.3-9 3.8"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
    lock: '<rect x="5" y="11" width="14" height="9.5" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3M12 15v2"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l8.5-8.5M16 7l3 3"/>',
    shield: '<path d="M12 3l7.5 3v5.5c0 4.5-3 7.8-7.5 9.5-4.5-1.7-7.5-5-7.5-9.5V6z"/><path d="M9 12l2.2 2.2L15.3 10"/>',
    mail: '<rect x="3" y="5.5" width="18" height="13" rx="1.5"/><path d="M3.5 7l8.5 6 8.5-6"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
    globe: '<circle cx="12" cy="12" r="8.7"/><path d="M3.3 12h17.4M12 3.3c5 5 5 12.4 0 17.4M12 3.3c-5 5-5 12.4 0 17.4"/>',
    office: '<path d="M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3"/>',
    container: '<path d="M12 3l8.5 4.5v9L12 21l-8.5-4.5v-9z"/><path d="M3.5 7.5L12 12l8.5-4.5M12 12v9"/>',
    containers: '<rect x="3" y="12" width="5.5" height="5.5"/><rect x="9.3" y="12" width="5.5" height="5.5"/><rect x="15.6" y="12" width="5.5" height="5.5"/><rect x="6.2" y="5.7" width="5.5" height="5.5"/><rect x="12.5" y="5.7" width="5.5" height="5.5"/>',
    k8s: '<path d="M12 2.8l7.4 3.6 1.8 8-5.1 6.4H7.9l-5.1-6.4 1.8-8z"/><circle cx="12" cy="12.2" r="3"/><path d="M12 5.7v3.5M12 15.2v3.5M6 9.3l3.2 1.6M18 9.3l-3.2 1.6M7.3 16.8l2.4-2.6M16.7 16.8l-2.4-2.6"/>',
    queue: '<rect x="3" y="8" width="4.5" height="8"/><rect x="9.7" y="8" width="4.5" height="8"/><rect x="16.4" y="8" width="4.5" height="8"/>',
    func: '<path d="M6 20l6-12M8 4h2.5L18 20h-2.5"/>',
    chart: '<path d="M4 4v16h16M8 16v-4M12 16V8M16 16v-6"/>',
    bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5h4"/>',
    money: '<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.3c-.5-.9-1.5-1.3-2.8-1.3-1.6 0-2.7.7-2.7 1.9 0 2.8 5.6 1.3 5.6 4.2 0 1.2-1.2 2-2.9 2-1.4 0-2.5-.5-3-1.5M12 6.3v11.4"/>',
    bug: '<ellipse cx="12" cy="13" rx="4.5" ry="6"/><path d="M12 7v12M7.5 11H4M20 11h-3.5M8 16.5L5 19M16 16.5l3 2.5M8.5 8L6.5 5M15.5 8l2-3"/>',
    robot: '<rect x="5" y="8" width="14" height="11" rx="2"/><path d="M12 8V4.5M9 13h.01M15 13h.01M9.5 16.3h5M2.5 12v3M21.5 12v3"/>',
    network: '<rect x="9" y="3.5" width="6" height="5"/><rect x="3" y="15.5" width="6" height="5"/><rect x="15" y="15.5" width="6" height="5"/><path d="M12 8.5V12M6 15.5V12h12v3.5"/>',
    package: '<path d="M4 7.5L12 3.5l8 4v9l-8 4-8-4z"/><path d="M4 7.5l8 4 8-4M12 11.5v9M8 5.5l8 4"/>',
    cloud: '<path d="M7 18a4.5 4.5 0 0 1-.4-9 6 6 0 0 1 11.5 1.6A3.7 3.7 0 0 1 17.6 18z"/>',
    box: '<rect x="4.5" y="4.5" width="15" height="15" rx="1.5"/>',
    cpu: '<rect x="6" y="6" width="12" height="12" rx="1.5"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/>',
    check: '<circle cx="12" cy="12" r="8.5"/><path d="M8.3 12.2l2.5 2.5 4.9-5.3"/>',
    cross: '<circle cx="12" cy="12" r="8.5"/><path d="M9 9l6 6M15 9l-6 6"/>',
    play: '<circle cx="12" cy="12" r="8.5"/><path d="M10 8.5v7l5.5-3.5z"/>',
    table: '<rect x="3.5" y="5" width="17" height="14"/><path d="M3.5 9.7h17M3.5 14.3h17M9.2 5v14"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    book: '<path d="M5 4.5h11a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3z"/><path d="M5 16.5a3 3 0 0 1 3-3h11"/>',
    split: '<circle cx="5" cy="12" r="2.2"/><circle cx="19" cy="5.5" r="2.2"/><circle cx="19" cy="18.5" r="2.2"/><path d="M7.2 12H11l4-6.5h1.8M11 12l4 6.5h1.8"/>',
    door: '<path d="M6 21V3.5h12V21M3.5 21h17M14.5 12.5h.01"/>',
    chat: '<path d="M4 5h16v11h-9l-4.5 4v-4H4z"/>'
  };
  AB.glyphs = Object.keys(G);

  /* ======================================================================
     ```arch
     ====================================================================== */
  var CW = 116, CH = 118, IC = 52;                      // one grid cell, and the icon size
  var num = parseFloat;

  function parseArch(raw) {
    var d = { nodes: {}, order: [], groups: [], edges: [], steps: [], title: '', w: 6, h: 3, errors: [] };
    raw.split('\n').forEach(function (ln) {
      var s = ln.trim(), m; if (!s || s[0] === '#') return;
      if ((m = s.match(/^title:\s*(.+)$/))) d.title = m[1];
      else if ((m = s.match(/^size:\s*([\d.]+)x([\d.]+)$/))) { d.w = num(m[1]); d.h = num(m[2]); }
      else if ((m = s.match(/^group:\s*"([^"]*)"\s+([\d.]+),([\d.]+)\s+([\d.]+)x([\d.]+)\s+(\w+)$/)))
        d.groups.push({ label: m[1], x: num(m[2]), y: num(m[3]), w: num(m[4]), h: num(m[5]), type: m[6] });
      else if ((m = s.match(/^node:\s*([\w-]+)\s+"([^"]*)"\s+([\d.]+),([\d.]+)\s+([\w]+)(?::(\w+))?$/))) {
        d.nodes[m[1]] = { id: m[1], label: m[2].split('|'), cx: (num(m[3]) + 0.5) * CW, cy: (num(m[4]) + 0.5) * CH - 10, icon: m[5], color: m[6] || '' };
        d.order.push(m[1]);
      }
      else if ((m = s.match(/^edge:\s*([\w-]+)\s*>\s*([\w-]+)(?:\s+"([^"]*)")?\s*(.*)$/)))
        d.edges.push({ a: m[1], b: m[2], label: m[3] || '', opt: m[4].replace(/[\[\]]/g, ' ').split(/\s+/).filter(Boolean) });
      else if ((m = s.match(/^step:\s*([\w-]+)(?:\s*>\s*([\w-]+))?\s*\|\s*(.+)$/))) d.steps.push({ a: m[1], b: m[2] || '', text: m[3] });
      else d.errors.push(s);
    });
    d.edges.forEach(function (e) { if (!d.nodes[e.a] || !d.nodes[e.b]) d.errors.push('edge ' + e.a + ' > ' + e.b); });
    d.steps.forEach(function (e) { if (!d.nodes[e.a] || (e.b && !d.nodes[e.b])) d.errors.push('step ' + e.a + ' ' + e.b); });
    d.edges = d.edges.filter(function (e) { return d.nodes[e.a] && d.nodes[e.b]; });
    return d;
  }

  function wrap(t, max) {                               // split a long label into lines
    var out = [''];
    t.split(' ').forEach(function (w) {
      var l = out[out.length - 1];
      if (l && (l + ' ' + w).length > max) out.push(w); else out[out.length - 1] = l ? l + ' ' + w : w;
    });
    return out;
  }

  function icon(n) {
    var x = n.cx - IC / 2, y = n.cy - IC / 2;
    if (G[n.icon]) return '<rect class="tile ' + n.color + '" x="' + x + '" y="' + y + '" width="' + IC + '" height="' + IC + '" rx="6"/>' +
      '<svg class="glyph" x="' + (x + 9) + '" y="' + (y + 9) + '" width="' + (IC - 18) + '" height="' + (IC - 18) + '" viewBox="0 0 24 24">' + G[n.icon] + '</svg>';
    var raw = n.icon.indexOf('r_') === 0;               // resource icons have no coloured tile
    return (raw ? '<rect class="plain" x="' + x + '" y="' + y + '" width="' + IC + '" height="' + IC + '" rx="6"/>' : '') +
      '<use href="' + SPRITE + n.icon + '" x="' + (raw ? x + 5 : x) + '" y="' + (raw ? y + 5 : y) + '" width="' + (raw ? IC - 10 : IC) + '" height="' + (raw ? IC - 10 : IC) + '"/>';
  }

  /* where a line leaves or enters a node */
  function port(n, side) {
    var h = IC / 2 + 5;
    if (side === 'l') return [n.cx - h, n.cy]; if (side === 'r') return [n.cx + h, n.cy];
    if (side === 't') return [n.cx, n.cy - h]; return [n.cx, n.cy + IC / 2 + n.lines * 16 + 7];
  }
  function route(a, b, opt) {
    var dx = b.cx - a.cx, dy = b.cy - a.cy, o = opt.filter(function (x) { return /^[lrtb]{2}$/.test(x); })[0], p, q, m;
    if (!o) {
      if (Math.abs(dy) < 14) o = dx > 0 ? 'rl' : 'lr';
      else if (Math.abs(dx) < 14) o = dy > 0 ? 'bt' : 'tb';
      else if (Math.abs(dx) > CW * 0.7) o = dx > 0 ? 'rl' : 'lr';
      else o = dy > 0 ? 'bt' : 'tb';
    }
    p = port(a, o[0]); q = port(b, o[1]);
    var H = function (s) { return s === 'l' || s === 'r'; };
    if (o === 'bb' || o === 'tt') {                     // a loop under or over both nodes
      m = o === 'bb' ? Math.max(p[1], q[1]) + 18 : Math.min(p[1], q[1]) - 18; return [p, [p[0], m], [q[0], m], q];
    }
    if (Math.abs(p[0] - q[0]) < 1 || Math.abs(p[1] - q[1]) < 1) return [p, q];
    if (H(o[0]) && H(o[1])) { m = (p[0] + q[0]) / 2; return [p, [m, p[1]], [m, q[1]], q]; }
    if (!H(o[0]) && !H(o[1])) { m = (p[1] + q[1]) / 2; return [p, [p[0], m], [q[0], m], q]; }
    return H(o[0]) ? [p, [q[0], p[1]], q] : [p, [p[0], q[1]], q];
  }
  function pathOf(pts) {                                // rounded corners
    var s = 'M' + pts[0].join(' '), r = 7;
    for (var i = 1; i < pts.length - 1; i++) {
      var a = pts[i - 1], c = pts[i], b = pts[i + 1], la = Math.hypot(c[0] - a[0], c[1] - a[1]), lb = Math.hypot(b[0] - c[0], b[1] - c[1]), k = Math.min(r, la / 2, lb / 2);
      s += 'L' + (c[0] - (c[0] - a[0]) / la * k) + ' ' + (c[1] - (c[1] - a[1]) / la * k) + 'Q' + c.join(' ') + ' ' + (c[0] + (b[0] - c[0]) / lb * k) + ' ' + (c[1] + (b[1] - c[1]) / lb * k);
    }
    return s + 'L' + pts[pts.length - 1].join(' ');
  }
  function arrow(from, to) {
    var a = Math.atan2(to[1] - from[1], to[0] - from[0]), c = Math.cos(a), s = Math.sin(a), L = 9, W = 4.6;
    return '<path class="head" d="M' + to[0] + ' ' + to[1] + 'L' + (to[0] - L * c + W * s) + ' ' + (to[1] - L * s - W * c) + 'L' + (to[0] - L * c - W * s) + ' ' + (to[1] - L * s + W * c) + 'Z"/>';
  }

  AB.archHtml = function (raw) {
    var d = parseArch(raw), W = d.w * CW, H = d.h * CH, out = [], labels = [], low = 0;
    if (d.errors.length) console.error('arch diagram:', d.errors.join(' ; '));
    d.groups.forEach(function (g) {
      var k = d.groups.filter(function (o) { return o !== g && o.x <= g.x && o.y <= g.y && o.x + o.w >= g.x + g.w && o.y + o.h >= g.y + g.h; }).length * 5 + 3;
      var x = g.x * CW + k, y = g.y * CH + k, w = g.w * CW - 2 * k, h = g.h * CH - 2 * k;
      out.push('<g class="grp ' + g.type + '"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="6"/><text x="' + (x + 10) + '" y="' + (y + 17) + '">' + esc(g.label) + '</text></g>');
    });
    d.order.forEach(function (id) {
      var n = d.nodes[id], t = [];
      wrap(n.label[0], 15).forEach(function (l) { t.push(['', l]); });
      n.label.slice(1).forEach(function (p) { wrap(p, 17).forEach(function (l) { t.push(['sub', l]); }); });
      n.lines = t.length;
      n.text = t.map(function (l, i) { return '<text class="' + l[0] + '" x="' + n.cx + '" y="' + (n.cy + IC / 2 + 16 + i * 16) + '">' + esc(l[1]) + '</text>'; }).join('');
    });
    d.edges.forEach(function (e) {
      var pts = route(d.nodes[e.a], d.nodes[e.b], e.opt), n = pts.length, best = 0, bi = 0;
      pts.forEach(function (p) { low = Math.max(low, p[1]); });
      for (var i = 0; i < n - 1; i++) { var l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) * (pts[i + 1][1] === pts[i][1] ? 1.4 : 1); if (l > best) { best = l; bi = i; } }
      var mx = (pts[bi][0] + pts[bi + 1][0]) / 2, my = (pts[bi][1] + pts[bi + 1][1]) / 2;
      var cls = e.opt.filter(function (x) { return /^(dashed|ok|bad|hl)$/.test(x); }).join(' '), nos = [];
      d.steps.forEach(function (s, i) { if ((s.a === e.a && s.b === e.b) || (s.a === e.b && s.b === e.a)) nos.push(i + 1); });
      e.steps = nos;
      out.push('<g class="edge ' + cls + '" data-a="' + e.a + '" data-b="' + e.b + '"><path class="line" d="' + pathOf(pts) + '"/>' + arrow(pts[n - 2], pts[n - 1]) +
        (e.opt.indexOf('both') >= 0 ? arrow(pts[1], pts[0]) : '') + '</g>');
      var horiz = pts[bi][1] === pts[bi + 1][1], lw = e.label.length * 6.9 + 10;
      if (e.label) labels.push('<g class="lbl ' + cls + '"><rect x="' + (mx - lw / 2) + '" y="' + (horiz ? my - 24 : my - 9) + '" width="' + lw + '" height="18" rx="3"/><text x="' + mx + '" y="' + (horiz ? my - 11 : my + 4) + '">' + esc(e.label) + '</text></g>');
    });
    if (d.order.length) H = Math.min(H, Math.max.apply(0, d.order.map(function (id) { return d.nodes[id].cy + IC / 2 + d.nodes[id].lines * 16 + 18; }).concat(d.groups.map(function (g) { return (g.y + g.h) * CH; }))));   // no empty space below
    H = Math.max(H, low + 14);                          // a loop under the nodes must fit
    d.order.forEach(function (id) { var n = d.nodes[id]; out.push('<g class="node" data-id="' + id + '">' + icon(n) + n.text + '</g>'); });
    var steps = d.steps.length ? '<div class="steps"><div class="steps-bar"><button type="button" class="step-prev" aria-label="Previous step">' + AB.icon('chevron') + '</button><button type="button" class="step-next">Follow the steps</button><span class="step-count" aria-live="polite">' + d.steps.length + ' steps</span></div><ol>' +
      d.steps.map(function (s) { return '<li data-a="' + s.a + '" data-b="' + s.b + '" tabindex="0">' + marked.parseInline(s.text) + '</li>'; }).join('') + '</ol></div>' : '';
    return '<div class="figure arch' + (d.errors.length ? ' failed' : '') + '"><div class="arch-scroll"><svg viewBox="0 0 ' + W + ' ' + H + '" style="max-width:' + W + 'px;min-width:' + Math.round(W * 0.7) + 'px" role="img" aria-label="' + esc(d.title || 'Architecture diagram') + '">' +
      out.join('') + labels.join('') + '</svg></div>' + (d.title ? '<p class="figure-title">' + esc(d.title) + '</p>' : '') + steps + '</div>';
  };

  function bindArch(fig) {
    var items = [].slice.call(fig.querySelectorAll('.steps li')); if (!items.length) return;
    var now = -1, next = fig.querySelector('.step-next'), prev = fig.querySelector('.step-prev'), count = fig.querySelector('.step-count'), svg = fig.querySelector('svg');
    function show(i) {
      now = i; svg.classList.toggle('playing', i >= 0);
      items.forEach(function (li, k) { li.classList.toggle('on', k === i); });
      svg.querySelectorAll('.on').forEach(function (x) { x.classList.remove('on', 'back'); });
      if (i >= 0) {
        var a = items[i].dataset.a, b = items[i].dataset.b;
        [a, b].forEach(function (id) { var n = id && svg.querySelector('.node[data-id="' + id + '"]'); if (n) n.classList.add('on'); });
        if (b) svg.querySelectorAll('.edge').forEach(function (e) {
          if (e.dataset.a === a && e.dataset.b === b) e.classList.add('on');
          else if (e.dataset.a === b && e.dataset.b === a && !svg.querySelector('.edge[data-a="' + a + '"][data-b="' + b + '"]')) e.classList.add('on', 'back');
        });
      }
      next.textContent = i < 0 ? 'Follow the steps' : i === items.length - 1 ? 'Finish' : 'Next step';
      prev.disabled = i < 0; count.textContent = i < 0 ? items.length + ' steps' : 'Step ' + (i + 1) + ' of ' + items.length;
    }
    next.addEventListener('click', function () { show(now === items.length - 1 ? -1 : now + 1); });
    prev.addEventListener('click', function () { show(now - 1); });
    items.forEach(function (li, i) {
      li.addEventListener('click', function () { show(now === i ? -1 : i); });
      li.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(now === i ? -1 : i); } });
    });
    show(-1);
  }

  /* ======================================================================
     ```screen
     ====================================================================== */
  var BRAND = {
    aws: ['AWS Console', 'N. Virginia', 'my-account'], azure: ['Azure portal', '', 'you@example.com'],
    gcp: ['Google Cloud console', 'my-project', 'you@example.com'], github: ['GitHub', '', 'you'], plain: ['', '', '']
  };
  function badges(t) {                                  // "Create {2}" -> text + number button
    var ns = []; t = t.replace(/\s*\{(\d+)\}/g, function (_, n) { ns.push(n); return ''; });
    return { text: t.trim(), html: ns.map(function (n) { return '<button type="button" class="pin" data-n="' + n + '" aria-label="Explain number ' + n + '">' + n + '</button>'; }).join('') };
  }
  function cells(t) { return t.split('|').map(function (x) { return x.trim(); }).filter(function (x) { return x !== ''; }); }
  function btns(t) {
    return cells(t).map(function (c) {
      var k = ''; if (c[0] === '!') { k = ' primary'; c = c.slice(1); } else if (c[0] === '-') { k = ' off'; c = c.slice(1); }
      var b = badges(c); return '<span class="s-b"><span class="s-btn' + k + '">' + esc(b.text) + '</span>' + b.html + '</span>';
    }).join('');
  }
  function kv(t) { var i = t.indexOf('='), b; if (i < 0) { b = badges(t); return [b.text, '', b.html]; } b = badges(t.slice(0, i).replace(/\s*\{\d+\}/g, '') + (t.match(/\{\d+\}/g) || []).join('')); return [b.text, badges(t.slice(i + 1)).text, b.html]; }

  AB.screenHtml = function (raw) {
    var cut = raw.split(/\n---\s*\n/), o = { cloud: 'aws', path: '', region: null, menu: '', title: '' };
    var main = [], side = [], target = main, open = false, inTable = false;
    var end = function () { if (inTable) { target.push('</tbody></table></div>'); inTable = false; } };
    var put = function (h) { end(); target.push(h); };
    var close = function () { end(); if (open) target.push('</div>'); open = false; };
    cut[0].split('\n').forEach(function (ln) {
      var m = ln.trim().match(/^(\w+):\s*(.*)$/); if (!m) { if (ln.trim()) console.error('screen line:', ln); return; }
      var k = m[1], v = m[2], b, f;
      if (k in o) o[k] = v;
      else if (k === 'panel' || k === 'side') { close(); target = k === 'side' ? side : target === side ? main : target; b = badges(v); target.push('<div class="s-panel">' + (b.text ? '<p class="s-h">' + esc(b.text) + b.html + '</p>' : '')); open = true; }
      else if (k === 'end') { close(); target = main; }
      else if (k === 'h') { b = badges(v); put('<p class="s-title">' + esc(b.text) + b.html + '</p>'); }
      else if (k === 'p') { b = badges(v); put('<p class="s-p">' + esc(b.text) + b.html + '</p>'); }
      else if (k === 'bar') { f = v.split('||'); b = badges(f[0]); put('<div class="s-bar"><p class="s-title">' + esc(b.text) + b.html + '</p><div class="s-btns">' + btns(f[1] || '') + '</div></div>'); }
      else if (k === 'buttons') put('<div class="s-btns end">' + btns(v) + '</div>');
      else if (k === 'input' || k === 'select' || k === 'area') { f = kv(v); put('<div class="s-field"><p>' + esc(f[0]) + f[2] + '</p><span class="s-' + k + '">' + (k === 'area' ? esc(f[1]).replace(/\\n/g, '\n') : esc(f[1]) || '&nbsp;') + '</span></div>'); }
      else if (k === 'info') { f = kv(v); put('<div class="s-kv"><span>' + esc(f[0]) + f[2] + '</span><b>' + esc(f[1]) + '</b></div>'); }
      else if (k === 'radio' || k === 'check' || k === 'toggle') put('<div class="s-opts">' + cells(v).map(function (c) { var on = c[0] === '*'; b = badges(on ? c.slice(1) : c); return '<span class="s-' + k + (on ? ' on' : '') + '"><i></i>' + esc(b.text) + b.html + '</span>'; }).join('') + '</div>');
      else if (k === 'tiles') put('<div class="s-tiles">' + cells(v).map(function (c) { var on = c[0] === '*'; b = badges(on ? c.slice(1) : c); f = b.text.split('::'); return '<span class="s-tile' + (on ? ' on' : '') + '"><b>' + esc(f[0].trim()) + b.html + '</b>' + (f[1] ? '<small>' + esc(f[1].trim()) + '</small>' : '') + '</span>'; }).join('') + '</div>');
      else if (k === 'tabs') put('<div class="s-tabs">' + cells(v).map(function (c) { var on = c[0] === '*'; b = badges(on ? c.slice(1) : c); return '<span class="' + (on ? 'on' : '') + '">' + esc(b.text) + b.html + '</span>'; }).join('') + '</div>');
      else if (k === 'table') { end(); target.push('<div class="s-table"><table><thead><tr>' + v.split('|').map(function (c) { b = badges(c); return '<th>' + esc(b.text) + b.html + '</th>'; }).join('') + '</tr></thead><tbody>'); inTable = true; }
      else if (k === 'row') { var sel = v[0] === '*'; target.push('<tr class="' + (sel ? 'on' : '') + '">' + (sel ? v.slice(1) : v).split('|').map(function (c) { b = badges(c); var s = b.text.replace(/^\((ok|bad|wait|off)\)\s*/, ''), st = (b.text.match(/^\((\w+)\)/) || [])[1]; return '<td>' + (st ? '<i class="dot ' + st + '"></i>' : '') + esc(s) + b.html + '</td>'; }).join('') + '</tr>'); }
      else if (k === 'alert') { f = v.match(/^(info|warn|ok|bad)\s+(.*)$/) || [0, 'info', v]; b = badges(f[2]); put('<p class="s-alert ' + f[1] + '">' + esc(b.text) + b.html + '</p>'); }
      else if (k === 'bars') { f = v.split('|'); var vals = f[0].split(',').map(num), mx = Math.max.apply(0, vals); b = badges(f[1] || ''); put('<div class="s-chart"><div class="s-bars">' + vals.map(function (x) { return '<i style="height:' + Math.max(2, Math.round(x / mx * 100)) + '%"' + (x === mx ? ' class="top"' : '') + '></i>'; }).join('') + '</div><p>' + esc(b.text) + b.html + '</p></div>'); }
      else console.error('screen element:', k);
    });
    close();
    var B = BRAND[o.cloud] || BRAND.aws, notes = {}, list = '';
    (cut[1] || '').split('\n').forEach(function (ln) {
      var m = ln.match(/^(\d+)\.\s*(?:\[([$!+])\]\s*)?(.*)$/); if (!m) return;
      var tag = { $: ['cost', 'Costs money'], '!': ['care', 'Be careful'], '+': ['good', 'Recommended'] }[m[2]], html = marked.parseInline(m[3]);
      notes[m[1]] = 1; list += '<li data-n="' + m[1] + '"><span class="pin-no">' + m[1] + '</span><div>' + (tag ? '<em class="tag ' + tag[0] + '">' + tag[1] + '</em>' : '') + html + '</div></li>';
    });
    var region = o.region === null ? B[1] : o.region, crumb = o.path.split('>').map(function (x) { return x.trim(); }).filter(Boolean);
    var menu = o.menu ? '<div class="s-menu">' + cells(o.menu).map(function (c) { var on = c[0] === '*'; var b = badges(on ? c.slice(1) : c); return '<span class="' + (on ? 'on' : '') + '">' + esc(b.text) + b.html + '</span>'; }).join('') + '</div>' : '';
    var rb = badges(region || '');
    return '<div class="figure screen ' + o.cloud + '"><div class="s-frame">' +
      (o.cloud === 'plain' ? '' : '<div class="s-top"><b>' + AB.icon(o.cloud === 'github' ? 'code' : 'cloud') + esc(B[0]) + '</b><span class="s-search">' + AB.icon('search') + 'Search</span><span class="s-right">' + (rb.text ? '<span>' + esc(rb.text) + ' ▾' + rb.html + '</span>' : '') + '<span class="s-acct">' + esc(B[2]) + ' ▾</span></span></div>') +
      (crumb.length ? '<div class="s-crumb">' + crumb.map(function (c, i) { return i === crumb.length - 1 ? '<b>' + esc(c) + '</b>' : '<span>' + esc(c) + '</span>'; }).join('<i>›</i>') + '</div>' : '') +
      '<div class="s-body">' + menu + '<div class="s-main">' + main.join('') + '</div>' + (side.length ? '<div class="s-side">' + side.join('') + '</div>' : '') + '</div></div>' +
      '<p class="figure-title">' + (o.title ? esc(o.title) + (/[?!.]$/.test(o.title) ? ' ' : '. ') : '') + '<span>Simplified drawing. Press a number to see what it does.</span></p>' +
      (list ? '<ol class="s-notes">' + list + '</ol>' : '') + '</div>';
  };

  function bindScreen(fig) {
    var pop = null;
    function hide() { if (pop) { pop.remove(); pop = null; } fig.querySelectorAll('.on-note').forEach(function (x) { x.classList.remove('on-note'); }); }
    fig.querySelectorAll('.pin').forEach(function (p) {
      p.addEventListener('click', function (e) {
        e.stopPropagation(); var was = p.classList.contains('on-note'); hide(); if (was) return;
        var note = fig.querySelector('.s-notes li[data-n="' + p.dataset.n + '"]'); if (!note) return;
        p.classList.add('on-note'); note.classList.add('on-note');
        pop = document.createElement('div'); pop.className = 's-pop'; pop.setAttribute('role', 'status'); pop.innerHTML = note.querySelector('div').innerHTML; fig.appendChild(pop);
        var f = fig.getBoundingClientRect(), r = p.getBoundingClientRect(), w = Math.min(330, f.width - 16);
        pop.style.width = w + 'px'; pop.style.left = Math.max(8, Math.min(f.width - w - 8, r.left - f.left + r.width / 2 - w / 2)) + 'px'; pop.style.top = (r.bottom - f.top + 8) + 'px';
      });
    });
    fig.querySelectorAll('.s-notes li').forEach(function (li) {
      li.addEventListener('mouseenter', function () { fig.querySelectorAll('.pin[data-n="' + li.dataset.n + '"]').forEach(function (x) { x.classList.add('hover'); }); });
      li.addEventListener('mouseleave', function () { fig.querySelectorAll('.pin.hover').forEach(function (x) { x.classList.remove('hover'); }); });
    });
    fig.addEventListener('click', hide);
    fig.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
  }

  AB.bindVisuals = function (root) {
    root.querySelectorAll('.figure.arch').forEach(bindArch);
    root.querySelectorAll('.figure.screen').forEach(bindScreen);
  };
})(window.AB);
