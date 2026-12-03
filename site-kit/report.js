/*
 * The report page on every Freally docs site (owner, 2026-10-01; with no server
 * since 2026-12-03).
 *
 * The app opens /freally-<product>/report/#p=<payload>&l=<lang>, with `&c=1` when it
 * has put a picture of its own window on the clipboard (an `s` beside them, from
 * apps that still sign, is ignored: there is no server left to check it).
 * `p` is the app's facts, base64url JSON; this page shows them read-only, and the
 * person adds what happened and how. ⛔ Then the page sends nothing: it fills in a
 * GitHub issue and an email to the developer (report-compose.js), the same subject
 * and the same words in both, and the person opens one, adds a picture, and sends
 * it themselves. Opened without facts (from the site), it files a plain report.
 *
 * ⚠ Everything from the URL is drawn with textContent, never innerHTML, so a
 * report cannot put markup on the page; links are built by report-compose.js,
 * which encodes every part.
 */
(function () {
  'use strict';

  var Compose = window.FreallyReportCompose;
  var STORE = 'freally-report-lang';
  var html = document.documentElement;
  var product = html.getAttribute('data-product');
  var productName = html.getAttribute('data-product-name');
  var repo = Compose.issuesRepo(html.getAttribute('data-issues'));
  var STRINGS = window.FREALLY_REPORT_STRINGS || {};
  var LANGS = window.FREALLY_REPORT_LANGS || [{ code: 'en', name: 'English' }];
  var params = new URLSearchParams(window.location.hash.slice(1));
  var p = params.get('p');
  var pictured = params.get('c') === '1';
  var lang = 'en';

  function pickLanguage() {
    var wanted = [params.get('l')];
    try {
      wanted.push(window.localStorage.getItem(STORE));
    } catch (e) {
      /* storage may be off */
    }
    wanted = wanted.concat(navigator.languages || [navigator.language]);
    for (var i = 0; i < wanted.length; i += 1) {
      var tag = wanted[i];
      if (!tag) continue;
      if (STRINGS[tag]) return tag;
      var base = tag.split('-')[0];
      for (var code in STRINGS) if (code.split('-')[0] === base) return code;
    }
    return 'en';
  }

  function t(key, vars) {
    var text = (STRINGS[lang] && STRINGS[lang][key]) || STRINGS.en[key] || key;
    vars = vars || {};
    vars.product = productName;
    vars.email = Compose.EMAIL;
    return text.replace(/\{(\w+)\}/g, function (_, name) {
      return vars[name] !== undefined ? String(vars[name]) : '';
    });
  }

  function decode(payload) {
    try {
      var b64 = payload.replace(/-/g, '+').replace(/_/g, '/');
      b64 += '==='.slice((b64.length + 3) % 4);
      var bytes = Uint8Array.from(atob(b64), function (c) {
        return c.charCodeAt(0);
      });
      return JSON.parse(new TextDecoder('utf-8').decode(bytes));
    } catch (e) {
      return null;
    }
  }

  var app = p ? decode(p) : null;
  if (!app || typeof app !== 'object' || app.product !== product) app = null;
  // The same report opened twice has the same number; one started here, its own.
  var id = Compose.reportId(app ? p : String(Date.now()) + Math.random());

  function $(name) {
    return document.getElementById(name);
  }

  function row(table, label, value, mono) {
    if (value === undefined || value === null || value === '') return;
    var tr = document.createElement('tr');
    var th = document.createElement('th');
    var td = document.createElement('td');
    th.textContent = label;
    td.textContent = Compose.scrub(value);
    if (mono) td.className = 'mono';
    tr.appendChild(th);
    tr.appendChild(td);
    table.appendChild(tr);
  }

  function drawFacts() {
    var table = $('facts');
    table.textContent = '';
    if (!app) return;
    var when = '';
    try {
      when = new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeStyle: 'short' }).format(
        new Date(app.time * 1000),
      );
    } catch (e) {
      when = '';
    }
    row(table, t('fact.kind'), t('kind.' + app.kind));
    row(table, t('fact.type'), app.type);
    row(table, t('fact.message'), app.message);
    row(table, t('fact.location'), app.location, true);
    row(table, t('fact.version'), app.version);
    row(table, t('fact.build'), app.build, true);
    row(table, t('fact.os'), app.os);
    row(table, t('fact.host'), app.host);
    row(table, t('fact.time'), when);
    row(table, t('fact.crash'), app.crash_id, true);
    if (Array.isArray(app.frames) && app.frames.length) {
      row(table, t('fact.frames'), app.frames.join('\n'), true);
    }
  }

  function report() {
    return Compose.compose({
      productName: productName,
      app: app,
      what: $('what').value,
      steps: $('steps').value,
      lang: lang,
      id: id,
    });
  }

  /** The three links and the subject, as the words stand now. */
  function fill() {
    var r = report();
    var links = Compose.links({ repo: repo, subject: r.subject, body: r.body });
    $('github').href = links.github;
    $('gmail').href = links.gmail;
    $('mailto').href = links.mailto;
    $('subject').textContent = r.subject;
  }

  function draw() {
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = t('title') + ' · ' + productName;
    var nodes = document.querySelectorAll('[data-t]');
    for (var i = 0; i < nodes.length; i += 1) nodes[i].textContent = t(nodes[i].getAttribute('data-t'));
    $('email-note').textContent = t('email.note');
    $('picture').textContent = t(pictured ? 'picture.ready' : 'picture.how');
    $('intro').hidden = !app;
    $('none').hidden = !!app;
    $('recorded').hidden = !app;
    drawFacts();
    fill();
  }

  function say(key, good) {
    var status = $('status');
    status.textContent = t(key);
    status.className = good ? 'status good' : 'status bad';
  }

  function copy() {
    var r = report();
    var text = r.subject + '\n\n' + r.body;
    var done = function () {
      say('copied', true);
    };
    var fallback = function () {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      var ok = false;
      try {
        ok = document.execCommand('copy');
      } catch (e) {
        ok = false;
      }
      document.body.removeChild(area);
      if (ok) done();
      else say('copyFailed', false);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else {
      fallback();
    }
  }

  function languages() {
    var select = $('lang');
    for (var i = 0; i < LANGS.length; i += 1) {
      if (!STRINGS[LANGS[i].code]) continue;
      var option = document.createElement('option');
      option.value = LANGS[i].code;
      option.textContent = LANGS[i].name;
      option.lang = LANGS[i].code;
      select.appendChild(option);
    }
    select.value = lang;
    select.addEventListener('change', function () {
      lang = select.value;
      try {
        window.localStorage.setItem(STORE, lang);
      } catch (e) {
        /* storage may be off */
      }
      draw();
    });
  }

  // ⚠ A second report opened in the same tab changes only the fragment, which
  // reloads nothing: read the new report from the start.
  window.addEventListener('hashchange', function () {
    window.location.reload();
  });

  lang = pickLanguage();
  languages();
  $('what').addEventListener('input', fill);
  $('steps').addEventListener('input', fill);
  $('form').addEventListener('submit', function (event) {
    event.preventDefault();
  });
  ['github', 'gmail', 'mailto'].forEach(function (road) {
    $(road).addEventListener('click', function () {
      fill();
      say('opened', true);
    });
  });
  $('copy').addEventListener('click', copy);
  draw();
})();
