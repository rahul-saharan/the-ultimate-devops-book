/* ==========================================================================
   tools.js - three small tools that run in the browser.
   1) cost calculator  2) CIDR (IP range) calculator  3) IAM policy tester
   Nothing is sent anywhere. No AWS account is needed.
   ========================================================================== */
window.AB = window.AB || {};
(function (AB) {
  'use strict';
  var HOURS = 730;                       // AWS counts a month as 730 hours
  var T = AB.tools = {};
  function money(n) { return '$' + (n < 0.005 ? 0 : n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function esc(s) { return AB.escapeHtml(s); }

  /* ---------------------------- 1. cost ---------------------------- */
  function tiered(gb, tiers) {
    var left = gb, sum = 0;
    tiers.forEach(function (t) { var use = t[0] === null ? left : Math.min(left, t[0]); sum += use * t[1]; left -= use; });
    return sum;
  }

  /* v = plain object of numbers, p = data/prices.json. Returns { rows, total, tips } */
  T.computeBill = function (v, p) {
    var rows = [], tips = [];
    function add(name, how, usd) { if (usd > 0) rows.push({ name: name, how: how, usd: usd }); }
    function n(k) { return Math.max(0, Number(v[k]) || 0); }

    var hrs = Math.min(n('ec2Hours') * 4.345, HOURS);
    if (n('ec2Hours') >= 168) hrs = HOURS;
    add('EC2 servers', n('ec2Count') + ' × ' + v.ec2Type + ', ' + Math.round(hrs) + ' hours each', n('ec2Count') * hrs * p.ec2[v.ec2Type]);
    add('EBS disks', n('ebsGb') + ' GB gp3', n('ebsGb') * p.ebsGp3);
    add('Public IPv4 addresses', n('ipv4') + ' × 730 hours', n('ipv4') * HOURS * p.publicIpv4Hour);
    add('Load balancers', n('alb') + ' × 730 hours, about 1 LCU each', n('alb') * HOURS * (p.albHour + p.lcuHour));
    add('NAT gateways', n('nat') + ' × 730 hours', n('nat') * HOURS * p.natHour);
    if (n('nat')) add('NAT data processing', n('natGb') + ' GB', n('natGb') * p.natGb);
    var az = v.rdsMulti ? 2 : 1;
    add('RDS database', n('rdsCount') + ' × ' + v.rdsType + (v.rdsMulti ? ', Multi-AZ' : ''), n('rdsCount') * HOURS * p.rds[v.rdsType] * az);
    if (n('rdsCount')) add('RDS storage', n('rdsGb') + ' GB' + (v.rdsMulti ? ', Multi-AZ' : ''), n('rdsCount') * n('rdsGb') * p.rdsGp3 * az);
    add('S3 storage', n('s3Gb') + ' GB Standard', n('s3Gb') * p.s3Gb);
    var out = Math.max(0, n('outGb') - p.dataOutFreeGb);
    add('Data out to the internet', n('outGb') + ' GB, first ' + p.dataOutFreeGb + ' GB free', tiered(out, p.dataOutGb));
    var gbs = n('fnM') * 1e6 * (n('fnMs') / 1000) * (n('fnMb') / 1024);
    add('Lambda', n('fnM') + ' million calls', Math.max(0, n('fnM') - p.lambdaFreeReqM) * p.lambdaReqM + Math.max(0, gbs - p.lambdaFreeGbSec) * p.lambdaGbSec);
    add('API Gateway (HTTP API)', n('apiM') + ' million requests', n('apiM') * p.httpApiM);
    add('DynamoDB', n('ddbW') + 'M writes, ' + n('ddbR') + 'M reads, ' + n('ddbGb') + ' GB',
      n('ddbW') * p.ddbWriteM + n('ddbR') * p.ddbReadM + Math.max(0, n('ddbGb') - p.ddbFreeGb) * p.ddbGb);
    add('CloudWatch Logs', n('logGb') + ' GB written, first ' + p.logsFreeGb + ' GB free', Math.max(0, n('logGb') - p.logsFreeGb) * p.logsGb);

    if (n('ec2Count') && n('ec2Hours') >= 168) tips.push('Is this a test server? Running it 50 hours a week instead of all week cuts its hourly cost by about 70%.');
    if (n('ec2Count') && /^(t3|m7i)\./.test(v.ec2Type)) tips.push('The Graviton (ARM) version, such as ' + v.ec2Type.replace('t3.', 't4g.').replace('m7i.', 'm7g.') + ', costs about 20% less per hour.');
    if (n('nat')) tips.push('Each NAT gateway costs about $33 a month before any data. A free S3 gateway endpoint removes S3 traffic from it.');
    if (v.rdsMulti && n('rdsCount')) tips.push('Multi-AZ doubles the database price. Keep it for production and turn it off for test databases.');
    if (n('outGb') > 500) tips.push('Put CloudFront in front. Its pay-as-you-go plan includes 1 TB of free transfer every month.');
    if (n('logGb') > 50) tips.push('Send fewer logs, and set a retention period on every log group.');
    if (n('ipv4') > n('ec2Count') + n('alb') * 2 + n('nat')) tips.push('You may have unused public IPv4 addresses. Each costs about $3.65 a month.');
    rows.sort(function (a, b) { return b.usd - a.usd; });
    return { rows: rows, tips: tips, total: rows.reduce(function (s, r) { return s + r.usd; }, 0) };
  };

  var EMPTY = { ec2Type: 't4g.micro', ec2Count: 0, ec2Hours: 168, ebsGb: 0, ipv4: 0, alb: 0, nat: 0, natGb: 0, rdsType: 'db.t4g.micro', rdsCount: 0, rdsMulti: false, rdsGb: 20,
    s3Gb: 0, outGb: 0, fnM: 0, fnMs: 100, fnMb: 256, apiM: 0, ddbW: 0, ddbR: 0, ddbGb: 0, logGb: 0 };
  var PRESETS = {
    blog: ['Small blog on one server', { ec2Type: 't4g.micro', ec2Count: 1, ebsGb: 20, ipv4: 1, s3Gb: 5, outGb: 50, logGb: 1 }],
    web: ['Small company web app', { ec2Type: 't4g.medium', ec2Count: 2, ebsGb: 60, ipv4: 4, alb: 1, nat: 2, natGb: 100, rdsType: 'db.t4g.medium', rdsCount: 1, rdsMulti: true, rdsGb: 100, s3Gb: 200, outGb: 400, logGb: 30 }],
    api: ['Serverless API', { fnM: 5, fnMs: 120, fnMb: 256, apiM: 5, ddbW: 3, ddbR: 12, ddbGb: 10, s3Gb: 20, outGb: 60, logGb: 8 }],
    forgot: ['Things I forgot to delete', { ec2Type: 'm7i.large', ec2Count: 1, ebsGb: 300, ipv4: 3, alb: 1, nat: 1, natGb: 5, rdsType: 'db.t4g.large', rdsCount: 1, rdsGb: 100 }]
  };

  function renderCost(box) {
    fetch(AB.root + 'data/prices.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (p) {
      function num(k, label, step) { return '<label class="field">' + label + '<input type="number" min="0" step="' + (step || 1) + '" name="' + k + '" inputmode="decimal"></label>'; }
      function sel(k, label, map) {
        return '<label class="field wide">' + label + '<select name="' + k + '">' + Object.keys(map).map(function (o) {
          return '<option value="' + o + '">' + o + ' ($' + map[o] + '/h)</option>'; }).join('') + '</select></label>';
      }
      function set(title, inner) { return '<fieldset class="field-set"><legend>' + title + '</legend>' + inner + '</fieldset>'; }
      box.innerHTML =
        '<p>Type what you plan to run. You get a rough monthly bill, with the most expensive item first. Prices are for ' + esc(p.region) + ', checked on ' + esc(p.checked) + '. Tax, credits and small charges are not included.</p>' +
        '<label class="field" style="max-width:340px;margin-bottom:22px">Start from an example<select id="preset">' + Object.keys(PRESETS).map(function (k) { return '<option value="' + k + '">' + PRESETS[k][0] + '</option>'; }).join('') + '<option value="">Empty</option></select></label>' +
        '<div class="calc"><form id="calc-form">' +
        set('Servers', sel('ec2Type', 'EC2 size', p.ec2) + num('ec2Count', 'How many') + num('ec2Hours', 'Hours per week (max 168)') + num('ebsGb', 'EBS disk, total GB') + num('ipv4', 'Public IPv4 addresses')) +
        set('Network', num('alb', 'Load balancers') + num('nat', 'NAT gateways') + num('natGb', 'Data through NAT, GB') + num('outGb', 'Data out to internet, GB')) +
        set('Database', sel('rdsType', 'RDS size', p.rds) + num('rdsCount', 'How many') + num('rdsGb', 'Storage each, GB') + '<label class="field check"><input type="checkbox" name="rdsMulti">Multi-AZ (standby copy)</label>') +
        set('Serverless', num('fnM', 'Lambda calls, millions', 0.1) + num('fnMs', 'Time per call, ms') + num('fnMb', 'Memory, MB') + num('apiM', 'API requests, millions', 0.1) + num('ddbW', 'DynamoDB writes, millions', 0.1) + num('ddbR', 'DynamoDB reads, millions', 0.1) + num('ddbGb', 'DynamoDB data, GB')) +
        set('Storage and logs', num('s3Gb', 'S3 Standard, GB') + num('logGb', 'CloudWatch logs per month, GB')) +
        '</form><section class="bill" id="bill" aria-label="Estimated bill"></section></div>' +
        '<p class="muted">For an official estimate, use the <a href="https://calculator.aws" target="_blank" rel="noopener">AWS Pricing Calculator</a>. To learn how to estimate by hand, read <a href="#/ch/cost-estimate">Estimate a Cost Before You Build</a>.</p>';

      var form = box.querySelector('#calc-form');
      function fill(vals) {
        Object.keys(EMPTY).forEach(function (k) {
          var f = form.elements[k], v = k in vals ? vals[k] : EMPTY[k];
          if (f.type === 'checkbox') f.checked = v; else f.value = v;
        });
        update();
      }
      function update() {
        var v = {};
        Object.keys(EMPTY).forEach(function (k) { var f = form.elements[k]; v[k] = f.type === 'checkbox' ? f.checked : f.value; });
        var b = T.computeBill(v, p), max = b.rows.length ? b.rows[0].usd : 1;
        box.querySelector('#bill').innerHTML =
          '<div class="muted">Estimated bill</div><div class="total">' + money(b.total) + '</div><div class="muted">per month, or ' + money(b.total * 12) + ' per year</div>' +
          '<div class="rows">' + (b.rows.length ? b.rows.map(function (r) {
            return '<div class="r"><div><span>' + esc(r.name) + '<br><span class="muted">' + esc(r.how) + '</span></span><b>' + money(r.usd) + '</b></div><div class="bar"><i style="width:' + Math.max(1, r.usd / max * 100) + '%"></i></div></div>';
          }).join('') : '<p class="muted">Nothing costs money yet. Add a server or pick an example.</p>') + '</div>' +
          (b.tips.length ? '<b>How to pay less</b><ul class="tips">' + b.tips.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '');
      }
      form.addEventListener('input', update);
      form.addEventListener('submit', function (e) { e.preventDefault(); });
      box.querySelector('#preset').addEventListener('change', function () { fill(this.value ? PRESETS[this.value][1] : {}); });
      fill(PRESETS.blog[1]);
    }).catch(function () { box.innerHTML = '<p>The price list did not load. Please reload the page.</p>'; });
  }

  /* ---------------------------- 2. CIDR ---------------------------- */
  function toIp(n) { return [24, 16, 8, 0].map(function (s) { return (n >>> s) & 255; }).join('.'); }
  T.cidr = function (text) {
    var m = String(text).trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/);
    if (!m) return { error: 'Write it like this: 10.0.0.0/16' };
    var o = m.slice(1, 5).map(Number), bits = Number(m[5]);
    if (o.some(function (x) { return x > 255; })) return { error: 'Each of the four numbers must be between 0 and 255.' };
    if (bits > 32) return { error: 'The number after the slash must be between 0 and 32.' };
    var ip = ((o[0] << 24) | (o[1] << 16) | (o[2] << 8) | o[3]) >>> 0;
    var mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
    var start = (ip & mask) >>> 0, size = Math.pow(2, 32 - bits);
    return { start: toIp(start), end: toIp(start + size - 1), size: size, bits: bits, startNum: start,
      usable: bits >= 16 && bits <= 28 ? size - 5 : null, moved: start !== ip,
      isPrivate: (o[0] === 10 && bits >= 8) || (o[0] === 172 && o[1] >= 16 && o[1] <= 31 && bits >= 12) || (o[0] === 192 && o[1] === 168 && bits >= 16) };
  };
  T.split = function (c, bits) {
    var list = [], step = Math.pow(2, 32 - bits), count = Math.pow(2, bits - c.bits);
    for (var i = 0; i < Math.min(count, 16); i++) list.push(toIp(c.startNum + i * step) + '/' + bits);
    return { list: list, count: count };
  };
  function renderCidr(box) {
    box.innerHTML = '<p>A CIDR block is a range of IP addresses written in a short way. Type one to see what is inside it, and cut it into subnets.</p>' +
      '<div class="calc"><div><label class="field">IP range<input id="cidr-in" value="10.0.0.0/16" autocomplete="off" spellcheck="false"></label>' +
      '<label class="field" style="margin-top:14px">Cut it into subnets of size<select id="cidr-bits"></select></label></div><section class="bill" id="cidr-out" aria-live="polite"></section></div>' +
      '<p class="muted">To understand these numbers, read <a href="#/ch/networking-basics">Networking in Simple Words</a>.</p>';
    var inp = box.querySelector('#cidr-in'), sel = box.querySelector('#cidr-bits'), out = box.querySelector('#cidr-out');
    function bitsList(c) {
      var keep = Number(sel.value) || 24, h = '';
      for (var b = Math.max(c.bits, 16); b <= Math.max(28, c.bits); b++) h += '<option value="' + b + '">/' + b + ' (' + Math.pow(2, 32 - b).toLocaleString('en-US') + ' addresses)</option>';
      sel.innerHTML = h; sel.value = String(Math.min(Math.max(keep, c.bits, 16), Math.max(28, c.bits)));
    }
    function show() {
      var c = T.cidr(inp.value);
      if (c.error) { out.innerHTML = '<b>Check the range</b><p style="margin:6px 0 0">' + esc(c.error) + '</p>'; return; }
      bitsList(c);
      var s = T.split(c, Number(sel.value));
      out.innerHTML = '<div class="total">' + c.size.toLocaleString('en-US') + '</div><div class="muted">addresses in this range</div>' +
        '<div class="rows"><div class="r"><div><span>First address</span><b>' + c.start + '</b></div></div><div class="r"><div><span>Last address</span><b>' + c.end + '</b></div></div>' +
        (c.usable !== null ? '<div class="r"><div><span>Usable if this is one AWS subnet<br><span class="muted">AWS keeps 5 addresses in each subnet</span></span><b>' + c.usable.toLocaleString('en-US') + '</b></div></div>' : '') +
        '<div class="r"><div><span>Private range</span><b>' + (c.isPrivate ? 'Yes' : 'No') + '</b></div></div></div>' +
        (c.moved ? '<p>The range really starts at <b>' + c.start + '/' + c.bits + '</b>.</p>' : '') +
        (c.bits < 16 || c.bits > 28 ? '<p>AWS allows only /16 to /28 for a VPC or a subnet.</p>' : '') +
        '<b>' + s.count.toLocaleString('en-US') + ' subnet' + (s.count === 1 ? '' : 's') + ' of this size</b><ul class="tips">' + s.list.map(function (x) { return '<li>' + x + '</li>'; }).join('') + (s.count > s.list.length ? '<li>and more</li>' : '') + '</ul>';
    }
    inp.addEventListener('input', show); sel.addEventListener('change', show); show();
  }

  /* ------------------------- 3. IAM tester ------------------------- */
  function list(x) { return x === undefined ? [] : Array.isArray(x) ? x : [x]; }
  function like(pattern, value, ignoreCase) {
    var re = '^' + String(pattern).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$';
    return new RegExp(re, ignoreCase ? 'i' : '').test(value);
  }
  T.evalPolicy = function (policy, action, resource) {
    var allow = null, deny = null, skipped = 0;
    list(policy.Statement).forEach(function (s, i) {
      var name = s.Sid || 'statement ' + (i + 1);
      var a = s.Action !== undefined ? list(s.Action).some(function (p) { return like(p, action, true); })
        : s.NotAction !== undefined ? !list(s.NotAction).some(function (p) { return like(p, action, true); }) : false;
      var r = s.Resource !== undefined ? list(s.Resource).some(function (p) { return like(p, resource); })
        : s.NotResource !== undefined ? !list(s.NotResource).some(function (p) { return like(p, resource); }) : false;
      if (!a || !r) return;
      if (s.Condition) { skipped++; return; }
      if (s.Effect === 'Deny' && !deny) deny = name;
      if (s.Effect === 'Allow' && !allow) allow = name;
    });
    return { result: deny ? 'deny' : allow ? 'allow' : 'none', by: deny || allow, skipped: skipped };
  };
  var SAMPLE = { Version: '2012-10-17', Statement: [
    { Sid: 'ReadPhotos', Effect: 'Allow', Action: ['s3:GetObject', 's3:PutObject'], Resource: 'arn:aws:s3:::my-photos/*' },
    { Sid: 'NeverTouchPrivate', Effect: 'Deny', Action: 's3:*', Resource: 'arn:aws:s3:::my-photos/private/*' }] };
  function renderIam(box) {
    box.innerHTML = '<p>Paste an IAM policy, then ask: is this action allowed on this resource? The three rules are simple. Everything is blocked at first. An Allow opens it. A Deny always wins.</p>' +
      '<div class="calc"><div><label class="field">Policy (JSON)<textarea id="iam-p" rows="19" spellcheck="false">' + esc(JSON.stringify(SAMPLE, null, 2)) + '</textarea></label></div>' +
      '<div><label class="field">Action<input id="iam-a" value="s3:GetObject" autocomplete="off" spellcheck="false"></label><label class="field" style="margin:14px 0 20px">Resource (ARN)<input id="iam-r" value="arn:aws:s3:::my-photos/cat.jpg" autocomplete="off" spellcheck="false"></label><div id="iam-out" aria-live="polite"></div>' +
      '<p class="muted" style="margin-top:16px">Try changing <code>cat.jpg</code> to <code>private/cat.jpg</code>, or the action to <code>s3:DeleteObject</code>.</p></div></div>' +
      '<p class="muted">This is a small learning tool. It reads one policy and does not check conditions. For real accounts use the <a href="https://policysim.aws.amazon.com" target="_blank" rel="noopener">IAM policy simulator</a>. To learn policies, read <a href="#/ch/iam-policies">Reading and Writing IAM Policies</a>.</p>';
    var p = box.querySelector('#iam-p'), a = box.querySelector('#iam-a'), r = box.querySelector('#iam-r'), out = box.querySelector('#iam-out');
    function show() {
      var doc;
      try { doc = JSON.parse(p.value); } catch (e) { out.innerHTML = '<div class="verdict"><strong>The JSON has a mistake</strong>' + esc(e.message) + '</div>'; return; }
      var v = T.evalPolicy(doc || {}, a.value.trim(), r.value.trim());
      var text = v.result === 'allow' ? ['allow', 'Allowed', 'The statement “' + esc(v.by) + '” allows it, and nothing denies it.']
        : v.result === 'deny' ? ['deny', 'Blocked by a Deny', 'The statement “' + esc(v.by) + '” denies it. A Deny always wins.']
        : ['', 'Blocked', 'No statement allows this action on this resource, so AWS blocks it by default.'];
      out.innerHTML = '<div class="verdict ' + text[0] + '"><strong>' + text[1] + '</strong>' + text[2] + (v.skipped ? '<br>' + v.skipped + ' matching statement(s) with a Condition were skipped.' : '') + '</div>';
    }
    [p, a, r].forEach(function (x) { x.addEventListener('input', show); }); show();
  }

  T.pages = { cost: ['Cost calculator', renderCost], cidr: ['IP range calculator', renderCidr], iam: ['IAM policy tester', renderIam] };
  T.render = function (box, id) {
    if (!T.pages[id]) id = 'cost';
    box.innerHTML = '<h1>' + T.pages[id][0] + '</h1><nav class="tabs" aria-label="Tools">' + Object.keys(T.pages).map(function (k) {
      return '<a href="#/tools/' + k + '"' + (k === id ? ' class="on" aria-current="page"' : '') + '>' + T.pages[k][0] + '</a>'; }).join('') + '</nav><div id="tool"></div>';
    T.pages[id][1](box.querySelector('#tool'));
    return T.pages[id][0];
  };
})(window.AB);
