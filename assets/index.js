/* Home page: list every lesson, newest first. */
(function () {
  'use strict';
  var el = NZ.el;
  var list = document.getElementById('lesson-list');

  // Countdown to departure (12 Feb 2027).
  (function () {
    var box = document.getElementById('countdown');
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var days = Math.round((new Date(2027, 1, 12) - today) / 86400000);
    if (days > 0) {
      box.textContent = '✈️ 距離出發去基督城還有 ' + days + ' 天 · ' + days + ' days to Christchurch';
      box.hidden = false;
    }
  })();

  function progressBadge(date) {
    var p = NZ.loadProgress(date);
    var n = Object.keys(p.news).length + Object.keys(p.ex).length;
    if (!n) return el('span', { class: 'badge', text: '未開始 · New' });
    return el('span', { class: 'badge badge-progress', text: '已作答 ' + n + ' 題 · ' + n + ' answered' });
  }

  NZ.fetchJSON('data/index.json').then(function (lessons) {
    NZ.syncAll(lessons);
    lessons.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    list.textContent = '';
    if (!lessons.length) {
      list.appendChild(el('li', { class: 'loading', text: '還沒有課程 · No lessons yet.' }));
      return;
    }
    lessons.forEach(function (l, i) {
      var d = NZ.formatDate(l.date);
      list.appendChild(el('li', null, [
        el('a', { class: 'lesson-card' + (i === 0 ? ' is-latest' : ''), href: 'lesson.html?date=' + encodeURIComponent(l.date) }, [
          el('div', { class: 'lesson-meta' }, [
            el('span', { class: 'lesson-no', text: '第 ' + l.lesson + ' 堂 · Lesson ' + l.lesson }),
            el('span', { class: 'lesson-date', text: d.zh + ' ' + d.en })
          ]),
          el('h3', { class: 'lesson-title', text: l.title_zh }),
          el('p', { class: 'lesson-title-en', text: l.title_en }),
          el('div', { class: 'lesson-foot' }, [
            progressBadge(l.date),
            i === 0 ? el('span', { class: 'badge badge-new', text: '最新 · Latest' }) : null,
            el('span', { class: 'arrow', 'aria-hidden': 'true', text: '→' })
          ])
        ])
      ]));
    });
  }).catch(function (err) {
    list.textContent = '';
    list.appendChild(el('li', { class: 'error', text: '讀取課程清單失敗 · Could not load lessons: ' + err.message }));
  });
})();
