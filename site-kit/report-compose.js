/*
 * ⛔ Reports with no server (the owner, 2026-12-03): "see if we can do another free
 * alternative instead of something i have to keep reminding myself to keep doing".
 *
 * The report page fills in a GitHub issue and an email to the developer, with the
 * same subject (the app, its version, what went wrong and the report's number) and
 * the same words in both; the person reads them, adds a picture if they have one,
 * and sends them. Nothing is sent from the page, so there is no server to keep
 * alive, renew or pay for, and nothing for the person but a free GitHub account or
 * the email they already have.
 *
 * Pure functions, used by report.js in the page and by report-compose.test.mjs.
 * The body is English (the developer's inbox, searchable in one language); the page
 * around it speaks the person's.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FreallyReportCompose = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var EMAIL = 'freallyproducts@gmail.com';
  var DEFAULT_REPO = 'MikesRuthless12/freally-bugs';
  // Whole-link lengths each road takes safely: GitHub and Gmail answer a long
  // query (GitHub refuses past about 8 KB); a mail app may be handed a link by
  // Windows' shell, which stops near 2 KB.
  var LIMITS = { github: 7500, gmail: 7500, mailto: 1900 };
  var CUT = '\n\n[… cut to fit this link: the report page’s “Copy the whole report” has all of it]';
  var HEADLINE = 80;
  var KINDS = { crash: 'Crash', panic: 'Crash', error: 'Error' };

  /** `owner/name`, or the fleet's public inbox: never a URL or a path. */
  function issuesRepo(value) {
    return /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(String(value || '')) && !/\.\./.test(value)
      ? value
      : DEFAULT_REPO;
  }

  /**
   * The person's home folder taken out of everything that leaves: a Windows,
   * macOS or Linux user folder's name becomes `<you>`.
   */
  function scrub(text) {
    return String(text)
      .replace(/([A-Za-z]:[\\/]Users[\\/])[^\\/:*?"<>|\r\n]+/gi, '$1<you>')
      .replace(/\/Users\/[^/\s:]+/g, '/Users/<you>')
      .replace(/\/home\/[^/\s:]+/g, '/home/<you>');
  }

  /** FNV-1a over UTF-16 units, 32 bits, from `basis`. */
  function fnv(text, basis) {
    var h = basis >>> 0;
    for (var i = 0; i < text.length; i += 1) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h;
  }

  /**
   * The report's number, from what the app sent (`seed`): the same report opened
   * twice is the same number, so its issue and its email pair up.
   */
  function reportId(seed) {
    var alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
    var a = fnv(String(seed), 2166136261);
    var b = fnv(String(seed), 0x9e3779b9);
    var out = '';
    for (var i = 0; i < 8; i += 1) {
      var bits = i < 6 ? (a >>> (i * 5)) & 31 : (b >>> ((i - 6) * 5)) & 31;
      out += alphabet[bits];
    }
    return 'R-' + out;
  }

  function oneLine(text, max) {
    var line = String(text || '').replace(/\s+/g, ' ').trim();
    var chars = Array.from(line);
    return chars.length > max ? chars.slice(0, max - 1).join('') + '…' : line;
  }

  function firstLine(text) {
    return String(text || '').trim().split(/\r?\n/)[0];
  }

  function when(seconds) {
    var date = new Date(Number(seconds) * 1000);
    return isNaN(date.getTime()) ? '' : date.toISOString().replace(/\.\d{3}Z$/, 'Z');
  }

  /**
   * The subject and the body, the same for the issue and the email.
   * `app` is what the app recorded (null when the page was opened on its own).
   */
  function compose(input) {
    var app = input.app || null;
    var said = function (text) {
      var clean = scrub(String(text || '').trim());
      return clean || '(not said)';
    };
    var kind = app ? KINDS[app.kind] || 'Problem' : 'Problem';
    var headline = app ? app.message || app.type : firstLine(input.what);
    headline = oneLine(scrub(headline || ''), HEADLINE) || '(not said)';
    var name = input.productName + (app && app.version ? ' ' + app.version : '');
    var subject = '[' + name + '] ' + kind + ': ' + headline + ' · ' + input.id;

    var lines = [
      '### What happened',
      said(input.what),
      '',
      '### Steps to make it happen again',
      said(input.steps),
      '',
      '### Picture',
      'Paste a screenshot here with Ctrl+V (Cmd+V on a Mac), if you have one.',
    ];
    if (app) {
      var fact = function (label, value, code) {
        if (value === undefined || value === null || value === '') return;
        var text = scrub(value);
        lines.push('- **' + label + ':** ' + (code ? '`' + text + '`' : text));
      };
      lines.push('', '### What ' + input.productName + ' recorded');
      fact('Kind', kind);
      fact('Error', app.type);
      fact('Message', app.message);
      fact('Where in the code', app.location, true);
      fact('Version', app.version);
      fact('Build', app.build, true);
      fact('System', app.os);
      fact('Running in', app.host);
      fact('When', app.time ? when(app.time) : '');
      fact('Crash ID', app.crash_id, true);
      if (Array.isArray(app.frames) && app.frames.length) {
        lines.push('- **Stack:**', '```', scrub(app.frames.join('\n')), '```');
      }
    }
    lines.push('', input.id + ' · from the Freally report page' + (input.lang ? ' · ' + input.lang : ''));
    return { subject: subject, body: lines.join('\n') };
  }

  /** `make(body)` with as much of `body` as keeps the link within `max`. */
  function fit(make, body, max) {
    var whole = make(body);
    if (whole.length <= max) return whole;
    var chars = Array.from(body);
    var low = 0;
    var high = chars.length;
    while (low < high) {
      var mid = (low + high + 1) >> 1;
      if (make(chars.slice(0, mid).join('') + CUT).length <= max) low = mid;
      else high = mid - 1;
    }
    return make(chars.slice(0, low).join('') + CUT);
  }

  var enc = encodeURIComponent;

  /** The three ways to send it: a GitHub issue, Gmail, and the person's own mail app. */
  function links(input) {
    var repo = issuesRepo(input.repo);
    var subject = input.subject;
    return {
      github: fit(
        function (body) {
          return 'https://github.com/' + repo + '/issues/new?title=' + enc(subject) + '&body=' + enc(body);
        },
        input.body,
        LIMITS.github,
      ),
      gmail: fit(
        function (body) {
          return (
            'https://mail.google.com/mail/?view=cm&fs=1&to=' + enc(EMAIL) + '&su=' + enc(subject) + '&body=' + enc(body)
          );
        },
        input.body,
        LIMITS.gmail,
      ),
      // RFC 6068: a mailto body's line breaks are CRLF.
      mailto: fit(
        function (body) {
          return 'mailto:' + EMAIL + '?subject=' + enc(subject) + '&body=' + enc(body.replace(/\r?\n/g, '\r\n'));
        },
        input.body,
        LIMITS.mailto,
      ),
    };
  }

  return {
    EMAIL: EMAIL,
    DEFAULT_REPO: DEFAULT_REPO,
    LIMITS: LIMITS,
    CUT: CUT,
    issuesRepo: issuesRepo,
    scrub: scrub,
    reportId: reportId,
    compose: compose,
    links: links,
  };
});
