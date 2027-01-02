/* Shared helpers for index.html and lesson.html */
(function () {
  'use strict';

  // Build a DOM element. Text is always set with textContent (no HTML injection).
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v == null || v === false) return;
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = v;
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), v);
        else node.setAttribute(k, v === true ? '' : v);
      });
    }
    [].concat(children || []).forEach(function (c) {
      if (c == null || c === false) return;
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return node;
  }

  function fetchJSON(path) {
    return fetch(path, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error(path + ' (' + r.status + ')');
      return r.json();
    });
  }

  // Progress saved per lesson date: { news: {i: option}, ex: {i: option} }
  function storeKey(date) { return 'nzenglish:' + date; }

  function loadProgress(date) {
    try {
      var p = JSON.parse(localStorage.getItem(storeKey(date)) || '{}');
      return { news: p.news || {}, ex: p.ex || {}, sc: p.sc || {} };
    } catch (e) {
      return { news: {}, ex: {}, sc: {} };
    }
  }

  function saveProgress(date, p, opts) {
    try { localStorage.setItem(storeKey(date), JSON.stringify(p)); } catch (e) { /* private mode */ }
    scheduleSync(date, opts && opts.delay != null ? opts.delay : 800);
  }

  /* ---------- Send answers to the teacher (Supabase, insert-only) ----------
     The browser can only INSERT rows; it can't read anything back.
     Each change (answer / clear) becomes one row. A per-lesson "synced"
     snapshot in localStorage remembers what was already sent, so answers
     made offline (or before this feature existed) are sent later. */
  var SB_URL = 'https://gtofgwfiiryfyhhjrpnk.supabase.co/rest/v1/attempts';
  var SB_KEY = 'sb_publishable_avnXTm3QhbLTy02z7qV3tg_n6G_MsDf';
  var SECTION = { news: 'news', ex: 'ex', sc: 'scenario' };
  var graders = {};   // date -> function(kind, index, answer) -> true/false/null
  var timers = {};
  var chains = {};

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }

  // Teacher's own device: open any page once with ?teacher=1 so your test
  // answers are not sent (?teacher=0 turns sending back on).
  (function () {
    var t = new URLSearchParams(location.search).get('teacher');
    if (t === '1') lsSet('nzenglish:teacher', '1');
    if (t === '0') lsSet('nzenglish:teacher', '0');
  })();
  function isTeacher() { return lsGet('nzenglish:teacher') === '1'; }

  function deviceId() {
    var id = lsGet('nzenglish:device');
    if (!id) {
      id = 'd-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
      lsSet('nzenglish:device', id);
    }
    return id;
  }

  function flatten(p) {
    var out = {};
    Object.keys(SECTION).forEach(function (kind) {
      var part = p[kind] || {};
      Object.keys(part).forEach(function (i) {
        var v = part[i];
        if (v == null || v === '') return;
        out[kind + ':' + i] = String(v);
      });
    });
    return out;
  }

  function loadSynced(date) {
    try { return JSON.parse(lsGet('nzenglish:synced:' + date) || '{}'); } catch (e) { return {}; }
  }

  function setGrader(date, fn) { graders[date] = fn; }

  function scheduleSync(date, delay) {
    clearTimeout(timers[date]);
    timers[date] = setTimeout(function () { syncDate(date); }, delay || 0);
  }

  function syncDate(date, keepalive) {
    clearTimeout(timers[date]);
    var run = function () {
      if (isTeacher()) return;
      var cur = flatten(loadProgress(date));
      var prev = loadSynced(date);
      var rows = [];
      var now = new Date().toISOString();
      var grade = graders[date];
      function row(key, action, answer) {
        var k = key.split(':');
        var r = {
          device_id: deviceId(), lesson_date: date, section: SECTION[k[0]], q_index: Number(k[1]),
          action: action, answer: answer, client_ts: now, is_correct: null
        };
        if (action === 'answer' && k[0] !== 'sc' && grade) {
          var g = grade(k[0], Number(k[1]), answer);
          r.is_correct = g == null ? null : !!g;
        }
        return r;
      }
      Object.keys(cur).forEach(function (key) {
        if (cur[key] !== prev[key]) rows.push(row(key, 'answer', cur[key].slice(0, 4000)));
      });
      Object.keys(prev).forEach(function (key) {
        if (!(key in cur)) rows.push(row(key, 'clear', null));
      });
      if (!rows.length) return;
      return fetch(SB_URL, {
        method: 'POST',
        keepalive: !!keepalive,
        headers: { 'apikey': SB_KEY, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
        body: JSON.stringify(rows)
      }).then(function (r) {
        if (r.ok) lsSet('nzenglish:synced:' + date, JSON.stringify(cur));
      });
    };
    chains[date] = (chains[date] || Promise.resolve()).then(run).catch(function () { /* offline: retried later */ });
    return chains[date];
  }

  // Send anything not yet sent, for every lesson stored on this device.
  function syncAll(index) {
    if (isTeacher()) return;
    var dates = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var m = /^nzenglish:(\d{4}-\d{2}-\d{2})$/.exec(localStorage.key(i));
        if (m) dates.push(m[1]);
      }
    } catch (e) { return; }
    dates.forEach(function (d) {
      var entry = (index || []).filter(function (l) { return l.date === d; })[0];
      var ready = graders[d] || !entry ? Promise.resolve() :
        fetchJSON('data/' + entry.file).then(function (lesson) { setGrader(d, graderFor(lesson)); }, function () {});
      ready.then(function () { syncDate(d); });
    });
  }

  function graderFor(lesson) {
    return function (kind, i, answer) {
      var list = kind === 'news' ? (lesson.news && lesson.news.questions) : lesson.exercises;
      var item = list && list[i];
      return item ? answer === item.answer : null;
    };
  }

  // Flush pending changes when the page is hidden or closed.
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'hidden') return;
    Object.keys(timers).forEach(function (d) { syncDate(d, true); });
  });

  // Deterministic shuffle so option order is stable across reloads.
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function seededShuffle(arr, seedStr) {
    var a = arr.slice();
    var s = hash(seedStr) || 1;
    function rand() {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    }
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  var WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function parseDate(iso) {
    var p = String(iso).split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  }

  function formatDate(iso) {
    var d = parseDate(iso);
    if (isNaN(d)) return { zh: iso, en: '' };
    return {
      zh: (d.getMonth() + 1) + '/' + d.getDate() + '（' + WEEKDAYS[d.getDay()] + '）',
      en: d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear()
    };
  }

  window.NZ = {
    el: el,
    fetchJSON: fetchJSON,
    loadProgress: loadProgress,
    saveProgress: saveProgress,
    setGrader: setGrader,
    graderFor: graderFor,
    syncDate: syncDate,
    syncAll: syncAll,
    isTeacher: isTeacher,
    seededShuffle: seededShuffle,
    formatDate: formatDate
  };
})();
