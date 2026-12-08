/* باسل وذ أس — مكتبة الأساليب: العرض والتوجيه */
(function () {
  'use strict';
  var Q = window.IQAA;
  var D = window.IQL_DATA;
  if (!Q || !D) return;

  var S = Q.state;
  ['capture', 'goals'].forEach(function (k) { if (!Array.isArray(S[k])) S[k] = []; });
  if (!S.view) S.view = 'day';
  Q.save();

  var CATS = { plan: T('للتخطيط','Planning'), focus: T('للتركيز والشغل','Focus and work'), track: T('للعادات والمتابعة','Habits and tracking'), life: T('لحياة منطقية: نوم وطاقة وهدوء','A sane life: sleep, energy and calm') };

  function tabsBar() {
    var v = S.view;
    return '<div class="tabs">' +
      '<button type="button" class="tab' + (v === 'day' ? ' is-on' : '') + T('" data-lact="tab" data-v="day"><span data-bi="day"></span>اليوم</button>','" data-lact="tab" data-v="day"><span data-bi="day"></span>Today</button>') +
      '<button type="button" class="tab' + (v !== 'day' ? ' is-on' : '') + T('" data-lact="tab" data-v="library"><span data-bi="lib"></span>المكتبة</button>','" data-lact="tab" data-v="library"><span data-bi="lib"></span>Library</button>') +
      '</div>';
  }

  function head(title, sub, backTo) {
    return '<div class="top"><div><div class="brand" style="font-size:22px">' + title + '</div>' +
      (sub ? '<div class="brand-sub">' + sub + '</div>' : '') + '</div>' +
      '<button class="icon-btn" type="button" data-lact="tab" data-v="' + (backTo || 'library') + T('" aria-label="رجوع">→</button>','" aria-label="Back">←</button>') + I18N.toggleBtn() + '</div>';
  }

  /* ---------- المكتبة ---------- */
  function libraryView() {
    var h = T('<div class="top"><div><div class="brand">المكتبة</div>','<div class="top"><div><div class="brand">Library</div>') +
      T('<div class="brand-sub">كل أسلوب إنتاجية معروف، شغّال جوه يومك مش مجرد كلام</div></div>','<div class="brand-sub">Every known productivity technique, working inside your day, not just talk</div></div>') +
      T('<button class="icon-btn" type="button" data-act="help">؟</button>','<button class="icon-btn" type="button" data-act="help">?</button>') + I18N.toggleBtn() + '</div>';
    Object.keys(CATS).forEach(function (c) {
      h += '<div class="section-title"><h2>' + CATS[c] + '</h2></div><div class="lib-grid">';
      D.TECH.filter(function (t) { return t.cat === c; }).forEach(function (t) {
        h += '<button type="button" class="lib-card" data-lact="lib" data-id="' + t.id + '">' +
          '<span class="lib-ic" data-bi="t-' + t.id + '"></span>' +
          '<span class="lib-name">' + t.name + '</span>' +
          '<span class="lib-line">' + t.line + '</span></button>';
      });
      h += '</div>';
    });
    return h;
  }

  function evBadge(t) {
    var e = D.EV[t.ev];
    return '<div class="ev ' + e.c + '">' + e.t + '</div>' +
      '<div class="ev-note">' + t.evNote + '</div>';
  }

  function liveExtra(t) {
    // أرقام حية لبعض الأساليب
    if (t.id === 'r135') {
      var c = { heavy: 0, mid: 0, light: 0 };
      S.tasks.forEach(function (x) { if (x.status !== 'deferred') c[x.weight]++; });
      return T('<div class="live-box"><b>توزيع يومك دلوقتي:</b> ','<div class="live-box"><b>Your day right now:</b> ') + Q.ar(c.heavy) + T(' تقيلة · ',' heavy · ') + Q.ar(c.mid) + T(' متوسطة · ',' medium · ') + Q.ar(c.light) + T(' خفيفة',' light') +
        T('<br>المثالي: ١ تقيلة، ٣ متوسطة، ٥ خفيفة.','<br>Ideal: 1 heavy, 3 medium, 5 light.') +
        (c.heavy > 1 ? T('<br>⚠️ عندك أكتر من مهمة تقيلة. فكّر تأجل واحدة.','<br>⚠️ You have more than one heavy task. Consider postponing one.') : '') + '</div>';
    }
    if (t.id === 'audit') {
      var p = Q.planDay(S);
      var done = S.tasks.filter(function (x) { return x.status === 'done'; });
      var doneMin = done.reduce(function (s2, x) { return s2 + x.mins; }, 0);
      var planned = S.tasks.filter(function (x) { return x.status === 'planned'; });
      var plannedMin = planned.reduce(function (s2, x) { return s2 + x.mins; }, 0);
      return T('<div class="live-box"><b>تدقيق النهاردة:</b><br>','<div class="live-box"><b>Today\'s audit:</b><br>') +
        T('خلصت: ','Done: ') + Q.pl(done.length, 'مهمة واحدة', 'مهمتين', 'مهام', 'task', 'tasks') + ' (' + Q.dur(doneMin) + ')<br>' +
        T('فاضل مخطط: ','Still planned: ') + Q.pl(planned.length, 'مهمة واحدة', 'مهمتين', 'مهام', 'task', 'tasks') + ' (' + Q.dur(plannedMin) + ')<br>' +
        T('طاقة مستهلكة: ','Energy spent: ') + Q.ar(p.spent) + T(' من ',' of ') + Q.ar(p.budget) + T(' وحدة</div>',' units</div>');
    }
    return '';
  }

  function libDetail(id) {
    var t = D.TECH.filter(function (x) { return x.id === id; })[0];
    if (!t) return '';
    var h = '<div class="grip"></div>' +
      '<div class="sheet-head"><span class="lib-ic sheet-ic" data-bi="t-' + t.id + '"></span><h3>' + t.name + '</h3></div>' +
      '<p class="sub">' + t.why + '</p>' +
      evBadge(t) +
      T('<div class="how-title">إزاي تطبقها</div>','<div class="how-title">How to apply it</div>') +
      t.how.map(function (s, i) {
        return '<div class="rule"><div class="rule-n">' + Q.ar(i + 1) + '</div><div class="rule-t">' + s + '</div></div>';
      }).join('') +
      liveExtra(t);
    if (t.act[0] === 'timer') {
      h += '<button class="cta" type="button" data-lact="timer" data-p="' + t.act[1] + '" data-t="' + t.id + '">' + t.act[2] + '</button>';
    } else if (t.act[0] === 'view') {
      h += '<button class="cta" type="button" data-lact="go" data-v="' + t.act[1] + '">' + t.act[2] + '</button>';
    } else if (t.act[0] === 'auto' && t.act[1] === 'frog') {
      h += '<button class="cta" type="button" data-lact="autofrog">' + t.act[2] + '</button>';
    } else if (t.act[0] === 'check') {
      h += '<div class="check-list">' +
        [T('هدف الجلسة محدد في جملة واحدة','The session goal is set in one sentence'), T('التحدي أعلى درجة من مستوى راحتك','The challenge is one notch above your comfort'), T('كل مصادر المقاطعة متقفلة','All sources of interruption are shut')].map(function (s, i) {
          return '<button type="button" class="check-row" data-lact="flowchk" data-i="' + i + '"><span class="box"></span>' + s + '</button>';
        }).join('') + '</div>' +
        T('<button class="cta" type="button" data-lact="timer" data-p="deep" data-t="flow">جاهز؟ ابدأ جلسة عميقة</button>','<button class="cta" type="button" data-lact="timer" data-p="deep" data-t="flow">Ready? Start a deep session</button>');
    } else if (t.act[0] === 'remind') {
      h += '<button class="cta" type="button" data-lact="remind" data-id="' + t.id + '">' + t.act[3] + '</button>';
    } else if (t.act[0] === 'audit' || t.act[0] === 'day') {
      h += '<button class="cta ghost" type="button" data-lact="go" data-v="day">' + (t.act[2] || t.act[1]) + '</button>';
    }
    return h;
  }

  /* ---------- مصفوفة أيزنهاور ---------- */
  function matrixView() {
    var qs = [
      { k: 'do', t: T('اعملها دلوقتي','Do now'), d: T('مهم وعاجل','Important and urgent'), f: function (x) { return x.important !== false && x.urgent; } },
      { k: 'plan', t: T('اتجدولت','Scheduled'), d: T('مهم مش عاجل','Important, not urgent'), f: function (x) { return x.important !== false && !x.urgent; } },
      { k: 'deleg', t: T('فوّضها أو قلّلها','Delegate or shrink'), d: T('عاجل مش مهم','Urgent, not important'), f: function (x) { return x.important === false && x.urgent; } },
      { k: 'drop', t: T('رشّحها للمسح','Nominated for deletion'), d: T('لا مهم ولا عاجل','Neither important nor urgent'), f: function (x) { return x.important === false && !x.urgent; } }
    ];
    var h = head(T('مصفوفة أيزنهاور','Eisenhower matrix'), T('دوس على مهمة تغيّر مكانها','Tap a task to move it'));
    h += '<div class="matrix">';
    qs.forEach(function (q) {
      var items = S.tasks.filter(function (x) { return x.status !== 'done' && q.f(x); });
      h += '<div class="mq mq-' + q.k + '"><div class="mq-t">' + q.t + '</div><div class="mq-d">' + q.d + ' · ' + Q.ar(items.length) + '</div>';
      if (!items.length) h += T('<div class="mq-empty">فاضي</div>','<div class="mq-empty">Empty</div>');
      items.forEach(function (x) {
        h += '<button type="button" class="mq-chip" data-act="task" data-id="' + x.id + '">' + (x.frog ? '🐸 ' : '') + Q.esc(x.title) + '</button>';
      });
      h += '</div>';
    });
    h += T('</div><div class="lib-note">افتح أي مهمة من هنا وغيّر «مهم/عاجل» وهي تتحرك لربعها. باسل وذ أس بيقدّم المهم العاجل في الخطة.</div>','</div><div class="lib-note">Open any task here and change "important/urgent" and it moves to its quadrant. Basel With Us puts the important and urgent first in the plan.</div>');
    return h;
  }

  /* ---------- كانبان ---------- */
  function kanbanView() {
    var cols = [
      { k: 'planned', t: T('لسه','To do') },
      { k: 'running', t: T('شغال','Doing') },
      { k: 'done', t: T('خلصت','Done') }
    ];
    var h = head(T('لوحة كانبان','Kanban board'), T('مهمة واحدة شغالة بس','Only one task doing'));
    h += '<div class="kanban">';
    cols.forEach(function (c) {
      var items = c.k === 'running'
        ? S.tasks.filter(function (x) { return S.running && x.id === S.running.id; })
        : S.tasks.filter(function (x) { return x.status === c.k; });
      h += '<div class="kcol"><div class="kcol-t">' + c.t + ' <span>' + Q.ar(items.length) + '</span></div>';
      if (!items.length) h += T('<div class="mq-empty">فاضي</div>','<div class="mq-empty">Empty</div>');
      items.forEach(function (x) {
        h += '<button type="button" class="kcard" data-act="task" data-id="' + x.id + '">' +
          '<span class="kcard-t">' + (x.frog ? '🐸 ' : (x.impact ? '★ ' : '')) + Q.esc(x.title) + '</span>' +
          '<span class="kcard-m">' + Q.WEIGHT[x.weight].label + ' · ' + Q.dur(x.mins) + '</span></button>';
      });
      h += '</div>';
    });
    h += '</div>';
    return h;
  }

  /* ---------- صندوق الالتقاط GTD ---------- */
  function captureView() {
    var h = head(T('صندوق الالتقاط','Capture inbox'), T('ارمي هنا أي حاجة شاغلة بالك، وعالجها بعدين','Drop anything on your mind here, and process it later'));
    h += T('<div class="cap-input"><input type="text" id="cap-text" placeholder="اكتبها بسرعة وارجع لشغلك..." autocomplete="off">','<div class="cap-input"><input type="text" id="cap-text" placeholder="Write it fast and get back to work..." autocomplete="off">') +
      '<button class="cap-add" type="button" data-lact="capadd">＋</button></div>';
    if (!S.capture.length) {
      h += T('<div class="empty" style="margin-top:14px">الصندوق فاضي. دماغك نضيفة.</div>','<div class="empty" style="margin-top:14px">The inbox is empty. Your head is clear.</div>');
    } else {
      h += '<div class="cap-list">';
      S.capture.slice().reverse().forEach(function (c) {
        h += '<div class="cap-item"><div class="cap-t">' + Q.esc(c.text) + '</div>' +
          '<div class="cap-btns">' +
          '<button class="d-btn" type="button" data-lact="capdo" data-id="' + c.id + T('">حوّلها مهمة</button>','">Make it a task</button>') +
          '<button class="cap-x" type="button" data-lact="capdel" data-id="' + c.id + T('" aria-label="امسح">✕</button>','" aria-label="Delete">✕</button>') +
          '</div></div>';
      });
      h += '</div>';
    }
    h += T('<div class="lib-note">قاعدة GTD: لو هتاخد أقل من دقيقتين، متضيفهاش — اعملها على طول.</div>','<div class="lib-note">GTD rule: if it takes less than two minutes, don\'t add it — do it right away.</div>');
    return h;
  }

  /* ---------- أهداف SMART ---------- */
  function goalsView() {
    var h = head(T('أهداف SMART','SMART goals'), T('هدف محدد تقدر تحاسب نفسك عليه','A specific goal you can hold yourself to'));
    h += '<div class="card" style="margin-top:14px">' +
      T('<div class="field"><div class="field-label">الهدف (محدد وقابل للقياس)</div><input type="text" id="g-title" placeholder="مثال: أخلص ٣ شابتر من الكتاب" autocomplete="off"></div>','<div class="field"><div class="field-label">The goal (specific and measurable)</div><input type="text" id="g-title" placeholder="e.g. finish 3 chapters of the book" autocomplete="off"></div>') +
      T('<div class="field"><div class="field-label">بوقت إمتى؟</div><input type="text" id="g-when" placeholder="مثال: قبل الجمعة" autocomplete="off"></div>','<div class="field"><div class="field-label">By when?</div><input type="text" id="g-when" placeholder="e.g. before Friday" autocomplete="off"></div>') +
      T('<button class="cta" type="button" data-lact="goaladd">ضيف الهدف</button></div>','<button class="cta" type="button" data-lact="goaladd">Add the goal</button></div>');
    if (S.goals.length) {
      h += T('<div class="section-title"><h2>أهدافك</h2></div>','<div class="section-title"><h2>Your goals</h2></div>');
      S.goals.slice().reverse().forEach(function (g) {
        h += '<div class="d-item"><div class="d-main"><div class="d-title">' + (g.done ? '✅ ' : '🎯 ') + Q.esc(g.title) + '</div>' +
          '<div class="d-meta">' + Q.esc(g.when) + '</div></div>' +
          (g.done
            ? '<button class="cap-x" type="button" data-lact="goaldel" data-id="' + g.id + '">✕</button>'
            : '<button class="d-btn" type="button" data-lact="goaldone" data-id="' + g.id + T('">اتحقق</button>','">Achieved</button>')) +
          '</div>';
      });
    }
    return h;
  }

  /* ---------- التوجيه ---------- */
  function route() {
    var v = S.view;
    var body;
    if (v === 'library') body = libraryView();
    else if (v === 'matrix') body = matrixView();
    else if (v === 'kanban') body = kanbanView();
    else if (v === 'capture') body = captureView();
    else if (v === 'goals') body = goalsView();
    else if (window.IQT && window.IQT.views[v]) body = window.IQT.views[v]();
    else body = Q.dayView();
    return body;
  }
  window.IQAA_VIEW = route;

  function go(v) {
    S.view = v;
    Q.save();
    Q.render();
    window.scrollTo(0, 0);
  }

  /* ---------- الأحداث ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-lact]');
    if (!el) return;
    var a = el.getAttribute('data-lact');
    var id = el.getAttribute('data-id');

    if (a === 'tab') { go(el.getAttribute('data-v') || 'day'); }
    else if (a === 'go') { Q.closeSheet(); go(el.getAttribute('data-v') || 'day'); }
    else if (a === 'lib') { Q.openSheet(libDetail(id)); }
    else if (a === 'timer') {
      Q.closeSheet();
      if (window.IQT) { go('timer'); window.IQT.startPreset(el.getAttribute('data-p'), null, '', el.getAttribute('data-t') || ''); }
    }
    else if (a === 'flowchk') { el.classList.toggle('is-done'); }
    else if (a === 'autofrog') {
      var cand = S.tasks.filter(function (x) { return x.status === 'planned'; }).sort(function (x, y) {
        return ({ heavy: 0, mid: 1, light: 2 })[x.weight] - ({ heavy: 0, mid: 1, light: 2 })[y.weight];
      })[0];
      if (!cand) { Q.toast(T('مفيش مهام مخططة النهاردة','No tasks planned today')); return; }
      S.tasks.forEach(function (x) { x.frog = false; });
      cand.frog = true;
      Q.save(); Q.closeSheet(); go('day');
      Q.toast('🐸 ' + cand.title + T(' — ابدأ بيها أول حاجة',' — start with it first thing'));
    }
    else if (a === 'capadd') {
      var inp = document.getElementById('cap-text');
      var txt = (inp.value || '').trim();
      if (!txt) { inp.focus(); return; }
      S.capture.push({ id: Q.uid(), text: txt, at: Date.now() });
      Q.save(); Q.render();
      setTimeout(function () { var i2 = document.getElementById('cap-text'); if (i2) i2.focus(); }, 50);
    }
    else if (a === 'capdel') {
      S.capture = S.capture.filter(function (c) { return c.id !== id; });
      Q.save(); Q.render();
    }
    else if (a === 'capdo') {
      var c = S.capture.filter(function (x) { return x.id === id; })[0];
      if (!c) return;
      S.capture = S.capture.filter(function (x) { return x.id !== id; });
      Q.save();
      Q.openSheet(Q.addSheet());
      Q.bindSheet();
      var ti = Q.sheetCard.querySelector('#t-title');
      if (ti) ti.value = c.text;
    }
    else if (a === 'goaladd') {
      var gt = document.getElementById('g-title');
      var gw = document.getElementById('g-when');
      var title = (gt.value || '').trim();
      if (!title) { gt.focus(); return; }
      S.goals.push({ id: Q.uid(), title: title, when: (gw.value || '').trim() || T('مفتوح','open'), done: false });
      Q.save(); Q.render();
      Q.toast(T('هدف جديد اتسجل 🎯','New goal recorded 🎯'));
    }
    else if (a === 'goaldone') {
      S.goals.forEach(function (g) { if (g.id === id) g.done = true; });
      Q.save(); Q.render(); Q.toast(T('مبروك 🎉','Congrats 🎉'));
    }
    else if (a === 'goaldel') {
      S.goals = S.goals.filter(function (g) { return g.id !== id; });
      Q.save(); Q.render();
    }
  });

  // إدخال بالإنتر في صندوق الالتقاط
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    if (e.target && e.target.id === 'cap-text') {
      var b = document.querySelector('[data-lact="capadd"]');
      if (b) b.click();
    }
  });

  Q.render();
})();
