/* باسل وذ أس — تدفقات الأساليب متعددة الخطوات */
(function () {
  'use strict';
  var Q = window.IQAA, R = window.IQR;
  if (!Q || !R) return;
  var S = Q.state;
  if (!Array.isArray(S.bundles)) S.bundles = [];
  if (!Array.isArray(S.premortems)) S.premortems = [];
  if (!Array.isArray(S.weekly)) S.weekly = [];
  Q.save();

  var FLOW = null;
  var breathTimer = null;
  function stopBreath() { if (breathTimer) { clearTimeout(breathTimer); breathTimer = null; } }
  var origClose = Q.closeSheet;
  Q.closeSheet = function () { stopBreath(); FLOW = null; origClose(); };

  function scr(title, inner) {
    return '<div class="grip"></div><h3>' + title + '</h3>' + inner;
  }
  function planned() { return S.tasks.filter(function (x) { return x.status === 'planned'; }); }
  function taskChips(ract, multi) {
    var ts = planned();
    if (!ts.length) return T('<div class="run-line">مفيش مهام مخططة النهاردة. ضيف مهمة من شاشة اليوم الأول.</div>','<div class="run-line">No tasks planned today. Add a task from the day screen first.</div>');
    return T('<div class="run-line">اختار ','<div class="run-line">Picked ') + (multi ? T('المهام المتشابهة','Similar tasks') : T('مهمة','task')) + ':</div>' + ts.map(function (x) {
      return '<button type="button" class="mini-row pick" data-ract="' + ract + '" data-id="' + x.id + '" data-m="' + x.mins + '">' +
        Q.esc(x.title) + ' <span class="mini-m">' + Q.dur(x.mins) + '</span></button>';
    }).join('');
  }

  /* ---------- شاشات ---------- */
  var RENDER = {
    breath: function () {
      return scr(T('🫁 تنفس مربع موجَّه','🫁 Guided box breathing'),
        T('<p class="sub">شهيق ٤ ثواني · حبس ٤ · زفير ٤ · حبس ٤. الدايرة بتكبر مع الشهيق وبتصغّر مع الزفير.</p>','<p class="sub">Inhale 4 seconds · hold 4 · exhale 4 · hold 4. The circle grows on the inhale and shrinks on the exhale.</p>') +
        '<div class="br-stage"><div class="br-circle" id="br-c"></div>' +
        T('<div class="br-phase" id="br-p">جاهز؟</div><div class="br-count" id="br-n">٦ جولات</div></div>','<div class="br-phase" id="br-p">Ready?</div><div class="br-count" id="br-n">6 rounds</div></div>') +
        T('<button class="cta" type="button" data-ract="br-start">ابدأ</button> ','<button class="cta" type="button" data-ract="br-start">Start</button> ') +
        T('<button class="cta ghost" type="button" data-ract="close">إلغاء</button>','<button class="cta ghost" type="button" data-ract="close">Cancel</button>'));
    },
    flow: function () {
      var d = FLOW.data;
      var checks = [T('التحدي أعلى درجة من مستوى راحتك','Challenge one notch above your comfort level'), T('كل مصادر المقاطعة متقفلة','All sources of interruption shut off'), T('الموبايل بعيد','Phone away')];
      return scr(T('🌀 تجهيز جلسة التدفق','🌀 Flow-session setup'),
        T('<div class="field"><div class="field-label">هدف الجلسة في جملة واحدة</div>','<div class="field"><div class="field-label">Session goal in one sentence</div>') +
        '<input type="text" id="fl-goal" value="' + Q.esc(d.goal || '') + T('" placeholder="مثال: أخلص تقرير المبيعات" autocomplete="off"></div>','" placeholder="Example: finish the sales report" autocomplete="off"></div>') +
        '<div class="check-list">' + checks.map(function (s, i) {
          return '<button type="button" class="check-row' + (d['c' + i] ? ' is-done' : '') + '" data-ract="fl-chk" data-i="' + i + '"><span class="box"></span>' + s + '</button>';
        }).join('') + '</div>' +
        T('<button class="cta" type="button" data-ract="fl-start">ابدأ جلسة عميقة ٩٠ دقيقة</button>','<button class="cta" type="button" data-ract="fl-start">Start a 90-minute deep session</button>'));
    },
    shutdown: function () {
      var st = FLOW.step;
      if (st === 0) {
        var done = S.tasks.filter(function (x) { return x.status === 'done'; });
        var left = planned();
        return scr(T('🔒 طقس قفل اليوم — ١ من ٣','🔒 Shutdown ritual — 1 of 3'),
          T('<p class="sub">راجع يومك من غير جلد: خلصت ','<p class="sub">Review your day without self-blame: done ') + Q.ar(done.length) + T(' مهمة',' task(s)') +
          (left.length ? T('، وفاضل ',', and ') + Q.ar(left.length) + T(' بيتأجلوا لبكرة لوحدهم',' that will roll to tomorrow on their own') : '') + '.</p>' +
          T('<button class="cta" type="button" data-ract="sd-next">راجعت يومي ✓</button>','<button class="cta" type="button" data-ract="sd-next">Reviewed my day ✓</button>'));
      }
      if (st === 1) {
        return scr(T('🔒 طقس قفل اليوم — ٢ من ٣','🔒 Shutdown ritual — 2 of 3'),
          T('<div class="field"><div class="field-label">أهم حاجة تعملها بكرة؟</div>','<div class="field"><div class="field-label">The most important thing to do tomorrow?</div>') +
          T('<input type="text" id="sd-note" placeholder="اكتبها عشان دماغك تسيبها" autocomplete="off"></div>','<input type="text" id="sd-note" placeholder="Write it so your brain lets it go" autocomplete="off"></div>') +
          T('<button class="cta" type="button" data-ract="sd-next2">كتبتها ✓</button>','<button class="cta" type="button" data-ract="sd-next2">Wrote it ✓</button>'));
      }
      return scr(T('🔒 طقس قفل اليوم — ٣ من ٣','🔒 Shutdown ritual — 3 of 3'),
        T('<p class="sub">خد نفس عميق. الشغل اتقفل، وبكرة ليها خطة.</p>','<p class="sub">Take a deep breath. Work is shut down, and tomorrow has a plan.</p>') +
        T('<button class="cta" type="button" data-ract="sd-done">اقفلت اليوم 🔒</button>','<button class="cta" type="button" data-ract="sd-done">Day shut down 🔒</button>'));
    },
    braindump: function () {
      return scr(T('🧠 تفريغ الدماغ','🧠 Brain dump'),
        T('<p class="sub">اكتب كل حاجة شاغلاك، كل واحدة في سطر، من غير ترتيب ومن غير تفكير.</p>','<p class="sub">Write everything on your mind, one per line, no order, no thinking.</p>') +
        T('<div class="field"><textarea id="bd-text" rows="7" placeholder="مثال:&#10;أرد على ماما&#10;فاتورة النت&#10;فكرة لمشروع"></textarea></div>','<div class="field"><textarea id="bd-text" rows="7" placeholder="Example:&#10;Reply to mom&#10;Internet bill&#10;Project idea"></textarea></div>') +
        T('<button class="cta" type="button" data-ract="bd-go">فرّغ كل حاجة 📥</button>','<button class="cta" type="button" data-ract="bd-go">Dump everything 📥</button>'));
    },
    weekly: function () {
      var hist = S.weekly.slice(-4).reverse().map(function (w) {
        var d = new Date(w.ts);
        return '<div class="mini-row"><span class="mini-t">' + Q.ar(d.getDate() + '/' + (d.getMonth() + 1)) + ' — ' + Q.esc(w.win) + '</span></div>';
      }).join('');
      return scr(T('📆 مراجعة الأسبوع','📆 Weekly review'),
        T('<div class="field"><div class="field-label">إيه اللي نجح الأسبوع ده؟</div><input type="text" id="wk-win" autocomplete="off"></div>','<div class="field"><div class="field-label">What worked this week?</div><input type="text" id="wk-win" autocomplete="off"></div>') +
        T('<div class="field"><div class="field-label">إيه اللي وقفك؟</div><input type="text" id="wk-stuck" autocomplete="off"></div>','<div class="field"><div class="field-label">What got in your way?</div><input type="text" id="wk-stuck" autocomplete="off"></div>') +
        T('<div class="field"><div class="field-label">أولوية الأسبوع الجاي؟</div><input type="text" id="wk-next" autocomplete="off"></div>','<div class="field"><div class="field-label">Next week\'s priority?</div><input type="text" id="wk-next" autocomplete="off"></div>') +
        T('<button class="cta" type="button" data-ract="wk-save">سجّل المراجعة ✓</button>','<button class="cta" type="button" data-ract="wk-save">Log the review ✓</button>') +
        (hist ? T('<div class="run-title" style="margin-top:14px">مراجعاتك الأخيرة</div>','<div class="run-title" style="margin-top:14px">Your recent reviews</div>') + hist : ''));
    },
    premortem: function () {
      var hist = S.premortems.slice(-3).reverse().map(function (p) {
        return '<div class="mini-row"><span class="mini-t">🔮 ' + Q.esc(p.goal) + '</span></div>';
      }).join('');
      return scr(T('🔮 التفكير قبل الفشل','🔮 Pre-mortem'),
        T('<div class="field"><div class="field-label">الهدف أو المشروع</div><input type="text" id="pm-goal" autocomplete="off"></div>','<div class="field"><div class="field-label">The goal or project</div><input type="text" id="pm-goal" autocomplete="off"></div>') +
        T('<div class="field"><div class="field-label">تخيل إنه فشل بعد شهر. ليه؟ (كل سبب في سطر)</div><textarea id="pm-risks" rows="4"></textarea></div>','<div class="field"><div class="field-label">Imagine it failed in a month. Why? (one reason per line)</div><textarea id="pm-risks" rows="4"></textarea></div>') +
        T('<div class="field"><div class="field-label">هتعمل إيه عشان تمنع الأسباب دي؟</div><textarea id="pm-plan" rows="3"></textarea></div>','<div class="field"><div class="field-label">What will you do to prevent those reasons?</div><textarea id="pm-plan" rows="3"></textarea></div>') +
        T('<button class="cta" type="button" data-ract="pm-save">سجّل التحليل ✓</button>','<button class="cta" type="button" data-ract="pm-save">Log the analysis ✓</button>') +
        (hist ? T('<div class="run-title" style="margin-top:14px">تحليلاتك</div>','<div class="run-title" style="margin-top:14px">Your analyses</div>') + hist : ''));
    },
    bundling: function () {
      var list = S.bundles.map(function (b) {
        var doneToday = b.last && new Date(b.last).toDateString() === new Date().toDateString();
        return '<div class="mini-row"><span class="mini-t">🎧 ' + Q.esc(b.dull) + ' + ' + Q.esc(b.fun) + '</span>' +
          '<button class="d-btn' + (doneToday ? ' is-done' : '') + '" type="button" data-ract="bn-done" data-id="' + b.id + '">' + (doneToday ? '✓' : T('تمت','Done')) + '</button>' +
          '<button class="cap-x" type="button" data-ract="bn-del" data-id="' + b.id + '">✕</button></div>';
      }).join('');
      return scr(T('🎧 ربط الممتع بالممل','🎧 Pair fun with boring'),
        T('<div class="field"><div class="field-label">الحاجة المملة اللي محتاجة دفعة</div><input type="text" id="bn-dull" placeholder="مثال: تنضيف الأوضة" autocomplete="off"></div>','<div class="field"><div class="field-label">The boring thing that needs a push</div><input type="text" id="bn-dull" placeholder="Example: cleaning the room" autocomplete="off"></div>') +
        T('<div class="field"><div class="field-label">الحاجة الممتعة اللي هتتحجز ليها</div><input type="text" id="bn-fun" placeholder="مثال: بودكاستي المفضل" autocomplete="off"></div>','<div class="field"><div class="field-label">The fun thing reserved for it</div><input type="text" id="bn-fun" placeholder="Example: my favorite podcast" autocomplete="off"></div>') +
        T('<button class="cta" type="button" data-ract="bn-add">اربطهم ✓</button>','<button class="cta" type="button" data-ract="bn-add">Pair them ✓</button>') +
        (list ? T('<div class="run-title" style="margin-top:14px">روابطك</div>','<div class="run-title" style="margin-top:14px">Your pairings</div>') + list : ''));
    },
    singletask: function () {
      return scr(T('🎯 مهمة واحدة في المرة','🎯 One task at a time'),
        T('<p class="sub">اختار مهمة واحدة بس. هنبدأ بومودورو عليها وباسل وذ أس هيشغّلها.</p>','<p class="sub">Pick just one task. We\'ll start a pomodoro on it and Basel will run it.</p>') +
        taskChips('sg-pick', false));
    },
    batching: function () {
      return scr(T('📦 بلوك تجميع','📦 Batch block'),
        T('<p class="sub">اختار المهام الصغيرة المتشابهة، وهنعملها كلها في بلوك واحد بمؤقت.</p>','<p class="sub">Pick the small similar tasks and we\'ll do them all in one timed block.</p>') +
        taskChips('bt-tog', true) +
        T('<button class="cta" type="button" data-ract="bt-go" style="margin-top:12px">ابدأ البلوك ⏱</button>','<button class="cta" type="button" data-ract="bt-go" style="margin-top:12px">Start the block ⏱</button>'));
    },
    parkinson: function () {
      return scr(T('🗜 تحدي نص الوقت','🗜 Half-time challenge'),
        T('<p class="sub">اختار مهمة، وهنضبط مؤقت على نص وقتها المتوقع. الشغل بيتمدد على قد الوقت اللي بتديهوله.</p>','<p class="sub">Pick a task and we\'ll set a timer to half its expected time. Work expands to fill the time you give it.</p>') +
        taskChips('pk-pick', false));
    }
  };

  function openFlow(name) {
    FLOW = { name: name, step: 0, data: {} };
    Q.openSheet(RENDER[name]());
  }
  function rerender() { if (FLOW) Q.openSheet(RENDER[FLOW.name]()); }

  /* ---------- التنفس ---------- */
  var BR_SEQ = [[T('خذ نفس…','Breathe in...'), 'grow'], [T('احبس','Hold'), 'hold'], [T('طلّع نفس…','Breathe out...'), 'shrink'], [T('احبس','Hold'), 'hold2']];
  function breathStep(cycle, ph) {
    var c = document.getElementById('br-c');
    if (!c) { stopBreath(); return; }
    var p = document.getElementById('br-p'), n = document.getElementById('br-n');
    if (cycle > 6) {
      c.className = 'br-circle';
      p.textContent = T('خلصت 🎉','Done 🎉');
      n.textContent = T('٦ جولات كاملة','6 full rounds');
      Q.logTech('breath', T('٦ جولات تنفس مربع','6 rounds of box breathing'));
      var st = R.techStreak('breath');
      Q.toast(T('هدوء تمام 🫁','Total calm 🫁') + (st >= 2 ? T(' سلسلة ',' streak of ') + Q.ar(st) + T(' يوم',' day(s)') : ''));
      return;
    }
    p.textContent = BR_SEQ[ph][0];
    n.textContent = T('جولة ','Round ') + Q.ar(cycle) + T(' من ٦',' of 6');
    c.className = 'br-circle ' + BR_SEQ[ph][1];
    ph++;
    if (ph >= 4) { ph = 0; cycle++; }
    breathTimer = setTimeout(function () { breathStep(cycle, ph); }, 4000);
  }

  /* ---------- الأحداث ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-ract]');
    if (!el) return;
    var a = el.getAttribute('data-ract');
    var id = el.getAttribute('data-id');

    var ALIAS = { 'go-single': 'singletask', 'go-batch': 'batching', 'go-park': 'parkinson' };
    var flowname = ALIAS[a] || a.slice(3);
    if (a.indexOf('go-') === 0 && RENDER[flowname]) { openFlow(flowname); return; }
    if (a === 'close') { Q.closeSheet(); return; }

    if (a === 'br-start') { stopBreath(); breathStep(1, 0); }
    else if (a === 'fl-chk') {
      var i = el.getAttribute('data-i');
      var g = document.getElementById('fl-goal');
      if (g) FLOW.data.goal = g.value;
      FLOW.data['c' + i] = !FLOW.data['c' + i];
      rerender();
    } else if (a === 'fl-start') {
      var g2 = document.getElementById('fl-goal');
      var goal = g2 ? g2.value.trim() : (FLOW.data.goal || '');
      if (!goal) { Q.toast(T('اكتب هدف الجلسة الأول','Write the session goal first')); return; }
      if (!(FLOW.data.c0 && FLOW.data.c1 && FLOW.data.c2)) { Q.toast(T('كمّل شروط التدفق التلاتة','Complete the three flow conditions')); return; }
      R.goTimer();
      if (window.IQT) window.IQT.startPreset('deep', null, goal, 'flow');
    } else if (a === 'sd-next') { FLOW.step = 1; rerender(); }
    else if (a === 'sd-next2') {
      var nt = document.getElementById('sd-note');
      FLOW.data.note = nt ? nt.value.trim() : '';
      FLOW.step = 2; rerender();
    } else if (a === 'sd-done') {
      Q.logTech('shutdown', FLOW.data.note ? T('بكرة: ','Tomorrow: ') + FLOW.data.note : T('قفل يوم','day shutdown'));
      var st2 = R.techStreak('shutdown');
      Q.openSheet(scr(T('🔒 اليوم اتقفل','🔒 Day shut down'),
        T('<p class="sub">نمت وأنت عارف إن بكرة مظبوط.</p>','<p class="sub">Sleep knowing tomorrow is set.</p>') +
        R.histLine('shutdown') +
        (st2 >= 2 ? T('<div class="run-line">🔥 قفلت ','<div class="run-line">🔥 Shut down ') + Q.ar(st2) + T(' أيام ورا بعض</div>',' days in a row</div>') : '') +
        T('<button class="cta" type="button" data-ract="close">تصبح على خير 🌙</button>','<button class="cta" type="button" data-ract="close">Good night 🌙</button>')));
    } else if (a === 'bd-go') {
      var tx = document.getElementById('bd-text');
      var lines = tx ? tx.value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean) : [];
      if (!lines.length) { Q.toast(T('اكتب ولو حاجة واحدة','Write at least one thing')); return; }
      lines.forEach(function (t) { S.capture.push({ id: Q.uid(), text: t, at: Date.now() }); });
      Q.save(); Q.logTech('braindump', Q.ar(lines.length) + T(' حاجة اتفريغت',' item(s) dumped'));
      Q.openSheet(scr(T('🧠 دماغك اتفريغت','🧠 Brain dumped'),
        T('<p class="sub">نزلنا ','<p class="sub">We moved ') + Q.ar(lines.length) + T(' حاجة في صندوق الالتقاط. نام، وعالجها بكرة بمزاج.</p>',' item(s) in the capture box. Sleep, and deal with them tomorrow at your pace.</p>') +
        T('<button class="cta" type="button" data-ract="bd-cap">افتح صندوق الالتقاط</button> ','<button class="cta" type="button" data-ract="bd-cap">Open the capture box</button> ') +
        T('<button class="cta ghost" type="button" data-ract="close">تم</button>','<button class="cta ghost" type="button" data-ract="close">Done</button>')));
    } else if (a === 'bd-cap') {
      Q.closeSheet(); S.view = 'capture'; Q.save(); Q.render();
    } else if (a === 'wk-save') {
      var win = document.getElementById('wk-win'), stuck = document.getElementById('wk-stuck'), nx = document.getElementById('wk-next');
      if (!win.value.trim()) { Q.toast(T('اكتب ولو نجاح صغير','Write at least one small win')); return; }
      S.weekly.push({ ts: Date.now(), win: win.value.trim(), stuck: stuck.value.trim(), next: nx.value.trim() });
      Q.save(); Q.logTech('weekly', win.value.trim());
      Q.toast(T('المراجعة اتسجلت 📆','Review logged 📆')); rerender();
    } else if (a === 'pm-save') {
      var goal = document.getElementById('pm-goal'), risks = document.getElementById('pm-risks'), plan = document.getElementById('pm-plan');
      if (!goal.value.trim()) { Q.toast(T('اكتب الهدف الأول','Write the goal first')); return; }
      var rlist = risks.value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
      S.premortems.push({ ts: Date.now(), goal: goal.value.trim(), risks: rlist, plan: plan.value.trim() });
      Q.save(); Q.logTech('premortem', goal.value.trim() + ' — ' + Q.ar(rlist.length) + T(' خطر',' risk(s)'));
      Q.toast(T('التحليل اتسجل 🔮','Analysis logged 🔮')); rerender();
    } else if (a === 'bn-add') {
      var dull = document.getElementById('bn-dull'), fun = document.getElementById('bn-fun');
      if (!dull.value.trim() || !fun.value.trim()) { Q.toast(T('اكتب الحاجتين','Write both things')); return; }
      S.bundles.push({ id: Q.uid(), dull: dull.value.trim(), fun: fun.value.trim(), last: 0 });
      Q.save(); rerender();
    } else if (a === 'bn-done') {
      S.bundles.forEach(function (b) { if (b.id === id) { b.last = Date.now(); Q.logTech('bundling', b.dull + ' + ' + b.fun); } });
      Q.save(); Q.toast(T('استمتعت وخلصت 🎧','Enjoyed and done 🎧')); rerender();
    } else if (a === 'bn-del') {
      S.bundles = S.bundles.filter(function (b) { return b.id !== id; });
      Q.save(); rerender();
    } else if (a === 'sg-pick') {
      var t = S.tasks.filter(function (x) { return x.id === id; })[0];
      if (!t) return;
      S.running = { id: id, at: Date.now() };
      Q.save(); R.goTimer();
      if (window.IQT) window.IQT.startPreset('pomodoro', null, t.title, 'singletask');
    } else if (a === 'bt-tog') { el.classList.toggle('is-on'); }
    else if (a === 'bt-go') {
      var sel = Array.prototype.slice.call(document.querySelectorAll('[data-ract="bt-tog"].is-on'));
      if (!sel.length) { Q.toast(T('اختار مهمة على الأقل','Pick at least one task')); return; }
      var total = sel.reduce(function (s, b) { return s + (+b.getAttribute('data-m') || 15); }, 0);
      R.goTimer();
      if (window.IQT) window.IQT.startPreset('batch', total, Q.ar(sel.length) + T(' مهام متشابهة',' similar tasks'), 'batching');
    } else if (a === 'pk-pick') {
      var t2 = S.tasks.filter(function (x) { return x.id === id; })[0];
      if (!t2) return;
      R.goTimer();
      if (window.IQT) window.IQT.startPreset('parkinson', Math.max(5, Math.ceil(t2.mins / 2)), t2.title, 'parkinson');
    }
  });
})();
