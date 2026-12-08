/* باسل وذ أس — أدوات المكتبة: مؤقت، عادات، كروت، آيفي لي */
(function () {
  'use strict';
  var Q = window.IQAA;
  if (!Q) return;
  var S = Q.state;
  ['habits', 'plans', 'cards'].forEach(function (k) { if (!Array.isArray(S[k])) S[k] = []; });
  if (!S.ivy || !Array.isArray(S.ivy.items)) S.ivy = { day: Q.todayKey(), items: [] };
  Q.save();

  /* ================= المؤقت ================= */
  var PRESETS = {
    pomodoro: { label: T('بومودورو','Pomodoro'), work: 25, brk: 5, cycles: 4 },
    f52: { label: T('٥٢/١٧','52/17'), work: 52, brk: 17, cycles: 0 },
    deep: { label: T('جلسة عميقة','Deep session'), work: 90, brk: 20, cycles: 1 },
    nap: { label: T('قيلولة','Nap'), work: 20, brk: 0, cycles: 1 },
    walk: { label: T('مشي','Walk'), work: 10, brk: 0, cycles: 1 },
    breath: { label: T('تنفس مربع','Box breathing'), work: 3, brk: 0, cycles: 1 },
    p2: { label: T('دقيقتين','Two minutes'), work: 2, brk: 0, cycles: 1 },
    zeig: { label: T('دقيقتين بس','Just two minutes'), work: 2, brk: 0, cycles: 1 },
    parkinson: { label: T('تحدي الوقت','Time challenge'), work: 30, brk: 0, cycles: 1 },
    light: { label: T('ضوء الصبح','Morning light'), work: 10, brk: 0, cycles: 1 },
    batch: { label: T('بلوك تجميع','Batch block'), work: 30, brk: 0, cycles: 1 }
  };
  var PRESET_TECH = {
    pomodoro: 'pomodoro', f52: 'f5217', deep: 'deepwork', nap: 'nap',
    walk: 'walk', breath: 'breath', p2: 'p2', zeig: 'zeigarnik',
    parkinson: 'parkinson', light: 'morninglight', batch: 'batching'
  };
  var TM = { preset: null, mins: 0, phase: 'work', endsAt: 0, left: 0, running: false, cycle: 1, task: '', tech: '' };
  var tickId = null;

  function beep() {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      var ctx = beep.ctx || (beep.ctx = new Ctx());
      [0, 0.18, 0.36].forEach(function (d) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = 880; o.type = 'sine';
        g.gain.setValueAtTime(0.001, ctx.currentTime + d);
        g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + d + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + d + 0.16);
        o.connect(g); g.connect(ctx.destination);
        o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + 0.18);
      });
    } catch (e) {}
  }

  function cur() {
    if (TM.running) return Math.max(0, Math.round((TM.endsAt - Date.now()) / 1000));
    return TM.left;
  }
  function fmt(sec) {
    var m = Math.floor(sec / 60), s = sec % 60;
    return Q.ar((m < 10 ? '0' : '') + m) + ':' + Q.ar((s < 10 ? '0' : '') + s);
  }

  function paintTimer() {
    var el = document.getElementById('tm-clock');
    if (!el) return;
    var sec = cur();
    el.textContent = fmt(sec);
    var ph = document.getElementById('tm-phase');
    if (ph) ph.textContent = TM.running || TM.left > 0
      ? (TM.phase === 'work' ? T('شغل','work') : T('راحة','break')) + (TM.preset && PRESETS[TM.preset].cycles > 1 ? T(' · جولة ',' · round ') + Q.ar(TM.cycle) + T(' من ',' of ') + Q.ar(PRESETS[TM.preset].cycles) : '')
      : T('جاهز','Ready');
    var btn = document.getElementById('tm-toggle');
    if (btn) btn.textContent = TM.running ? T('وقفة','Pause') : (TM.left > 0 ? T('كمّل','Resume') : T('ابدأ','Start'));
  }

  function finishPhase() {
    beep();
    var p = PRESETS[TM.preset];
    if (TM.phase === 'work' && p && p.brk > 0) {
      TM.phase = 'brk'; TM.endsAt = Date.now() + p.brk * 60000; TM.left = p.brk * 60;
      Q.toast(T('خلصت الجولة. راحة ','Round done. ') + Q.ar(p.brk) + T(' دقيقة ☕','-minute break ☕'));
    } else {
      if (TM.phase === 'brk' && p && (p.cycles === 0 || TM.cycle < p.cycles)) {
        TM.cycle++;
        TM.phase = 'work'; TM.endsAt = Date.now() + p.work * 60000; TM.left = p.work * 60;
        Q.toast(T('الراحة خلصت. جولة ','Break\'s over. Round ') + Q.ar(TM.cycle) + ' 💪');
      } else {
        TM.running = false; TM.left = 0; TM.phase = 'work';
        var doneTech = TM.tech || PRESET_TECH[TM.preset];
        if (doneTech && Q.logTech) Q.logTech(doneTech, (PRESETS[TM.preset] && PRESETS[TM.preset].label) || '');
        TM.tech = '';
        if (TM.preset === 'zeig' || TM.preset === 'p2') Q.toast(T('الدقيقتين خلصوا. زيجارنك بيقول: غالبًا عايز تكمل 😄','The two minutes are up. Zeigarnik says: you probably want to keep going 😄'));
        else if (TM.preset === 'parkinson') Q.toast(T('التحدي خلص. خلصتها ولا الوقت كسب؟','Challenge over. Did you finish or did time win?'));
        else Q.toast(T('الجلسة خلصت. شكرًا لتركيزك 🏁','Session over. Thanks for focusing 🏁'));
      }
    }
    paintTimer();
  }

  function tick() {
    if (!TM.running) return;
    if (cur() <= 0) finishPhase();
    else paintTimer();
  }
  function ensureTick() {
    if (!tickId) tickId = setInterval(tick, 500);
  }

  function startPreset(key, customMins, taskTitle, tech) {
    var p = PRESETS[key];
    if (!p) return;
    TM.preset = key;
    TM.mins = customMins || p.work;
    TM.phase = 'work'; TM.cycle = 1;
    TM.task = taskTitle || '';
    TM.tech = tech || '';
    TM.endsAt = Date.now() + TM.mins * 60000;
    TM.left = TM.mins * 60;
    TM.running = true;
    ensureTick();
    paintTimer();
  }

  function timerView() {
    var p = TM.preset ? PRESETS[TM.preset] : null;
    var h = T('<div class="top"><div><div class="brand" style="font-size:22px">المؤقّت</div>','<div class="top"><div><div class="brand" style="font-size:22px">Timer</div>') +
      '<div class="brand-sub">' + (p ? p.label : T('اختار نمط وابدأ','Pick a mode and start')) + (TM.task ? ' — ' + Q.esc(TM.task) : '') + '</div></div>' +
      T('<button class="icon-btn" type="button" data-lact="tab" data-v="library" aria-label="رجوع">→</button></div>','<button class="icon-btn" type="button" data-lact="tab" data-v="library" aria-label="Back">←</button>') + I18N.toggleBtn() + '</div>';
    h += '<div class="chips" style="margin-top:14px">';
    ['pomodoro', 'f52', 'deep', 'p2'].forEach(function (k) {
      h += '<button type="button" class="chip' + (TM.preset === k ? ' is-on' : '') + '" data-lact="tpre" data-p="' + k + '">' + PRESETS[k].label + '</button>';
    });
    h += '</div>';
    h += '<div class="tm-face"><div class="tm-clock" id="tm-clock">' + fmt(cur() || (TM.preset ? TM.mins * 60 : 1500)) + '</div>' +
      T('<div class="tm-phase" id="tm-phase">جاهز</div></div>','<div class="tm-phase" id="tm-phase">Ready</div></div>');
    h += '<div class="btn-row" style="margin-top:18px">' +
      '<button class="cta" type="button" id="tm-toggle" data-lact="ttoggle">' + (TM.running ? T('وقفة','Pause') : (TM.left > 0 ? T('كمّل','Resume') : T('ابدأ','Start'))) + '</button>' +
      T('<button class="cta ghost" type="button" data-lact="treset">صِفّر</button></div>','<button class="cta ghost" type="button" data-lact="treset">Reset</button></div>');
    h += T('<div class="lib-note">المؤقّت شغال في الخلفية حتى لو خرجت من الصفحة. بيصوّت عند نهاية كل جولة.</div>','<div class="lib-note">The timer keeps running in the background even if you leave this page. It beeps at the end of each round.</div>');
    return h;
  }

  /* ================= العادات والسلاسل ================= */
  function streak(log) {
    var n = 0, d = new Date();
    if (!log[Q.todayKey()]) d.setDate(d.getDate() - 1);
    for (;;) {
      var k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      if (log[k]) { n++; d.setDate(d.getDate() - 1); } else break;
    }
    return n;
  }
  function dots(log) {
    var h = '<span class="dots">';
    for (var i = 13; i >= 0; i--) {
      var d = new Date(); d.setDate(d.getDate() - i);
      var k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      h += '<span class="dot' + (log[k] ? ' on' : '') + '"></span>';
    }
    return h + '</span>';
  }

  function habitsView() {
    var h = T('<div class="top"><div><div class="brand" style="font-size:22px">العادات والنوايا</div>','<div class="top"><div><div class="brand" style="font-size:22px">Habits and intentions</div>') +
      T('<div class="brand-sub">تكديس العادات · نوايا التنفيذ · سلسلة ساينفيلد</div></div>','<div class="brand-sub">Habit stacking · implementation intentions · the Seinfeld chain</div></div>') +
      T('<button class="icon-btn" type="button" data-lact="tab" data-v="library" aria-label="رجوع">→</button></div>','<button class="icon-btn" type="button" data-lact="tab" data-v="library" aria-label="Back">←</button>') + I18N.toggleBtn() + '</div>';

    h += T('<div class="card" style="margin-top:14px"><div class="field-label">عادة مكدّسة جديدة</div>','<div class="card" style="margin-top:14px"><div class="field-label">New stacked habit</div>') +
      T('<div class="habit-form">بعد <input type="text" id="h-anchor" placeholder="قهوة الصبح"> هعمل <input type="text" id="h-act" placeholder="١٠ دقايق قراءة"></div>','<div class="habit-form">After <input type="text" id="h-anchor" placeholder="morning coffee"> I will <input type="text" id="h-act" placeholder="read 10 minutes"></div>') +
      T('<button class="cta" type="button" data-lact="habitadd">كدّسها</button></div>','<button class="cta" type="button" data-lact="habitadd">Stack it</button></div>');

    if (S.habits.length) {
      h += T('<div class="section-title"><h2>عاداتك</h2><span>آخر ١٤ يوم</span></div>','<div class="section-title"><h2>Your habits</h2><span>Last 14 days</span></div>');
      S.habits.forEach(function (hb) {
        var st = streak(hb.log || {});
        var doneToday = hb.log && hb.log[Q.todayKey()];
        h += '<div class="habit-row"><div class="habit-main">' +
          T('<div class="d-title">بعد ','<div class="d-title">After ') + Q.esc(hb.anchor) + ': ' + Q.esc(hb.act) + '</div>' +
          '<div class="habit-sub">' + dots(hb.log || {}) + ' <span class="streak"><span class="bi-in" data-bi="flame"></span> ' + Q.ar(st) + '</span></div></div>' +
          '<button class="d-btn' + (doneToday ? ' is-done' : '') + '" type="button" data-lact="habitck" data-id="' + hb.id + '">' + (doneToday ? '✓' : T('النهاردة','Today')) + '</button>' +
          '<button class="cap-x" type="button" data-lact="habitdel" data-id="' + hb.id + '">✕</button></div>';
      });
    }

    h += T('<div class="card" style="margin-top:18px"><div class="field-label">نية تنفيذ (أقوى صيغة مثبتة)</div>','<div class="card" style="margin-top:18px"><div class="field-label">Implementation intention (the strongest proven formula)</div>') +
      T('<div class="habit-form">ساعة <input type="time" id="p-time" value="18:00"> في <input type="text" id="p-place" placeholder="أوضتي"> هعمل <input type="text" id="p-act" placeholder="تمرين ١٥ دقيقة"></div>','<div class="habit-form">At <input type="time" id="p-time" value="18:00"> in <input type="text" id="p-place" placeholder="my room"> I will <input type="text" id="p-act" placeholder="exercise 15 minutes"></div>') +
      T('<button class="cta" type="button" data-lact="planadd">اكتب النية</button></div>','<button class="cta" type="button" data-lact="planadd">Write the intention</button></div>');

    if (S.plans.length) {
      h += T('<div class="section-title"><h2>نواياك</h2></div>','<div class="section-title"><h2>Your intentions</h2></div>');
      S.plans.forEach(function (pl2) {
        var doneToday = pl2.log && pl2.log[Q.todayKey()];
        h += '<div class="habit-row"><div class="habit-main">' +
          '<div class="d-title">⏰ ' + Q.hhmmAr(Q.toMin(pl2.time)) + ' · ' + Q.esc(pl2.place) + '</div>' +
          '<div class="d-meta">' + Q.esc(pl2.act) + '</div></div>' +
          '<button class="d-btn' + (doneToday ? ' is-done' : '') + '" type="button" data-lact="planck" data-id="' + pl2.id + '">' + (doneToday ? '✓' : T('عملتها','Did it')) + '</button>' +
          '<button class="cap-x" type="button" data-lact="plandel" data-id="' + pl2.id + '">✕</button></div>';
      });
    }
    return h;
  }

  /* ================= التكرار المتباعد ================= */
  var IVLS = [1, 3, 7, 16, 35];
  function dueCards() {
    var now = Date.now();
    return S.cards.filter(function (c) { return (c.due || 0) <= now; });
  }
  function cardsView() {
    var due = dueCards();
    var h = T('<div class="top"><div><div class="brand" style="font-size:22px">كروت المراجعة</div>','<div class="top"><div><div class="brand" style="font-size:22px">Review cards</div>') +
      T('<div class="brand-sub">تكرار متباعد: ','<div class="brand-sub">Spaced repetition: ') + Q.pl(due.length, 'كارت واحد مستاهل', 'كارتين مستاهلين', 'كروت مستاهلة', 'card due', 'cards due') + T(' دلوقتي · المجموع ',' due now · total ') + Q.ar(S.cards.length) + '</div></div>' +
      T('<button class="icon-btn" type="button" data-lact="tab" data-v="library" aria-label="رجوع">→</button></div>','<button class="icon-btn" type="button" data-lact="tab" data-v="library" aria-label="Back">←</button>') + I18N.toggleBtn() + '</div>';

    h += T('<div class="card" style="margin-top:14px"><div class="field-label">كارت جديد</div>','<div class="card" style="margin-top:14px"><div class="field-label">New card</div>') +
      T('<div class="field"><input type="text" id="c-q" placeholder="السؤال" autocomplete="off"></div>','<div class="field"><input type="text" id="c-q" placeholder="Question" autocomplete="off"></div>') +
      T('<div class="field"><input type="text" id="c-a" placeholder="الإجابة" autocomplete="off"></div>','<div class="field"><input type="text" id="c-a" placeholder="Answer" autocomplete="off"></div>') +
      T('<button class="cta" type="button" data-lact="cardadd">ضيف الكارت</button></div>','<button class="cta" type="button" data-lact="cardadd">Add the card</button></div>');

    if (due.length) {
      var c = S.review && S.review.id && due.some(function (x) { return x.id === S.review.id; })
        ? due.filter(function (x) { return x.id === S.review.id; })[0]
        : due[0];
      var showA = S.review && S.review.id === c.id && S.review.show;
      h += '<div class="flash' + (showA ? ' flip' : '') + '">' +
        '<div class="flash-label">' + (showA ? T('الإجابة','Answer') : T('السؤال','Question')) + '</div>' +
        '<div class="flash-body">' + Q.esc(showA ? c.a : c.q) + '</div></div>';
      if (!showA) {
        h += '<button class="cta" type="button" data-lact="cardshow" data-id="' + c.id + T('">ورّيني الإجابة</button>','">Show the answer</button>');
      } else {
        h += '<div class="btn-row">' +
          '<button class="cta" type="button" data-lact="cardyes" data-id="' + c.id + T('">افتكرت ✓</button>','">Remembered ✓</button>') +
          '<button class="cta ghost" type="button" data-lact="cardno" data-id="' + c.id + T('">نسيت ✗</button></div>','">Forgot ✗</button></div>');
      }
    } else if (S.cards.length) {
      var next = S.cards.slice().sort(function (a, b) { return (a.due || 0) - (b.due || 0); })[0];
      h += T('<div class="empty" style="margin-top:14px">مفيش مراجعات دلوقتي. أقرب كارت بعد ','<div class="empty" style="margin-top:14px">No reviews right now. Next card in ') + Q.ar(Math.max(1, Math.ceil(((next.due || 0) - Date.now()) / 86400000))) + T(' يوم.</div>',' day(s).</div>');
    } else {
      h += T('<div class="empty" style="margin-top:14px">ضيف أول كارت. مثال: «إيه عاصمة أوغندا؟» — «كمبالا».</div>','<div class="empty" style="margin-top:14px">Add your first card. Example: "What is the capital of Uganda?" — "Kampala".</div>');
    }
    return h;
  }

  /* ================= آيفي لي ================= */
  function ivyView() {
    var isToday = S.ivy.day !== Q.todayKey() ? false : true;
    var label = isToday ? T('قايمة بكرة الـ٦','Tomorrow\'s 6 list') : T('قايمة النهاردة (اتكتبت بليل)','Today\'s list (written last night)');
    var h = T('<div class="top"><div><div class="brand" style="font-size:22px">آيفي لي</div>','<div class="top"><div><div class="brand" style="font-size:22px">Ivy Lee</div>') +
      '<div class="brand-sub">' + label + T(' · من ١٩١٨</div></div>',' · since 1918</div></div>') +
      T('<button class="icon-btn" type="button" data-lact="tab" data-v="library" aria-label="رجوع">→</button></div>','<button class="icon-btn" type="button" data-lact="tab" data-v="library" aria-label="Back">←</button>') + I18N.toggleBtn() + '</div>';
    if (!isToday) {
      h += T('<button class="cta ghost" type="button" data-lact="ivynew" style="margin-top:14px">ابدأ قايمة بكرة الجديدة</button>','<button class="cta ghost" type="button" data-lact="ivynew" style="margin-top:14px">Start a new list for tomorrow</button>');
    }
    h += '<div class="ivy-list">';
    S.ivy.items.forEach(function (it, i) {
      h += '<div class="ivy-row' + (it.done ? ' is-done' : '') + '"><span class="ivy-n">' + Q.ar(i + 1) + '</span>' +
        '<span class="ivy-t">' + Q.esc(it.text) + '</span>' +
        '<button class="ivy-ck" type="button" data-lact="ivyck" data-id="' + it.id + '">' + (it.done ? '✓' : '○') + '</button>' +
        '<button class="cap-x" type="button" data-lact="ivydel" data-id="' + it.id + '">✕</button></div>';
    });
    h += '</div>';
    if (S.ivy.items.length < 6) {
      h += T('<div class="cap-input" style="margin-top:10px"><input type="text" id="ivy-text" placeholder="المهمة رقم ','<div class="cap-input" style="margin-top:10px"><input type="text" id="ivy-text" placeholder="Task number ') + Q.ar(S.ivy.items.length + 1) + T(' بالترتيب..." autocomplete="off">',' in order..." autocomplete="off">') +
        '<button class="cap-add" type="button" data-lact="ivyadd">＋</button></div>';
    } else {
      h += T('<div class="lib-note">٦ بس. دي القاعدة. ابدأ بكرة من رقم ١ وماتنقلش غير لما تخلصه.</div>','<div class="lib-note">Only 6. That\'s the rule. Start tomorrow from number 1 and don\'t move on until it\'s done.</div>');
    }
    return h;
  }

  /* ================= إضافات شاشة المهمة ================= */
  window.IQAA_TASK_EXTRA = function (t) {
    return T('<div class="field" style="margin-top:14px"><div class="field-label">فرز المهمة (أيزنهاور وباريتو)</div>','<div class="field" style="margin-top:14px"><div class="field-label">Task sorting (Eisenhower and Pareto)</div>') +
      '<div class="chips">' +
      '<button type="button" class="chip' + (t.important !== false ? ' is-on' : '') + '" data-lact="tflag" data-f="important" data-id="' + t.id + T('">مهم</button>','">Important</button>') +
      '<button type="button" class="chip' + (t.urgent ? ' is-on' : '') + '" data-lact="tflag" data-f="urgent" data-id="' + t.id + T('">عاجل</button>','">Urgent</button>') +
      '<button type="button" class="chip' + (t.impact ? ' is-on' : '') + '" data-lact="tflag" data-f="impact" data-id="' + t.id + T('">★ أثر عالي</button>','">★ High impact</button>') +
      '<button type="button" class="chip' + (t.frog ? ' is-on' : '') + '" data-lact="tflag" data-f="frog" data-id="' + t.id + T('">🐸 ضفدع</button>','">🐸 Frog</button>') +
      '</div></div>' +
      '<div class="btn-row">' +
      '<button class="cta ghost" type="button" data-lact="t2min" data-id="' + t.id + T('">ابدأ دقيقتين بس</button>','">Start just two minutes</button>') +
      '<button class="cta ghost" type="button" data-lact="tpark" data-id="' + t.id + T('">تحدي نص الوقت</button></div>','">Half-time challenge</button></div>');
  };

  /* ================= الأحداث ================= */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-lact]');
    if (!el) return;
    var a = el.getAttribute('data-lact');
    var id = el.getAttribute('data-id');

    if (a === 'tpre') {
      var k = el.getAttribute('data-p');
      startPreset(k);
    } else if (a === 'ttoggle') {
      if (TM.running) { TM.running = false; TM.left = cur(); }
      else if (TM.left > 0) { TM.endsAt = Date.now() + TM.left * 1000; TM.running = true; }
      else if (TM.preset) { startPreset(TM.preset, TM.mins); }
      ensureTick(); paintTimer();
    } else if (a === 'treset') {
      TM.running = false; TM.left = 0; TM.phase = 'work'; TM.cycle = 1;
      paintTimer(); Q.render();
    } else if (a === 'tflag') {
      var t = S.tasks.filter(function (x) { return x.id === id; })[0];
      if (!t) return;
      var f = el.getAttribute('data-f');
      if (f === 'important') t.important = t.important === false;
      else if (f === 'frog') { var on = !t.frog; S.tasks.forEach(function (x) { x.frog = false; }); t.frog = on; }
      else t[f] = !t[f];
      Q.save();
      // إعادة فتح الشيت المحدّثة
      Q.closeSheet();
      setTimeout(function () { var blk = document.querySelector('.block[data-id="' + id + '"]'); if (blk) blk.click(); else Q.render(); }, 60);
    } else if (a === 't2min') {
      var t2 = S.tasks.filter(function (x) { return x.id === id; })[0];
      Q.closeSheet();
      S.view = 'timer'; Q.save(); Q.render();
      startPreset('zeig', 2, t2 ? t2.title : '');
    } else if (a === 'tpark') {
      var t3 = S.tasks.filter(function (x) { return x.id === id; })[0];
      Q.closeSheet();
      S.view = 'timer'; Q.save(); Q.render();
      startPreset('parkinson', t3 ? Math.max(5, Math.ceil(t3.mins / 2)) : 15, t3 ? t3.title : '');
      Q.toast(T('تحدي باركنسون: نص الوقت بس. يلا ⏱','Parkinson challenge: half the time only. Go ⏱'));
    } else if (a === 'habitadd') {
      var an = document.getElementById('h-anchor'), ac = document.getElementById('h-act');
      var av = (an.value || '').trim(), cv = (ac.value || '').trim();
      if (!av || !cv) { (!av ? an : ac).focus(); return; }
      S.habits.push({ id: Q.uid(), anchor: av, act: cv, log: {} });
      Q.save(); Q.render(); Q.toast(T('اتكدّست 🧱','Stacked 🧱'));
    } else if (a === 'habitck') {
      S.habits.forEach(function (hb) {
        if (hb.id === id) {
          hb.log = hb.log || {};
          var k = Q.todayKey();
          if (hb.log[k]) delete hb.log[k]; else hb.log[k] = true;
        }
      });
      Q.save(); Q.render();
    } else if (a === 'habitdel') {
      S.habits = S.habits.filter(function (hb) { return hb.id !== id; });
      Q.save(); Q.render();
    } else if (a === 'planadd') {
      var pt = document.getElementById('p-time'), pp = document.getElementById('p-place'), pa = document.getElementById('p-act');
      var pv = (pp.value || '').trim(), pav = (pa.value || '').trim();
      if (!pv || !pav) { (!pv ? pp : pa).focus(); return; }
      S.plans.push({ id: Q.uid(), time: pt.value || '18:00', place: pv, act: pav, log: {} });
      Q.save(); Q.render(); Q.toast(T('النية اتكتبت 🎯','Intention written 🎯'));
    } else if (a === 'planck') {
      S.plans.forEach(function (pl2) {
        if (pl2.id === id) {
          pl2.log = pl2.log || {};
          var k2 = Q.todayKey();
          if (pl2.log[k2]) delete pl2.log[k2]; else pl2.log[k2] = true;
        }
      });
      Q.save(); Q.render();
    } else if (a === 'plandel') {
      S.plans = S.plans.filter(function (pl2) { return pl2.id !== id; });
      Q.save(); Q.render();
    } else if (a === 'cardadd') {
      var cq = document.getElementById('c-q'), ca = document.getElementById('c-a');
      var qv = (cq.value || '').trim(), av2 = (ca.value || '').trim();
      if (!qv || !av2) { (!qv ? cq : ca).focus(); return; }
      S.cards.push({ id: Q.uid(), q: qv, a: av2, step: 0, due: Date.now() });
      S.review = null;
      Q.save(); Q.render(); Q.toast(T('الكارت دخل الدور 🧠','Card joined the rotation 🧠'));
    } else if (a === 'cardshow') {
      S.review = { id: id, show: true };
      Q.save(); Q.render();
    } else if (a === 'cardyes' || a === 'cardno') {
      S.cards.forEach(function (c) {
        if (c.id === id) {
          if (a === 'cardyes') c.step = Math.min((c.step || 0) + 1, IVLS.length - 1);
          else c.step = 0;
          c.due = Date.now() + IVLS[c.step] * 86400000;
        }
      });
      S.review = null;
      Q.save(); Q.render();
      Q.toast(a === 'cardyes' ? T('برافو. المراجعة الجاية متباعدة أكتر','Well done. Next review is spaced further out') : T('ولا يهمك، هيتكرر قريب','No worries, it will come back soon'));
    } else if (a === 'ivyadd') {
      var it = document.getElementById('ivy-text');
      var tv = (it.value || '').trim();
      if (!tv) { it.focus(); return; }
      S.ivy.items.push({ id: Q.uid(), text: tv, done: false });
      Q.save(); Q.render();
      setTimeout(function () { var i2 = document.getElementById('ivy-text'); if (i2) i2.focus(); }, 50);
    } else if (a === 'ivyck') {
      S.ivy.items.forEach(function (it2) { if (it2.id === id) it2.done = !it2.done; });
      Q.save(); Q.render();
    } else if (a === 'ivydel') {
      S.ivy.items = S.ivy.items.filter(function (it2) { return it2.id !== id; });
      Q.save(); Q.render();
    } else if (a === 'ivynew') {
      S.ivy = { day: Q.todayKey(), items: [] };
      Q.save(); Q.render();
    }
  });

  window.IQT = {
    views: { timer: timerView, habits: habitsView, cards: cardsView, ivy: ivyView },
    startPreset: startPreset
  };
  ensureTick();
})();
