/* باسل وذ أس — وضع التركيز + قفلة اليوم + تقرير الأسبوع (كلها على الجهاز) */
(function () {
  'use strict';
  var Q = window.IQAA;
  if (!Q || !window.IQT || !window.IQT.views) return;
  var S = Q.state;
  if (!Array.isArray(S.focusLog)) S.focusLog = [];
  if (!Array.isArray(S.reviews)) S.reviews = [];
  if (!Array.isArray(S.doneLog)) S.doneLog = [];
  if (typeof S.focusRun === 'undefined') S.focusRun = null;
  Q.save();

  function dayKeyOf(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function last7Keys() {
    var keys = [];
    for (var i = 6; i >= 0; i--) {
      var d = new Date(); d.setDate(d.getDate() - i);
      keys.push(dayKeyOf(d.getTime()));
    }
    return keys;
  }
  function head2(title, sub) {
    return '<div class="top"><div><div class="brand" style="font-size:22px">' + title + '</div>' +
      (sub ? '<div class="brand-sub">' + sub + '</div>' : '') + '</div>' +
      T('<button class="icon-btn" type="button" data-lact="tab" data-v="day" aria-label="رجوع">→</button>', '<button class="icon-btn" type="button" data-lact="tab" data-v="day" aria-label="Back">←</button>') + I18N.toggleBtn() + '</div>';
  }
  function beep() {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      var ctx = beep.ctx || (beep.ctx = new Ctx());
      [0, 0.2, 0.4].forEach(function (d) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = 660; o.type = 'sine';
        g.gain.setValueAtTime(0.001, ctx.currentTime + d);
        g.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + d + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + d + 0.18);
        o.connect(g); g.connect(ctx.destination);
        o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + 0.2);
      });
    } catch (e) {}
  }

  /* ================= وضع التركيز ================= */
  var selMins = 25;
  var fTick = null;
  var wakeLock = null;

  function focusDays() {
    var days = {};
    S.focusLog.forEach(function (e) { if (e.done) days[dayKeyOf(e.ts)] = 1; });
    return days;
  }
  function focusStreak() {
    var days = focusDays();
    var n = 0, d = new Date();
    if (!days[dayKeyOf(d.getTime())]) d.setDate(d.getDate() - 1);
    for (;;) { if (days[dayKeyOf(d.getTime())]) { n++; d.setDate(d.getDate() - 1); } else break; }
    return n;
  }
  function focusMinToday() {
    var k = Q.todayKey();
    return S.focusLog.reduce(function (s, e) { return s + (dayKeyOf(e.ts) === k ? e.mins : 0); }, 0);
  }

  function focusView() {
    var st = focusStreak();
    var h = head2(T('وضع التركيز', 'Focus mode'), T('شاشة كاملة فيها المؤقت بس. مفيش أي حاجة تشتتك.', 'A full screen with just the timer. Nothing to distract you.'));
    h += '<div class="card" style="margin-top:14px;text-align:center">' +
      '<div class="streak-ic" data-bi="flame"></div>' +
      '<div style="font-size:22px;font-weight:800;color:var(--gold2)">' + Q.ar(st) + ' ' + T('يوم ورا بعض', st === 1 ? 'day in a row' : 'days in a row') + '</div>' +
      '<div class="d-meta" style="margin-top:4px">' + T('السلسلة بتكبر كل يوم تكمل فيه جلسة تركيز للآخر.', 'The streak grows every day you finish a full session.') + '</div>' +
      (focusMinToday() ? '<div class="d-meta" style="margin-top:6px;color:var(--gold2)">' + T('النهاردة: ', 'Today: ') + Q.dur(focusMinToday()) + T(' تركيز', ' of focus') + '</div>' : '') +
      '</div>';
    h += T('<div class="field" style="margin-top:18px"><div class="field-label">هتركز قد إيه؟</div><div class="chips">', '<div class="field" style="margin-top:18px"><div class="field-label">How long will you focus?</div><div class="chips">') +
      [15, 25, 45, 60, 90].map(function (m) {
        return '<button type="button" class="chip' + (m === selMins ? ' is-on' : '') + '" data-pact="fdur" data-m="' + m + '">' + Q.dur(m) + '</button>';
      }).join('') + '</div></div>';
    h += T('<div class="field"><div class="field-label">هتركز على إيه؟ (اختياري)</div><input type="text" id="f-task" placeholder="مثال: أذاكر شابتر" autocomplete="off"></div>', '<div class="field"><div class="field-label">Focus on what? (optional)</div><input type="text" id="f-task" placeholder="e.g. study one chapter" autocomplete="off"></div>');
    h += T('<button class="cta" type="button" data-pact="fstart">ادخل وضع التركيز</button>', '<button class="cta" type="button" data-pact="fstart">Enter focus mode</button>');
    h += T('<div class="lib-note">الشاشة هتقفل على المؤقت بس. لو قفلت التطبيق ورجعته، المؤقت بيكمّل من مكانه.</div>', '<div class="lib-note">The screen locks onto the timer only. If you close the app and come back, the timer picks up where it was.</div>');
    return h;
  }

  function fLeft() {
    var r = S.focusRun;
    if (!r) return 0;
    if (r.paused) return r.left;
    return Math.max(0, Math.round((r.endsAt - Date.now()) / 1000));
  }
  function fFmt(sec) {
    var m = Math.floor(sec / 60), s = sec % 60;
    return Q.ar((m < 10 ? '0' : '') + m) + ':' + Q.ar((s < 10 ? '0' : '') + s);
  }
  function paintFocus() {
    var el = document.getElementById('f-clock');
    if (!el || !S.focusRun) return;
    el.textContent = fFmt(fLeft());
    var btn = document.getElementById('f-pause');
    if (btn) btn.textContent = S.focusRun.paused ? T('كمّل', 'Resume') : T('وقفة', 'Pause');
  }
  function lockOn() {
    try {
      if (navigator.wakeLock && navigator.wakeLock.request) {
        navigator.wakeLock.request('screen').then(function (w) { wakeLock = w; }).catch(function () {});
      }
    } catch (e) {}
  }
  function lockOff() {
    try { if (wakeLock) wakeLock.release(); } catch (e) {}
    wakeLock = null;
  }
  function openFocusOverlay() {
    if (!S.focusRun || document.getElementById('focus-overlay')) return;
    var o = document.createElement('div');
    o.className = 'focus-overlay';
    o.id = 'focus-overlay';
    o.innerHTML =
      '<div class="f-task">' + Q.esc(S.focusRun.task || T('جلسة تركيز', 'Focus session')) + '</div>' +
      '<div class="f-clock" id="f-clock">' + fFmt(fLeft()) + '</div>' +
      '<div class="f-sub">' + T('مفيش حاجة هنا غير المهمة', 'Nothing here but the task') + '</div>' +
      '<div class="f-btns">' +
        '<button class="cta" type="button" id="f-pause" data-pact="fpause">' + (S.focusRun.paused ? T('كمّل', 'Resume') : T('وقفة', 'Pause')) + '</button>' +
        '<button class="cta ghost" type="button" data-pact="fend">' + T('أنهي بدري', 'End early') + '</button>' +
      '</div>' +
      '<div class="f-hint">' + T('لو خرجت من التطبيق، المؤقت شغال في الخلفية. ارجع وهتلاقيه.', 'If you leave the app, the timer keeps running in the background. It will be here when you return.') + '</div>';
    document.body.appendChild(o);
    lockOn();
    paintFocus();
  }
  function closeFocusOverlay() {
    var o = document.getElementById('focus-overlay');
    if (o) o.remove();
    lockOff();
  }
  function logFocus(mins, done) {
    S.focusLog.push({ mins: mins, ts: Date.now(), done: !!done });
    if (S.focusLog.length > 500) S.focusLog = S.focusLog.slice(-500);
    Q.save();
  }
  function completeFocus(silent) {
    var r = S.focusRun;
    if (!r) return;
    logFocus(r.mins, true);
    S.focusRun = null;
    Q.save();
    closeFocusOverlay();
    if (!silent) {
      beep();
      Q.toast(T('جلسة تركيز كاملة 🎯 السلسلة بتكبر', 'Full focus session done 🎯 The streak grows'));
    }
    if (Q.state.view === 'focus') Q.render();
  }
  function tickFocus() {
    if (!S.focusRun || S.focusRun.paused) return;
    if (fLeft() <= 0) { completeFocus(false); return; }
    paintFocus();
  }
  if (!fTick) fTick = setInterval(tickFocus, 500);

  // استكمال جلسة كانت شغالة قبل قفل التطبيق
  if (S.focusRun && !S.focusRun.paused) {
    if (fLeft() <= 0) completeFocus(true);
    else if (S.setup) openFocusOverlay();
  } else if (S.focusRun && S.focusRun.paused && S.setup) {
    openFocusOverlay();
  }

  /* ================= قفلة اليوم ================= */
  function reviewToday() {
    var k = Q.todayKey();
    return S.reviews.filter(function (r) { return r.day === k; })[0] || null;
  }
  function doneToday() {
    var k = Q.todayKey();
    return S.doneLog.filter(function (e) { return dayKeyOf(e.ts) === k; });
  }

  var editingToday = false;
  function reviewView() {
    var existing = reviewToday();
    var dt = doneToday();
    var dtMin = dt.reduce(function (s, e) { return s + (e.mins || 0); }, 0);
    var h = head2(T('قفلة اليوم', 'Day shutdown'), T('٣ أسئلة سريعة تقفل يومك وتجهّز بكرة', '3 quick questions to close your day and set up tomorrow'));
    h += '<div class="card" style="margin-top:14px"><div class="d-meta">' +
      T('النهاردة خلصت: ', 'Done today: ') + Q.pl(dt.length, 'مهمة واحدة', 'مهمتين', 'مهام', 'task', 'tasks') +
      (dt.length ? ' (' + Q.dur(dtMin) + ')' : '') +
      (focusMinToday() ? ' · ' + Q.dur(focusMinToday()) + T(' تركيز', ' of focus') : '') + '</div></div>';
    if (existing) {
      h += '<div class="rv-q"><div class="field-label">' + T('١ · أحسن حاجة عملتها النهاردة', '1 · The best thing you did today') + '</div><div class="rv-a">✅ ' + Q.esc(existing.a1 || '—') + '</div></div>';
      h += '<div class="rv-q"><div class="field-label">' + T('٢ · إيه اللي وقفك أو ماخلصتش', '2 · What got in your way or stayed undone') + '</div><div class="rv-a">🧱 ' + Q.esc(existing.a2 || '—') + '</div></div>';
      h += '<div class="rv-q"><div class="field-label">' + T('٣ · أهم حاجة لبكرة', '3 · The most important thing for tomorrow') + '</div><div class="rv-a">🎯 ' + Q.esc(existing.a3 || '—') + '</div></div>';
      h += T('<div class="empty" style="margin-top:14px">يومك اتقفل ✅ روح نام براحتك.</div>', '<div class="empty" style="margin-top:14px">Your day is closed ✅ Rest easy.</div>');
      h += T('<button class="cta ghost" type="button" data-pact="rvedit">عدّل إجاباتك</button>', '<button class="cta ghost" type="button" data-pact="rvedit">Edit your answers</button>');
    } else if (existing && editingToday) {
      h += T('<div class="field" style="margin-top:16px"><div class="field-label">١ · إيه أحسن حاجة عملتها النهاردة؟</div>', '<div class="field" style="margin-top:16px"><div class="field-label">1 · What is the best thing you did today?</div>') +
        '<input type="text" id="rv-1" value="' + Q.esc(existing.a1 || '') + '" autocomplete="off"></div>';
      h += T('<div class="field"><div class="field-label">٢ · إيه اللي وقفك أو ماخلصتش؟</div>', '<div class="field"><div class="field-label">2 · What got in your way or stayed undone?</div>') +
        '<input type="text" id="rv-2" value="' + Q.esc(existing.a2 || '') + '" autocomplete="off"></div>';
      h += T('<div class="field"><div class="field-label">٣ · إيه أهم حاجة لبكرة؟</div>', '<div class="field"><div class="field-label">3 · What is the most important thing for tomorrow?</div>') +
        '<input type="text" id="rv-3" value="' + Q.esc(existing.a3 || '') + '" autocomplete="off"></div>';
      h += T('<button class="cta" type="button" data-pact="rvsave">احفظ التعديل</button>', '<button class="cta" type="button" data-pact="rvsave">Save the edit</button>');
    } else {
      h += T('<div class="field" style="margin-top:16px"><div class="field-label">١ · إيه أحسن حاجة عملتها النهاردة؟</div><input type="text" id="rv-1" placeholder="حتى لو حاجة صغيرة" autocomplete="off"></div>', '<div class="field" style="margin-top:16px"><div class="field-label">1 · What is the best thing you did today?</div><input type="text" id="rv-1" placeholder="even something small" autocomplete="off"></div>');
      h += T('<div class="field"><div class="field-label">٢ · إيه اللي وقفك أو ماخلصتش؟</div><input type="text" id="rv-2" placeholder="من غير جلد ذات" autocomplete="off"></div>', '<div class="field"><div class="field-label">2 · What got in your way or stayed undone?</div><input type="text" id="rv-2" placeholder="no self-blame" autocomplete="off"></div>');
      h += T('<div class="field"><div class="field-label">٣ · إيه أهم حاجة لبكرة؟</div><input type="text" id="rv-3" placeholder="حاجة واحدة بس" autocomplete="off"></div>', '<div class="field"><div class="field-label">3 · What is the most important thing for tomorrow?</div><input type="text" id="rv-3" placeholder="just one thing" autocomplete="off"></div>');
      h += T('<button class="cta" type="button" data-pact="rvsave">اقفل يومي</button>', '<button class="cta" type="button" data-pact="rvsave">Close my day</button>');
      h += T('<div class="lib-note">الإجابة التالتة بتتحط تلقائي في قايمة «بكرة» على شاشة اليوم.</div>', '<div class="lib-note">The third answer goes automatically into your "Tomorrow" list on the day screen.</div>');
    }
    return h;
  }

  /* ================= تقرير الأسبوع ================= */
  function bucketOf(ts) {
    var hr = new Date(ts).getHours();
    if (hr >= 5 && hr < 12) return 0;
    if (hr >= 12 && hr < 17) return 1;
    if (hr >= 17 && hr < 23) return 2;
    return 3;
  }
  var BUCKETS = [T('الصبح', 'morning'), T('الضهر', 'afternoon'), T('بالليل', 'evening'), T('متأخر بالليل', 'late night')];

  function reportView() {
    var keys = last7Keys();
    var k0 = keys[0];
    var done7 = S.doneLog.filter(function (e) { return dayKeyOf(e.ts) >= k0; });
    var focus7 = S.focusLog.filter(function (e) { return dayKeyOf(e.ts) >= k0; });
    var doneMin = done7.reduce(function (s, e) { return s + (e.mins || 0); }, 0);
    var focusMin = focus7.reduce(function (s, e) { return s + e.mins; }, 0);
    var sessions = focus7.filter(function (e) { return e.done; }).length;

    var h = head2(T('تقرير الأسبوع', 'Weekly report'), T('آخر ٧ أيام، من جهازك مباشرة', 'The last 7 days, straight from your device'));

    h += '<div class="rep-grid">' +
      '<div class="rep-stat"><b>' + Q.ar(done7.length) + '</b><span>' + T('مهمة خلصت', 'tasks done') + '</span></div>' +
      '<div class="rep-stat"><b>' + Q.dur(doneMin) + '</b><span>' + T('شغل مكتمل', 'work done') + '</span></div>' +
      '<div class="rep-stat"><b>' + Q.ar(sessions) + '</b><span>' + T('جلسة تركيز كاملة', 'full focus sessions') + '</span></div>' +
      '</div>';
    h += '<div class="rep-grid" style="margin-top:8px">' +
      '<div class="rep-stat"><b>' + Q.dur(focusMin) + '</b><span>' + T('دقايق تركيز', 'focus minutes') + '</span></div>' +
      '<div class="rep-stat"><b><span class="bi-in" data-bi="flame"></span> ' + Q.ar(focusStreak()) + '</b><span>' + T('أيام تركيز ورا بعض', 'focus days in a row') + '</span></div>' +
      '</div>';

    // رسم بسيط: مهام كل يوم
    var perDay = keys.map(function (k) { return done7.filter(function (e) { return dayKeyOf(e.ts) === k; }).length; });
    var max = Math.max(1, Math.max.apply(null, perDay));
    h += T('<div class="section-title"><h2>مهام كل يوم</h2></div>', '<div class="section-title"><h2>Tasks per day</h2></div>');
    h += '<div class="card"><div class="rep-bars">';
    keys.forEach(function (k, i) {
      var wd = '';
      try {
        wd = new Intl.DateTimeFormat((window.I18N && I18N.lang === 'en') ? 'en' : 'ar-EG', { weekday: 'short' }).format(new Date(k + 'T12:00:00'));
      } catch (e) {}
      h += '<div class="rep-col"><div class="rep-bar" style="height:' + Math.round(perDay[i] / max * 68) + 'px" title="' + perDay[i] + '"></div><div class="rep-day">' + wd + '</div></div>';
    });
    h += '</div></div>';

    // أنسب ساعات
    var hist = [0, 0, 0, 0];
    done7.forEach(function (e) { hist[bucketOf(e.ts)]++; });
    focus7.forEach(function (e) { hist[bucketOf(e.ts)]++; });
    var best = 0;
    for (var i = 1; i < 4; i++) if (hist[i] > hist[best]) best = i;
    var totalEvents = hist[0] + hist[1] + hist[2] + hist[3];
    h += T('<div class="section-title"><h2>أنشط ساعاتك</h2></div>', '<div class="section-title"><h2>Your peak hours</h2></div>');
    if (!totalEvents) {
      h += T('<div class="empty">لسه مفيش بيانات كفاية. خلّص مهمة أو اعمل جلسة تركيز وهيظهر هنا إنت بتنتج أكتر إمتى.</div>', '<div class="empty">Not enough data yet. Finish a task or run a focus session and your peak time will show here.</div>');
    } else {
      h += '<div class="card"><div class="live-box" style="margin-top:0"><b>' + T('إنت بتنتج أكتر: ', 'You produce the most: ') + BUCKETS[best] + '</b><br>' +
        T('الصبح: ', 'Morning: ') + Q.ar(hist[0]) + ' · ' + T('الضهر: ', 'Afternoon: ') + Q.ar(hist[1]) + ' · ' + T('بالليل: ', 'Evening: ') + Q.ar(hist[2]) + ' · ' + T('متأخر: ', 'Late: ') + Q.ar(hist[3]) + '</div></div>';
    }

    // نصيحة واحدة
    var tip;
    if (!done7.length && !focus7.length) {
      tip = T('التقرير لسه فاضي. الأسبوع الجاي: خلّص مهمة واحدة كل يوم من التطبيق، وهتلاقي صورتك واضحة هنا.', 'The report is still empty. Next week: finish one task a day through the app, and your picture will be clear here.');
    } else if (!sessions) {
      tip = T('نصيحة الأسبوع الجاي: جرب وضع التركيز ولو ١٥ دقيقة في اليوم. السلسلة هتشدّك تكمل.', 'Next week\'s tip: try focus mode even for 15 minutes a day. The streak will pull you along.');
    } else if (best === 0) {
      tip = T('نصيحة الأسبوع الجاي: إنتاجيتك أعلى الصبح، فحط المهمة التقيلة أول حاجة بعد ما تصحى.', 'Next week\'s tip: your output peaks in the morning, so put the heavy task first after you wake up.');
    } else if (best === 3) {
      tip = T('نصيحة الأسبوع الجاي: إنتاجيتك متأخر بالليل. شد أهم مهمة ساعة أبكر كل يوم عشان النوم ميتضغطش.', 'Next week\'s tip: your output peaks late at night. Move the most important task one hour earlier each day so sleep does not get squeezed.');
    } else {
      tip = T('نصيحة الأسبوع الجاي: ثبّت قفلة اليوم كل ليلة. ٣ دقايق بيجهزوا بكرة من غير تفكير الصبح.', 'Next week\'s tip: make the day shutdown a nightly habit. 3 minutes set up tomorrow without morning deliberation.');
    }
    h += T('<div class="section-title"><h2>نصيحة للأسبوع الجاي</h2></div>', '<div class="section-title"><h2>One tip for next week</h2></div>');
    h += '<div class="card"><div class="run-line">' + tip + '</div></div>';

    h += T('<div class="lib-note">كل الأرقام دي من استخدامك للتطبيق على جهازك بس (مش بتتبعت لأي حد)، وبتبدأ تتجمع من أول ما تستخدم الميزات دي.</div>', '<div class="lib-note">All numbers come from your use of the app on your device only (nothing is sent anywhere), and they start accumulating once you use these features.</div>');
    return h;
  }

  /* ================= تسجيل الشاشات ================= */
  window.IQT.views.focus = focusView;
  window.IQT.views.review = reviewView;
  window.IQT.views.report = reportView;

  /* ================= الأحداث ================= */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-pact]');
    if (!el) return;
    var a = el.getAttribute('data-pact');

    if (a === 'fdur') {
      selMins = +el.getAttribute('data-m') || 25;
      Q.render();
    } else if (a === 'fstart') {
      var inp = document.getElementById('f-task');
      S.focusRun = {
        task: (inp && inp.value.trim()) || '',
        mins: selMins,
        endsAt: Date.now() + selMins * 60000,
        left: selMins * 60,
        paused: false
      };
      Q.save();
      openFocusOverlay();
    } else if (a === 'fpause') {
      var r = S.focusRun;
      if (!r) return;
      if (r.paused) {
        r.paused = false;
        r.endsAt = Date.now() + r.left * 1000;
      } else {
        r.left = fLeft();
        r.paused = true;
      }
      Q.save();
      paintFocus();
    } else if (a === 'fend') {
      var r2 = S.focusRun;
      if (!r2) return;
      var elapsed = Math.max(0, r2.mins * 60 - fLeft());
      var mins = Math.floor(elapsed / 60);
      S.focusRun = null;
      closeFocusOverlay();
      if (mins >= 1) {
        logFocus(mins, false);
        Q.toast(T('اتسجلت ', 'Logged ') + Q.dur(mins) + T(' تركيز. الجلسة مكملتش للآخر فمش هتتحسب في السلسلة.', ' of focus. The session did not run to the end, so it does not count toward the streak.'));
      } else {
        Q.save();
        Q.toast(T('اتلغت الجلسة، مفيش حاجة اتسجلت', 'Session cancelled, nothing logged'));
      }
      if (Q.state.view === 'focus') Q.render();
    } else if (a === 'rvsave') {
      var v1 = (document.getElementById('rv-1').value || '').trim();
      var v2 = (document.getElementById('rv-2').value || '').trim();
      var v3 = (document.getElementById('rv-3').value || '').trim();
      if (!v1 && !v2 && !v3) {
        Q.toast(T('جاوب على سؤال واحد على الأقل', 'Answer at least one question'));
        return;
      }
      var existing2 = reviewToday();
      if (existing2) {
        existing2.a1 = v1; existing2.a2 = v2; existing2.a3 = v3; existing2.ts = Date.now();
        editingToday = false;
        Q.save(); Q.render();
        Q.toast(T('اتعدّلت مراجعتك ✅', 'Your review is updated ✅'));
        return;
      }
      S.reviews.push({ day: Q.todayKey(), a1: v1, a2: v2, a3: v3, ts: Date.now() });
      if (S.reviews.length > 400) S.reviews = S.reviews.slice(-400);
      if (v3) {
        S.tasks.push({ id: Q.uid(), title: v3, weight: 'mid', mins: 30, status: 'deferred', createdAt: Date.now() });
      }
      Q.save(); Q.render();
      Q.toast(v3 ? T('يومك اتقفل ✅ وأهم حاجة لبكرة بقت في قايمة «بكرة»', 'Day closed ✅ and tomorrow\'s top thing is in your "Tomorrow" list') : T('يومك اتقفل ✅', 'Day closed ✅'));
    } else if (a === 'rvedit') {
      if (!reviewToday()) return;
      editingToday = true;
      Q.render();
    }
  });
})();
