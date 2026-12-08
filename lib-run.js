/* باسل وذ أس — تنفيذ الأساليب: سجل التنفيذ + تدفقات داخل البطاقة */
(function () {
  'use strict';
  var Q = window.IQAA;
  if (!Q) return;
  var S = Q.state;
  if (!S.techLog || typeof S.techLog !== 'object') S.techLog = {};
  if (!Array.isArray(S.sleepLog)) S.sleepLog = [];
  if (!S.coffee || typeof S.coffee !== 'object' || S.coffee.day !== Q.todayKey()) S.coffee = { day: Q.todayKey(), count: 0 };
  Q.save();

  Q.logTech = function (id, note) {
    if (!S.techLog[id]) S.techLog[id] = [];
    S.techLog[id].push({ ts: Date.now(), note: note || '' });
    if (S.techLog[id].length > 100) S.techLog[id] = S.techLog[id].slice(-100);
    Q.save();
  };

  function dayKey(ts) { var d = new Date(ts); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function techStreak(id) {
    var days = {};
    (S.techLog[id] || []).forEach(function (e) { days[dayKey(e.ts)] = 1; });
    var n = 0, d = new Date();
    if (!days[dayKey(d.getTime())]) d.setDate(d.getDate() - 1);
    for (;;) { if (days[dayKey(d.getTime())]) { n++; d.setDate(d.getDate() - 1); } else break; }
    return n;
  }
  function histLine(id) {
    var log = S.techLog[id] || [];
    if (!log.length) return '';
    var d = new Date(log[log.length - 1].ts);
    var when = Q.ar(d.getDate() + '/' + (d.getMonth() + 1));
    var st = techStreak(id);
    return T('<div class="run-hist">✅ نفذتها ','<div class="run-hist">✅ Did it ') + Q.ar(log.length) + (log.length > 1 ? T(' مرة',' times') : '') +
      T(' · آخر مرة ',' · last ') + when + (st >= 2 ? ' · 🔥 ' + Q.ar(st) + T(' يوم ورا بعض',' days in a row') : '') + '</div>';
  }
  window.IQR = window.IQR || {};
  window.IQR.histLine = histLine;
  window.IQR.techStreak = techStreak;

  /* ---------- عناصر مشتركة ---------- */
  function plannedTasks() {
    return S.tasks.filter(function (x) { return x.status === 'planned'; });
  }
  function box(title, inner) {
    return '<div class="run-box"><div class="run-title">' + title + '</div>' + inner + '</div>';
  }
  function goTimer() { S.view = 'timer'; Q.save(); Q.closeSheet(); Q.render(); }
  window.IQR.goTimer = goTimer;

  /* ---------- تدفقات جوه البطاقة (بدون شاشات متعددة) ---------- */
  var INLINE = {
    timeblock: function () {
      var p = Q.planDay(S);
      var tb = p.blocks.filter(function (b) { return b.type === 'task'; });
      var inner = tb.length
        ? T('<div class="run-line">يومك متقسم لـ ','<div class="run-line">Your day is split into ') + Q.ar(tb.length) + T(' بلوك · من ',' blocks, from ') + Q.hhmmAr(tb[0].start) + T(' لـ ',' to ') + Q.hhmmAr(tb[tb.length - 1].end) +
          (p.deferred.length ? '<br>⚠️ ' + Q.ar(p.deferred.length) + T(' مهمة اتأجلت لبكرة عشان الوقت مش كفاية',' task(s) moved to tomorrow, not enough time') : '') + '</div>'
        : T('<div class="run-line">لسه مفيش بلوكات. ضيف مهام من شاشة اليوم.</div>','<div class="run-line">No blocks yet. Add tasks from the day screen.</div>');
      inner += T('<button class="cta" type="button" data-ract="tb-done">خلّصت التخطيط ✓</button>','<button class="cta" type="button" data-ract="tb-done">Planning done ✓</button>');
      return box(T('نفّذها: قسّم يومك','Do it: split your day'), inner);
    },
    audit: function () {
      var done = S.tasks.filter(function (x) { return x.status === 'done'; });
      var mins = done.reduce(function (s, x) { return s + x.mins; }, 0);
      return box(T('نفّذها: سجّل تدقيق النهاردة','Do it: log today\'s audit'),
        T('<div class="run-line">خلصت ','<div class="run-line">Done: ') + Q.ar(done.length) + T(' مهمة (',' task(s) (') + Q.dur(mins) + T(') لحد دلوقتي.</div>',') so far.</div>') +
        T('<button class="cta" type="button" data-ract="audit-done">سجّل التدقيق ✓</button>','<button class="cta" type="button" data-ract="audit-done">Log the audit ✓</button>'));
    },
    pareto: function () {
      var ts = plannedTasks();
      var inner = ts.length ? ts.map(function (x) {
        return '<button type="button" class="mini-row" data-ract="star" data-id="' + x.id + '">' +
          '<span class="' + (x.impact ? 'star on' : 'star') + '">★</span>' + Q.esc(x.title) + '</button>';
      }).join('') : T('<div class="run-line">مفيش مهام مخططة النهاردة.</div>','<div class="run-line">No tasks planned today.</div>');
      inner += T('<div class="run-line">علّم ★ على الـ ٢٠٪ اللي بتصنع ٨٠٪ من النتيجة. باسل وذ أس بيقدّمهم في الخطة.</div>','<div class="run-line">Star the 20% that makes 80% of the result. Basel puts them first in the plan.</div>');
      return box(T('نفّذها: علّم الأعلى أثرًا','Do it: star the highest impact'), inner);
    },
    r135: function () {
      var ts = plannedTasks();
      var W = { heavy: T('تقيلة','heavy'), mid: T('متوسطة','medium'), light: T('خفيفة','light') };
      var inner = ts.length ? ts.map(function (x) {
        return '<div class="mini-row"><span class="mini-t">' + Q.esc(x.title) + '</span><span class="mini-chips">' +
          ['heavy', 'mid', 'light'].map(function (w) {
            return '<button type="button" class="mchip' + (x.weight === w ? ' is-on' : '') + '" data-ract="setw" data-id="' + x.id + '" data-w="' + w + '">' + W[w] + '</button>';
          }).join('') + '</span></div>';
      }).join('') : T('<div class="run-line">مفيش مهام مخططة النهاردة.</div>','<div class="run-line">No tasks planned today.</div>');
      return box(T('نفّذها: ظبط التوزيع ١-٣-٥','Do it: set the 1-3-5 split'), inner);
    },
    sleep: function () {
      var t = S.sleepLog.filter(function (e) { return e.day === Q.todayKey(); })[0];
      var planned = (S.setup && S.setup.sleep) || '23:30';
      var last7 = S.sleepLog.slice(-7);
      var pMin = Q.toMin(planned);
      var ok = last7.filter(function (e) {
        if (!e.bed) return false;
        var d = new Date(e.bed); var m = d.getHours() * 60 + d.getMinutes();
        var diff = Math.abs(((m - pMin + 720) % 1440) - 720);
        return diff <= 30;
      }).length;
      var inner = T('<div class="run-line">ميعاد نومك المخطط: ','<div class="run-line">Your planned bedtime: ') + Q.ar(planned) +
        (last7.length ? T('<br>التزامك آخر ','<br>Your streak over the last ') + Q.ar(last7.length) + T(' أيام: ',' days: ') + Q.ar(ok) + T(' من ',' of ') + Q.ar(last7.length) : '') + '</div>';
      inner += '<div class="btn-row">' +
        '<button class="cta" type="button" data-ract="sleep-bed">' + (t && t.bed ? T('✓ نمت ','✓ Slept ') + Q.ar(new Date(t.bed).getHours()) + ':' + Q.ar((new Date(t.bed).getMinutes() < 10 ? '0' : '') + new Date(t.bed).getMinutes()) : T('نمت دلوقتي 🌙','Slept now 🌙')) + '</button>' +
        T('<button class="cta ghost" type="button" data-ract="sleep-wake">صحيت دلوقتي ☀️</button></div>','<button class="cta ghost" type="button" data-ract="sleep-wake">I\'m up now ☀️</button></div>');
      if (t && t.bed && t.wake) {
        var hrs = Math.round((t.wake - t.bed) / 360000) / 10;
        inner += T('<div class="run-line">نمت ','<div class="run-line">You slept ') + Q.ar(hrs) + T(' ساعة الليلة دي.</div>',' hours last night.</div>');
      }
      return box(T('نفّذها: سجّل نومك الحقيقي','Do it: log your real sleep'), inner);
    },
    caffeine: function () {
      var cutoff = Q.toMin((S.setup && S.setup.sleep) || '23:30') - 480;
      var late = Q.nowMinutes() > cutoff;
      return box(T('نفّذها: عدّاد القهوة','Do it: coffee counter'),
        T('<div class="run-line">النهاردة: ','<div class="run-line">Today: ') + Q.ar(S.coffee.count) + T(' كوباية · آخر ميعاد للكافيين: ',' cup(s) · caffeine cut-off: ') + Q.hhmmAr(cutoff) +
        (late ? T('<br>⚠️ عديت الميعاد. اللي جاي مياه أو مشروب من غير كافيين.','<br>⚠️ Cut-off passed. From here it\'s water or caffeine-free drinks.') : T('<br>فاضل على الميعاد: ','<br>Time left: ') + Q.dur(cutoff - Q.nowMinutes())) + '</div>' +
        T('<button class="cta" type="button" data-ract="coffee">＋ سجّل كوباية</button>','<button class="cta" type="button" data-ract="coffee">+ Log a cup</button>'));
    },
    morninglight: function () {
      return box(T('نفّذها: ١٠ دقايق ضوء','Do it: 10 minutes of light'),
        T('<div class="run-line">ابدأ المؤقت واخرج للبلكونة أو الشباك.</div>','<div class="run-line">Start the timer and go out to the balcony or window.</div>') +
        T('<button class="cta" type="button" data-ract="go-light">ابدأ مؤقت الضوء ☀️</button>','<button class="cta" type="button" data-ract="go-light">Start the light timer ☀️</button>'));
    },
    phone: function () {
      return box(T('نفّذها: وضع الموبايل بعيد','Do it: put the phone away'),
        T('<div class="run-line">حط الموبايل مقلوب في أوضة تانية، وابدأ جلسة تركيز.</div>','<div class="run-line">Put your phone face-down in another room and start a focus session.</div>') +
        T('<button class="cta" type="button" data-ract="go-phone">📵 ابدأ جلسة موبايل بعيد</button>','<button class="cta" type="button" data-ract="go-phone">📵 Start a phone-away session</button>'));
    }
  };

  /* ---------- أزرار فتح التدفقات متعددة الخطوات (lib-flows) ---------- */
  var FLOWBTN = {
    breath: ['go-breath', T('🫁 ابدأ تنفس مربع موجَّه (٤-٤-٤-٤)','🫁 Start guided box breathing (4-4-4-4)')],
    flow: ['go-flow', T('🌀 ابدأ تجهيز جلسة التدفق','🌀 Start flow-session setup')],
    shutdown: ['go-shutdown', T('🔒 ابدأ طقس قفل اليوم','🔒 Start the shutdown ritual')],
    braindump: ['go-braindump', T('🧠 ابدأ تفريغ الدماغ','🧠 Start a brain dump')],
    weekly: ['go-weekly', T('📆 ابدأ مراجعة الأسبوع','📆 Start the weekly review')],
    premortem: ['go-premortem', T('🔮 ابدأ تحليل قبل الفشل','🔮 Start a pre-mortem')],
    bundling: ['go-bundling', T('🎧 اربط ممتع بممل','🎧 Pair fun with boring')],
    singletask: ['go-single', T('🎯 اختار مهمتك الواحدة','🎯 Pick your one task')],
    batching: ['go-batch', T('📦 اعمل بلوك تجميع','📦 Make a batch block')],
    parkinson: ['go-park', T('🗜 اختار مهمة لتحدي نص الوقت','🗜 Pick a task for the half-time challenge')]
  };

  function extraHtml(id) {
    var h = histLine(id);
    if (INLINE[id]) h += INLINE[id]();
    if (FLOWBTN[id]) {
      h += box(T('نفّذها جوه التطبيق','Do it inside the app'), '<button class="cta" type="button" data-ract="' + FLOWBTN[id][0] + '">' + FLOWBTN[id][1] + '</button>');
    }
    return h;
  }
  window.IQR.extraHtml = extraHtml;

  /* ---------- حقن في شيت تفاصيل الأسلوب ---------- */
  var curTech = null;
  var lastDetail = { id: null, html: null };
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-lact="lib"]');
    if (el) curTech = el.getAttribute('data-id');
  }, true);

  var origOpen = Q.openSheet;
  Q.openSheet = function (html) {
    if (html && curTech && html.indexOf('how-title') !== -1) {
      lastDetail = { id: curTech, html: html };
      html = html + extraHtml(curTech);
    }
    origOpen(html);
  };
  function refreshDetail() {
    if (lastDetail.id) origOpen(lastDetail.html + extraHtml(lastDetail.id));
  }
  window.IQR.refreshDetail = refreshDetail;
  window.IQR.origOpen = origOpen;

  /* ---------- تسجيل تنفيذ الإجراءات الموجودة ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-lact="autofrog"]');
    if (el) {
      var cand = S.tasks.filter(function (x) { return x.status === 'planned'; }).sort(function (x, y) {
        return ({ heavy: 0, mid: 1, light: 2 })[x.weight] - ({ heavy: 0, mid: 1, light: 2 })[y.weight];
      })[0];
      if (cand) Q.logTech('frog', cand.title);
      return;
    }
    var r = e.target.closest('[data-lact="remind"]');
    if (r) Q.logTech(r.getAttribute('data-id'), T('ذكير يومي مفعّل','Daily reminder on'));
  }, true);

  /* ---------- أحداث التدفقات الداخلية ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-ract]');
    if (!el) return;
    var a = el.getAttribute('data-ract');
    var id = el.getAttribute('data-id');

    if (a === 'tb-done') {
      var p = Q.planDay(S);
      var n = p.blocks.filter(function (b) { return b.type === 'task'; }).length;
      Q.logTech('timeblock', Q.ar(n) + T(' بلوك',' blocks'));
      Q.toast(T('يومك متقسم ومحجوز 🗓','Your day is blocked and booked 🗓')); refreshDetail();
    } else if (a === 'audit-done') {
      var done = S.tasks.filter(function (x) { return x.status === 'done'; });
      var mins = done.reduce(function (s, x) { return s + x.mins; }, 0);
      Q.logTech('audit', Q.ar(done.length) + T(' مهمة (',' task(s) (') + Q.dur(mins) + ')');
      Q.toast(T('التدقيق اتسجل 🔍','Audit logged 🔍')); refreshDetail();
    } else if (a === 'star') {
      S.tasks.forEach(function (x) { if (x.id === id) x.impact = !x.impact; });
      Q.save(); refreshDetail();
    } else if (a === 'setw') {
      S.tasks.forEach(function (x) { if (x.id === id) x.weight = el.getAttribute('data-w'); });
      Q.save(); refreshDetail();
    } else if (a === 'sleep-bed') {
      var t = S.sleepLog.filter(function (x) { return x.day === Q.todayKey(); })[0];
      if (!t) { t = { day: Q.todayKey(), bed: 0, wake: 0 }; S.sleepLog.push(t); }
      t.bed = Date.now(); t.wake = 0;
      Q.save(); Q.logTech('sleep', T('سجّل وقت النوم','Sleep time logged'));
      Q.toast(T('تصبح على خير 🌙','Good night 🌙')); refreshDetail();
    } else if (a === 'sleep-wake') {
      var open = S.sleepLog.slice().reverse().filter(function (x) { return x.bed && !x.wake; })[0];
      if (!open) { Q.toast(T('سجّل «نمت» الأول','Log "slept" first')); return; }
      open.wake = Date.now();
      var hrs = Math.round((open.wake - open.bed) / 360000) / 10;
      Q.save(); Q.logTech('sleep', T('نام ','slept ') + Q.ar(hrs) + T(' ساعة',' hours'));
      Q.toast(T('صباح الخير ☀️ نمت ','Good morning ☀️ You slept ') + Q.ar(hrs) + T(' ساعة',' hours')); refreshDetail();
    } else if (a === 'coffee') {
      S.coffee.count++;
      Q.save(); Q.logTech('caffeine', T('كوباية رقم ','Cup #') + Q.ar(S.coffee.count));
      refreshDetail();
    } else if (a === 'go-light') {
      goTimer();
      if (window.IQT) window.IQT.startPreset('light', null, T('ضوء الصبح','Morning light'), 'morninglight');
    } else if (a === 'go-phone') {
      goTimer();
      if (window.IQT) window.IQT.startPreset('pomodoro', null, T('الموبايل بعيد 📵','Phone away 📵'), 'phone');
    }
  });
})();
