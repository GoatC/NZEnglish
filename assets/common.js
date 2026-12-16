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
      return { news: p.news || {}, ex: p.ex || {} };
    } catch (e) {
      return { news: {}, ex: {} };
    }
  }

  function saveProgress(date, p) {
    try { localStorage.setItem(storeKey(date), JSON.stringify(p)); } catch (e) { /* private mode */ }
  }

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
    seededShuffle: seededShuffle,
    formatDate: formatDate
  };
})();
