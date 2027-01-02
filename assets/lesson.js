/* Lesson page: lesson.html?date=YYYY-MM-DD */
(function () {
  'use strict';
  var el = NZ.el;
  var main = document.getElementById('lesson-main');
  var date = new URLSearchParams(location.search).get('date');
  var progress;

  function showError(msg) {
    main.textContent = '';
    main.appendChild(el('div', { class: 'error-box' }, [
      el('p', { text: msg }),
      el('p', null, el('a', { href: './', text: '← 回到所有課程 Back to all lessons' }))
    ]));
    document.getElementById('lesson-title').textContent = '找不到課程 · Not found';
  }

  /* ---------- Text-to-speech (helps with pronunciation) ---------- */
  var canSpeak = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  var voice = null;
  function pickVoice() {
    var voices = speechSynthesis.getVoices();
    var prefs = ['en-NZ', 'en-AU', 'en-GB', 'en-US', 'en'];
    for (var i = 0; i < prefs.length && !voice; i++) {
      for (var j = 0; j < voices.length; j++) {
        if (voices[j].lang.replace('_', '-').indexOf(prefs[i]) === 0) { voice = voices[j]; break; }
      }
    }
  }
  if (canSpeak) {
    pickVoice();
    speechSynthesis.addEventListener && speechSynthesis.addEventListener('voiceschanged', pickVoice);
  }
  function speakBtn(text, label) {
    if (!canSpeak) return null;
    return el('button', {
      type: 'button', class: 'speak', 'aria-label': '朗讀 Listen: ' + (label || text), title: '朗讀 Listen',
      onclick: function () {
        speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(text);
        u.lang = voice ? voice.lang : 'en-NZ';
        if (voice) u.voice = voice;
        u.rate = 0.9;
        speechSynthesis.speak(u);
      }
    }, '🔊');
  }

  /* ---------- Section wrapper ---------- */
  function section(id, num, zh, en, intro, children) {
    return el('section', { id: id, class: 'lesson-section' }, [
      el('h2', { class: 'section-title' }, [
        el('span', { class: 'section-num', text: num }),
        el('span', null, [zh, el('span', { class: 'en', text: en })])
      ]),
      intro ? el('p', { class: 'section-intro', text: intro }) : null
    ].concat(children));
  }

  /* ---------- Quiz (used by news questions and fill-in-the-blank) ---------- */
  // kind: 'news' | 'ex'
  function renderQuiz(items, kind) {
    var wrap = el('div', { class: 'quiz' });
    var listEl = el('ol', { class: 'q-list' });
    var scoreBox = el('div', { class: 'score-box', 'aria-live': 'polite' });
    var cards = [];

    function answers() { return progress[kind]; }

    function buildCard(item, i) {
      var li = el('li', { class: 'q-card', id: kind + '-q' + (i + 1) });
      var picked = answers()[i];
      var answered = picked != null;
      var correct = answered && picked === item.answer;
      if (answered) li.classList.add(correct ? 'is-right' : 'is-wrong');

      // Question header
      var head;
      if (kind === 'news') {
        head = el('div', { class: 'q-head' }, [
          el('span', { class: 'q-num', text: 'Q' + (i + 1) }),
          el('div', null, [
            el('p', { class: 'q-en', text: item.q_en }),
            el('p', { class: 'q-zh', text: item.q_zh })
          ])
        ]);
      } else {
        var parts = String(item.sentence).split('___');
        var sentence = el('p', { class: 'q-sentence' });
        parts.forEach(function (part, k) {
          sentence.appendChild(document.createTextNode(part));
          if (k < parts.length - 1) {
            sentence.appendChild(el('span', {
              class: 'blank' + (answered ? (correct ? ' filled right' : ' filled wrong') : ''),
              text: answered ? picked : '      '
            }));
          }
        });
        head = el('div', { class: 'q-head' }, [
          el('span', { class: 'q-num', text: (i + 1) + '' }),
          el('div', null, [
            el('p', { class: 'q-tag', text: item.scenario_zh + ' · ' + item.scenario_en }),
            sentence
          ])
        ]);
      }

      // Options (stable shuffled order so the answer position isn't guessable)
      var opts = NZ.seededShuffle(item.options, date + ':' + kind + ':' + i);
      var optWrap = el('div', { class: 'options options-' + opts.length, role: 'group', 'aria-label': '選項 Options' });
      opts.forEach(function (opt, k) {
        var cls = 'opt';
        if (answered) {
          if (opt === item.answer) cls += ' right';
          else if (opt === picked) cls += ' wrong';
          else cls += ' dim';
        }
        optWrap.appendChild(el('button', {
          type: 'button', class: cls, disabled: answered,
          'aria-pressed': answered && opt === picked ? 'true' : 'false',
          onclick: function () { choose(i, opt); }
        }, [
          el('span', { class: 'opt-key', text: String.fromCharCode(65 + k) }),
          el('span', { class: 'opt-text', text: opt })
        ]));
      });

      li.appendChild(head);
      li.appendChild(optWrap);

      if (answered) {
        li.appendChild(el('div', { class: 'feedback ' + (correct ? 'right' : 'wrong') }, [
          el('p', { class: 'verdict', text: correct ? '✓ 答對了！Correct!' : '✗ 再想想 · Not quite' }),
          correct ? null : el('p', { class: 'correct-ans' }, ['正確答案 Answer：', el('b', { text: item.answer })]),
          item.explanation_zh ? el('p', { class: 'explain', text: item.explanation_zh }) : null
        ]));
      }
      return li;
    }

    function choose(i, opt) {
      if (answers()[i] != null) return;
      answers()[i] = opt;
      NZ.saveProgress(date, progress);
      var fresh = buildCard(items[i], i);
      listEl.replaceChild(fresh, cards[i]);
      cards[i] = fresh;
      renderScore();
      var fb = fresh.querySelector('.feedback');
      if (fb && fb.getBoundingClientRect().bottom > window.innerHeight) {
        fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }

    function rerenderAll() {
      listEl.textContent = '';
      cards = items.map(function (item, i) {
        var c = buildCard(item, i);
        listEl.appendChild(c);
        return c;
      });
      renderScore();
    }

    function wrongIndexes() {
      var a = answers();
      return items.reduce(function (acc, item, i) {
        if (a[i] != null && a[i] !== item.answer) acc.push(i);
        return acc;
      }, []);
    }

    function renderScore() {
      var a = answers();
      var total = items.length;
      var done = 0, right = 0;
      items.forEach(function (item, i) {
        if (a[i] != null) { done++; if (a[i] === item.answer) right++; }
      });
      scoreBox.textContent = '';
      scoreBox.className = 'score-box' + (done === total ? ' complete' : '');

      if (done < total) {
        scoreBox.appendChild(el('p', { class: 'score-progress', text: '已作答 ' + done + ' / ' + total + ' · Answered' }));
        scoreBox.appendChild(el('div', { class: 'bar' }, el('span', { style: 'width:' + (done / total * 100) + '%' })));
        if (done > 0) {
          scoreBox.appendChild(el('p', { class: 'score-sub', text: '目前答對 ' + right + ' 題 · ' + right + ' correct so far' }));
        }
        return;
      }

      var pct = right / total;
      var msg = pct === 1 ? '全對！太厲害了 🎉 Perfect!'
        : pct >= 0.8 ? '很棒！Great job! 👏'
        : pct >= 0.6 ? '不錯，再看一下錯的題目 · Good effort!'
        : '沒關係，重做錯題再試一次 · Have another go!';
      scoreBox.appendChild(el('p', { class: 'score-label', text: '得分 Score' }));
      scoreBox.appendChild(el('p', { class: 'score-big' }, [String(right), el('small', { text: ' / ' + total })]));
      scoreBox.appendChild(el('p', { class: 'score-msg', text: msg }));

      var wrong = wrongIndexes();
      var btns = el('div', { class: 'score-actions' });
      if (wrong.length) {
        btns.appendChild(el('button', {
          type: 'button', class: 'btn btn-primary',
          onclick: function () {
            wrong.forEach(function (i) { delete answers()[i]; });
            NZ.saveProgress(date, progress);
            rerenderAll();
            var first = document.getElementById(kind + '-q' + (wrong[0] + 1));
            if (first) first.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, '重做錯題 Retry wrong (' + wrong.length + ')'));
      }
      btns.appendChild(el('button', {
        type: 'button', class: 'btn btn-ghost',
        onclick: function () {
          if (!confirm('確定要清除這區的作答，全部重做嗎？\nClear all answers in this part?')) return;
          progress[kind] = {};
          NZ.saveProgress(date, progress);
          rerenderAll();
          listEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, '全部重做 Start over'));
      scoreBox.appendChild(btns);
    }

    wrap.appendChild(listEl);
    wrap.appendChild(scoreBox);
    rerenderAll();
    return wrap;
  }

  /* ---------- ① News ---------- */
  function youtubeId(url) {
    var m = String(url).match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
    return m ? m[1] : null;
  }

  function renderNews(news) {
    var media = null;
    var vid = news.type === 'video' ? youtubeId(news.url) : null;
    if (vid) {
      media = el('div', { class: 'video' }, el('iframe', {
        src: 'https://www.youtube-nocookie.com/embed/' + vid + '?rel=0',
        title: news.title,
        loading: 'lazy',
        allow: 'accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share',
        allowfullscreen: true,
        referrerpolicy: 'strict-origin-when-cross-origin'
      }));
    }
    var pub = news.published ? NZ.formatDate(news.published) : null;

    return section('news', '1', (news.source || 'RNZ') + ' 新聞', 'News',
      vid ? '先看影片，再讀中文摘要，然後回答 5 題。' : '先讀原文，再看中文摘要，然後回答 5 題。', [
      el('article', { class: 'card news-card' }, [
        el('p', { class: 'news-meta' }, [
          el('span', { class: 'chip', text: (news.source || 'RNZ') + ' · ' + (news.type === 'video' ? '影片 Video' : '文章 Article') }),
          pub ? el('span', { text: pub.en }) : null
        ]),
        el('h3', { class: 'news-title', text: news.title }),
        media,
        el('a', {
          class: 'btn btn-primary btn-block', href: news.url, target: '_blank', rel: 'noopener noreferrer'
        }, vid ? '在 YouTube 開啟 Open on YouTube ↗' : '閱讀原文 Read on RNZ ↗'),
        el('div', { class: 'summary' }, [
          el('p', { class: 'summary-label', text: '中文摘要 Summary' }),
          el('p', { text: news.summary_zh })
        ])
      ]),
      el('h3', { class: 'sub-title' }, ['閱讀測驗', el('span', { class: 'en', text: 'Comprehension' })]),
      renderQuiz(news.questions || [], 'news')
    ]);
  }

  /* ---------- ② Scenarios ---------- */
  // Optional box where Fish writes what she would say (saved + sent to the teacher).
  function writeBox(i) {
    var status = el('span', { class: 'write-status', 'aria-live': 'polite' });
    var ta = el('textarea', {
      class: 'write-input', rows: '4', maxlength: '4000',
      placeholder: 'I\'d say… (用英文寫，寫幾句就好)',
      'aria-label': '寫下你會怎麼說 Write what you would say',
      oninput: function () {
        var v = ta.value;
        if (v.trim()) progress.sc[i] = v; else delete progress.sc[i];
        NZ.saveProgress(date, progress, { delay: 2500 });
        status.textContent = '已儲存 ✓ Saved';
      }
    });
    ta.value = progress.sc[i] || '';
    return el('div', { class: 'write' }, [
      el('label', { class: 'write-label' }, ['✍️ 寫下你會怎麼說（選填）', el('span', { class: 'hint', text: ' Write what you\'d say — optional' })]),
      ta,
      status
    ]);
  }

  function renderScenarios(scenarios) {
    var cards = scenarios.map(function (s, i) {
      return el('article', { class: 'card scenario-card' }, [
        el('p', { class: 'scenario-no', text: 'Scenario ' + (i + 1) }),
        el('h3', { class: 'scenario-title' }, [s.title_zh, el('span', { class: 'en', text: s.title_en })]),
        el('dl', { class: 'scenario-dl' }, [
          el('dt', { text: '📍 情境 Situation' }), el('dd', { text: s.setting_zh }),
          el('dt', { text: '🎯 目標 Goal' }), el('dd', { text: s.goal_zh })
        ]),
        el('div', { class: 'think' }, [
          el('p', { class: 'think-label', text: '🤔 先想一想 Think about it' }),
          el('ul', null, (s.think_about || []).map(function (t) { return el('li', { text: t }); }))
        ]),
        writeBox(i),
        el('details', { class: 'phrases' }, [
          el('summary', null, ['💬 參考說法 Useful phrases', el('span', { class: 'hint', text: '想好了再點開 · Tap to reveal' })]),
          el('ul', null, (s.useful_phrases || []).map(function (p) {
            return el('li', null, [el('span', { text: p }), speakBtn(p)]);
          }))
        ])
      ]);
    });
    return section('scenarios', '2', '情境預想', 'Scenarios',
      '想像自己就在那個場景：你會怎麼說？可以用英文寫在框框裡（選填），寫好再點開參考說法比一比。上課時老師會隨機挑一個情境問你。',
      cards);
  }

  /* ---------- ③ Vocab + fill-in-the-blank ---------- */
  function highlight(sentence, word) {
    var p = el('p', { class: 'vocab-example' });
    var lower = String(sentence).toLowerCase();
    var idx = lower.indexOf(String(word).toLowerCase());
    if (idx < 0) { p.textContent = sentence; return p; }
    p.appendChild(document.createTextNode(sentence.slice(0, idx)));
    p.appendChild(el('mark', { text: sentence.slice(idx, idx + word.length) }));
    p.appendChild(document.createTextNode(sentence.slice(idx + word.length)));
    return p;
  }

  function renderVocab(vocab, exercises) {
    var list = el('ol', { class: 'vocab-list' }, vocab.map(function (v) {
      return el('li', { class: 'vocab-item' }, [
        el('div', { class: 'vocab-head' }, [
          el('span', { class: 'vocab-word', text: v.word }),
          speakBtn(v.word),
          el('span', { class: 'vocab-zh', text: v.zh })
        ]),
        el('p', { class: 'vocab-def', text: v.definition_en }),
        v.zh_note ? el('p', { class: 'vocab-note', text: v.zh_note }) : null,
        v.example ? el('div', { class: 'vocab-ex-row' }, [highlight(v.example, v.word), speakBtn(v.example)]) : null
      ]);
    }));

    return section('vocab', '3', '單字＋填空', 'Vocab & Practice',
      '先把單字表看一遍（可以點 🔊 聽發音），再做下面的情境填空。', [
      el('h3', { class: 'sub-title' }, ['單字表', el('span', { class: 'en', text: 'Word list (' + vocab.length + ')' })]),
      list,
      el('h3', { class: 'sub-title', id: 'practice' }, ['情境填空', el('span', { class: 'en', text: 'Fill in the blank (' + exercises.length + ')' })]),
      el('p', { class: 'section-intro', text: '選出最適合填入 ___ 的字。' }),
      renderQuiz(exercises, 'ex')
    ]);
  }

  /* ---------- Sticky nav highlight ---------- */
  function setupNav() {
    var nav = document.getElementById('section-nav');
    nav.hidden = false;
    var links = [].slice.call(nav.querySelectorAll('a'));
    if (!('IntersectionObserver' in window)) return;
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) { a.classList.toggle('active', a.dataset.target === e.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    ['news', 'scenarios', 'vocab'].forEach(function (id) {
      var s = document.getElementById(id);
      if (s) obs.observe(s);
    });
  }

  /* ---------- Load ---------- */
  var lessonIndex = [];
  NZ.fetchJSON('data/index.json').then(function (index) {
    lessonIndex = index.slice();
    if (!date) {
      // No date given: open the newest lesson.
      index.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
      if (!index.length) throw new Error('index.json 是空的');
      date = index[0].date;
      history.replaceState(null, '', 'lesson.html?date=' + date);
    }
    var entry = index.filter(function (l) { return l.date === date; })[0];
    if (!entry) throw new Error('找不到 ' + date + ' 的課程 · No lesson for ' + date);
    return NZ.fetchJSON('data/' + entry.file);
  }).then(function (lesson) {
    progress = NZ.loadProgress(date);
    NZ.setGrader(date, NZ.graderFor(lesson));
    NZ.syncAll(lessonIndex);
    var d = NZ.formatDate(lesson.date);
    document.title = '第 ' + lesson.lesson + ' 堂 ' + lesson.title_zh + ' — Fish 紐西蘭生活英語';
    document.getElementById('lesson-meta').textContent =
      '第 ' + lesson.lesson + ' 堂 · Lesson ' + lesson.lesson + ' · ' + d.zh + ' ' + d.en;
    var h1 = document.getElementById('lesson-title');
    h1.textContent = lesson.title_zh;
    h1.appendChild(el('span', { class: 'en', text: lesson.title_en }));

    main.textContent = '';
    if (lesson.news) main.appendChild(renderNews(lesson.news));
    main.appendChild(renderScenarios(lesson.scenarios || []));
    main.appendChild(renderVocab(lesson.vocab || [], lesson.exercises || []));
    setupNav();

    if (location.hash) {
      var target = document.getElementById(location.hash.slice(1));
      if (target) target.scrollIntoView();
    }
  }).catch(function (err) {
    showError('讀取課程失敗 · Could not load this lesson. ' + err.message);
  });
})();
