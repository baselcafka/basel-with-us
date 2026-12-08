/* باسل وذ أس — الصوت والشات والمنبهات */
(function () {
  'use strict';
  var Q = window.IQAA, P = window.IQP, D = window.IQL_DATA;
  if (!Q || !P) return;
  var S = Q.state;
  if (!Array.isArray(S.alarms)) S.alarms = [];
  if (!Array.isArray(S.chat)) S.chat = [];
  if (!S.settings) S.settings = { keepAwake: false };
  Q.save();

  var AR = Q.ar, esc = Q.esc;
  function $(id) { return document.getElementById(id); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var DAYS = [T('الأحد','Sunday'), T('الاتنين','Monday'), T('التلات','Tuesday'), T('الأربع','Wednesday'), T('الخميس','Thursday'), T('الجمعة','Friday'), T('السبت','Saturday')];

  function fmtTime(ts) {
    var d = new Date(ts), h = d.getHours(), m = d.getMinutes();
    var ap = h >= 12 ? T('م','PM') : T('ص','AM'), h12 = h % 12 === 0 ? 12 : h % 12;
    return AR(h12) + ':' + AR(pad(m)) + ' ' + ap;
  }
  function fmtWhen(ts) {
    var now = new Date(), d = new Date(ts);
    var a = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    var b = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    var diff = Math.round((b - a) / 86400000), day;
    if (diff === 0) day = T('النهاردة','today'); else if (diff === 1) day = T('بكرة','tomorrow'); else if (diff === 2) day = T('بعد بكرة','the day after');
    else day = DAYS[d.getDay()] + ' ' + AR(d.getDate()) + '/' + AR(d.getMonth() + 1);
    return day + ' ' + fmtTime(ts);
  }

  /* ================= الصوت والرنين ================= */
  var actx = null, ringTimer = null, vibTimer = null, wake = null;
  function unlockAudio() {
    try {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      if (!actx) actx = new C();
      if (actx.state === 'suspended') actx.resume();
      var b = actx.createBuffer(1, 1, 22050), s = actx.createBufferSource();
      s.buffer = b; s.connect(actx.destination); s.start(0);
    } catch (e) {}
  }
  ['pointerdown', 'touchstart', 'keydown', 'click'].forEach(function (ev) {
    document.addEventListener(ev, unlockAudio, { passive: true });
  });
  function tone(freq, t0, dur, vol) {
    var o = actx.createOscillator(), g = actx.createGain();
    o.type = 'square'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(actx.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function ringBurst() {
    if (!actx) { unlockAudio(); }
    if (!actx) return;
    try {
      if (actx.state === 'suspended') actx.resume();
      var t = actx.currentTime + 0.02;
      [0, 0.28, 0.56, 0.84].forEach(function (d, i) { tone(i % 2 ? 1175 : 880, t + d, 0.22, 0.35); });
    } catch (e) {}
  }
  function startRinging() {
    stopRinging();
    ringBurst();
    ringTimer = setInterval(ringBurst, 1500);
    if (navigator.vibrate) {
      try { navigator.vibrate([500, 200, 500, 200, 800]); } catch (e) {}
      vibTimer = setInterval(function () { try { navigator.vibrate([500, 200, 500, 200, 800]); } catch (e) {} }, 2600);
    }
  }
  function stopRinging() {
    clearInterval(ringTimer); clearInterval(vibTimer); ringTimer = vibTimer = null;
    if (navigator.vibrate) { try { navigator.vibrate(0); } catch (e) {} }
  }

  /* wake lock */
  function setWake(on) {
    S.settings.keepAwake = !!on; Q.save();
    if (on) {
      if (!('wakeLock' in navigator)) return false;
      navigator.wakeLock.request('screen').then(function (l) { wake = l; l.addEventListener('release', function () { wake = null; }); }).catch(function () {});
      return true;
    }
    if (wake) { try { wake.release(); } catch (e) {} wake = null; }
    return true;
  }
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) {
      if (S.settings.keepAwake && !wake) setWake(true);
      checkAlarms();
    }
  });

  /* إشعارات */
  function notifState() { return ('Notification' in window) ? Notification.permission : 'unsupported'; }
  function askNotif() {
    if (!('Notification' in window) || Notification.permission !== 'default') return Promise.resolve(notifState());
    try {
      var r = Notification.requestPermission();
      return (r && r.then ? r : Promise.resolve(r)).then(function () { return notifState(); });
    } catch (e) { return Promise.resolve(notifState()); }
  }
  function showNote(a, late) {
    if (notifState() !== 'granted') return;
    var title = (a.type === 'alarm' ? '⏰ ' : '🔔 ') + a.title;
    var opts = { body: (late ? T('فاتك الميعاد: ','Missed: ') : '') + fmtWhen(a.at), tag: 'iqaa-' + a.id, renotify: true, requireInteraction: true,
      vibrate: [400, 150, 400, 150, 700], icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { id: a.id }, lang: I18N.lang, dir: I18N.lang === 'ar' ? 'rtl' : 'ltr' };
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
      navigator.serviceWorker.getRegistration().then(function (reg) {
        if (reg && reg.showNotification) reg.showNotification(title, opts); else new Notification(title, opts);
      }).catch(function () { try { new Notification(title, opts); } catch (e) {} });
    } else { try { new Notification(title, opts); } catch (e) {} }
  }
  // Notification Triggers: متاح بس لو المتصفح بيدعمه (غالبا لأ)
  function triggersSupported() {
    return !!(window.TimestampTrigger && 'showTrigger' in Notification.prototype);
  }
  function scheduleTrigger(a) {
    if (!triggersSupported() || notifState() !== 'granted') return;
    navigator.serviceWorker.getRegistration().then(function (reg) {
      if (!reg) return;
      reg.showNotification((a.type === 'alarm' ? '⏰ ' : '🔔 ') + a.title, {
        tag: 'iqaa-' + a.id, showTrigger: new window.TimestampTrigger(a.at), requireInteraction: true,
        vibrate: [400, 150, 400, 150, 700], icon: 'icons/icon-192.png', data: { id: a.id }, lang: I18N.lang, dir: I18N.lang === 'ar' ? 'rtl' : 'ltr' });
    }).catch(function () {});
  }
  function cancelTrigger(id) {
    if (!navigator.serviceWorker || !navigator.serviceWorker.getRegistration) return;
    navigator.serviceWorker.getRegistration().then(function (reg) {
      if (!reg || !reg.getNotifications) return;
      return reg.getNotifications({ tag: 'iqaa-' + id, includeTriggered: true }).then(function (l) { l.forEach(function (n) { n.close(); }); });
    }).catch(function () {});
  }

  /* ================= المنبهات ================= */
  var ringing = [];
  function addAlarm(o) {
    var a = { id: Q.uid(), title: o.title || T('تذكير','Reminder'), type: o.type || 'reminder', at: o.at, repeat: o.repeat || null, done: false };
    S.alarms.push(a);
    S.alarms.sort(function (x, y) { return x.at - y.at; });
    Q.save(); scheduleTrigger(a); refreshDock();
    return a;
  }
  function removeAlarm(id) {
    S.alarms = S.alarms.filter(function (a) { return a.id !== id; });
    ringing = ringing.filter(function (a) { return a.id !== id; });
    cancelTrigger(id); Q.save(); paintRing(); refreshDock();
  }
  function upcoming() { return S.alarms.filter(function (a) { return !a.done; }).sort(function (x, y) { return x.at - y.at; }); }

  function checkAlarms() {
    var now = Date.now(), changed = false;
    S.alarms.forEach(function (a) {
      if (a.done || a.ringing) return;
      if (a.at <= now) {
        var late = now - a.at > 90 * 1000;
        if (now - a.at > 12 * 3600 * 1000) { // قديم جدا: اعتبره فاتك بدون رنين
          a.done = true; a.missed = true; changed = true; return;
        }
        a.ringing = true; a.late = late; changed = true;
        ringing.push(a);
        if (document.hidden) showNote(a, late);
      }
    });
    if (changed) { Q.save(); paintRing(); if (ringing.length) startRinging(); }
  }
  function nextAfter(a) {
    var t = a.at, now = Date.now();
    while (t <= now) t += 86400000;
    return t;
  }
  function stopAlarm(id, snoozeMin) {
    var a = S.alarms.filter(function (x) { return x.id === id; })[0];
    ringing = ringing.filter(function (x) { return x.id !== id; });
    if (a) {
      a.ringing = false; a.late = false;
      if (snoozeMin) { a.at = Date.now() + snoozeMin * 60000; }
      else if (a.repeat === 'daily') { a.at = nextAfter(a); }
      else { a.done = true; }
      cancelTrigger(id);
      if (!a.done) scheduleTrigger(a);
    }
    Q.save();
    if (!ringing.length) stopRinging();
    paintRing(); refreshDock();
    if (document.getElementById('app') && document.querySelector('.al-wrap')) Q.render();
  }
  setInterval(checkAlarms, 1000);

  /* شاشة الرنين */
  var ringEl = document.createElement('div');
  ringEl.id = 'ring'; ringEl.className = 'ring';
  document.body.appendChild(ringEl);
  function paintRing() {
    if (!ringing.length) { ringEl.classList.remove('on'); ringEl.innerHTML = ''; document.title = T('باسل وذ أس — يومك على ٢٤ ساعة','Basel With Us — your day on a 24-hour dial'); return; }
    var a = ringing[0];
    ringEl.innerHTML = '<div class="ring-in">' +
      '<div class="ring-ic" data-bi="' + (a.type === 'alarm' ? 'alarm' : a.type === 'timer' ? 'timer' : 'bell') + '"></div>' +
      '<div class="ring-time">' + fmtTime(a.at) + '</div>' +
      '<div class="ring-title">' + esc(a.title) + '</div>' +
      (a.late ? T('<div class="ring-late">الميعاد فات وانت بعيد عن الموبايل</div>','<div class="ring-late">The time passed while you were away from the phone</div>') : '') +
      (ringing.length > 1 ? T('<div class="ring-more">وفيه ','<div class="ring-more">Plus ') + AR(ringing.length - 1) + T(' كمان</div>',' more</div>') : '') +
      '<button class="ring-btn ring-ok" type="button" data-vact="ring-ok" data-id="' + a.id + T('">تمام، وقّف</button>','">OK, stop</button>') +
      '<div class="ring-snz"><button class="ring-btn" type="button" data-vact="ring-snz" data-id="' + a.id + T('" data-m="5">غفوة ٥ دقايق</button>','" data-m="5">Snooze 5 minutes</button>') +
      '<button class="ring-btn" type="button" data-vact="ring-snz" data-id="' + a.id + T('" data-m="10">غفوة ١٠ دقايق</button></div></div>','" data-m="10">Snooze 10 minutes</button></div></div>');
    ringEl.classList.add('on');
    document.title = '⏰ ' + a.title;
  }

  /* ================= ICS: أضمن طريق لما التطبيق مقفول ================= */
  function icsDate(ts) {
    var d = new Date(ts);
    return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + 'T' + pad(d.getHours()) + pad(d.getMinutes()) + '00';
  }
  function icsEsc(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
  function buildICS(list) {
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Iqaa//AR', 'CALSCALE:GREGORIAN'];
    list.forEach(function (a) {
      L.push('BEGIN:VEVENT', 'UID:' + a.id + '@iqaa', 'DTSTAMP:' + icsDate(Date.now()), 'DTSTART:' + icsDate(a.at), 'DTEND:' + icsDate(a.at + 5 * 60000),
        'SUMMARY:' + icsEsc((a.type === 'alarm' ? '⏰ ' : '🔔 ') + a.title));
      if (a.repeat === 'daily') L.push('RRULE:FREQ=DAILY');
      L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc(a.title), 'TRIGGER:PT0S', 'END:VALARM',
        'BEGIN:VALARM', 'ACTION:AUDIO', 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return L.join('\r\n');
  }
  function shareICS(list, name) {
    var txt = buildICS(list);
    var file;
    try { file = new File([txt], name + '.ics', { type: 'text/calendar' }); } catch (e) { file = null; }
    function dl() {
      var blob = new Blob([txt], { type: 'text/calendar' });
      var u = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = u; a.download = name + '.ics'; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(u); a.remove(); }, 4000);
      Q.toast(T('افتح الملف ووافق يضيفه في التقويم','Open the file and accept adding it to the calendar'));
    }
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: T('باسل وذ أس','Basel With Us') }).catch(function () {});
    } else dl();
  }

  /* ================= تنفيذ الأوامر ================= */
  var undoMap = {};
  function weightAr(w) { return Q.WEIGHT[w].label; }

  function advise(n) {
    var map = [
      [/(مش قادر اركز|مشتت|تشتت|بشتت|مركز|can'?t focus|cannot focus|distracted|focus)/, ['pomodoro', 'deepwork', 'singletask'], T('تركيزك مشتت','Your focus is scattered')],
      [/(مضغوط|كتير اوي|متلخبط|مش عارف ابدا|مش عارف اعمل ايه|زحمه|overwhelmed|too much|swamped|don'?t know where to start)/, ['eisenhower', 'r135', 'braindump'], T('الدنيا زحمة عليك','It\'s a lot right now')],
      [/(بسوف|اسوف|تسويف|كسلان|كسل|مش قادر ابدا|اجل|procrastinat|lazy|can'?t start|putting off)/, ['p2', 'frog', 'zeigarnik'], T('صعب تبدأ','Hard to start')],
      [/(نايم|نوم|ارق|ساهر|سهر|مش بنام|صحيان|sleep|insomnia|awake at night)/, ['sleep', 'shutdown', 'braindump'], T('نومك محتاج ضبط','Your sleep needs fixing')],
      [/(تعبان|مرهق|مجهد|خايب|خمول|نعسان|tired|exhausted|no energy|low energy|sleepy)/, ['walk', 'nap', 'caffeine'], T('طاقتك واطية','Your energy is low')],
      [/(قلقان|متوتر|عصبي|ضغط عصبي|توتر|anxious|stressed|stress|nervous)/, ['breath', 'walk', 'braindump'], T('متوتر','Stressed')],
      [/(عاده|عادات|اواظب|استمر|اداوم|habit|consistent|stick to|routine)/, ['nevermiss', 'habitstack', 'bundling'], T('عايز تثبّت عادة','You want to build a habit')],
      [/(اذاكر|مذاكره|امتحان|احفظ|حفظ|study|studying|exam|memorize|revision)/, ['spacedrep', 'pomodoro', 'deepwork'], T('مذاكرة','Studying')]
    ];
    for (var i = 0; i < map.length; i++) {
      if (map[i][0].test(n)) {
        var picks = map[i][1].map(function (id) { return D.TECH.filter(function (t) { return t.id === id; })[0]; }).filter(Boolean);
        if (picks.length) return { why: map[i][2], picks: picks };
      }
    }
    return null;
  }

  function execute(text) {
    var r = P.parse(text, new Date());
    var res = { ok: true, msg: '', undo: null, open: null, picks: null };
    var n = P.norm(r.raw);
    function created(a, extra) {
      res.undo = function () { removeAlarm(a.id); };
      res.msg = (a.type === 'alarm' ? T('ظبطت المنبه','Alarm set') : a.type === 'timer' ? T('شغّلت العداد','Timer started') : T('تمام، هفكرك','OK, I\'ll remind you')) + ' «' + a.title + '» ' + fmtWhen(a.at) + (a.repeat ? T(' كل يوم',' daily') : '') + (extra || '');
    }
    if (r.intent === 'alarm') {
      var a = addAlarm({ title: r.title, type: r.type, at: r.at, repeat: r.repeat });
      created(a);
    } else if (r.intent === 'timer') {
      var a2 = addAlarm({ title: T('العداد خلص','Timer done'), type: 'timer', at: r.at });
      res.undo = function () { removeAlarm(a2.id); };
      res.msg = T('العداد شغّال: هيرن بعد ','Timer running: it will ring in ') + Q.dur(r.mins) + ' (' + fmtTime(r.at) + ')';
    } else if (r.intent === 'task') {
      var nt = { id: Q.uid(), title: r.title, weight: r.weight, mins: r.mins, status: 'planned', createdAt: Date.now() };
      S.tasks.push(nt);
      var al = null;
      if (r.at) al = addAlarm({ title: r.title, type: 'reminder', at: r.at });
      Q.save();
      res.undo = function () { S.tasks = S.tasks.filter(function (x) { return x.id !== nt.id; }); if (al) removeAlarm(al.id); Q.save(); Q.render(); };
      res.msg = T('سجّلت المهمة «','Logged the task «') + r.title + '» (' + weightAr(r.weight) + '، ' + Q.dur(r.mins) + T(') وحطيتها في خطة اليوم',') and added to today\'s plan') + (al ? T('، وفكّرتك ',', and reminded you ') + fmtWhen(al.at) : '');
      Q.render();
    } else if (r.intent === 'capture') {
      var c = { id: Q.uid(), text: r.title, at: Date.now() };
      if (!Array.isArray(S.capture)) S.capture = [];
      S.capture.push(c); Q.save();
      res.undo = function () { S.capture = S.capture.filter(function (x) { return x.id !== c.id; }); Q.save(); Q.render(); };
      res.msg = T('حطيتها في صندوق الالتقاط: «','Saved in the capture box: «') + r.title + '»';
    } else if (r.intent === 'done') {
      var h = P.norm(r.hint || '').trim();
      var t = S.tasks.filter(function (x) { return x.status !== 'done' && h && P.norm(x.title).indexOf(h) >= 0; })[0] ||
              S.tasks.filter(function (x) { return x.status !== 'done' && h && h.indexOf(P.norm(x.title)) >= 0; })[0];
      if (t) { var old = t.status; t.status = 'done'; Q.save(); Q.render(); res.undo = function () { t.status = old; Q.save(); Q.render(); }; res.msg = T('برافو. «','Well done. «') + t.title + T('» خلصت.','» is done.'); }
      else { res.ok = false; res.msg = T('ملقيتش مهمة بالاسم ده. قول اسمها زي ما هي في الخطة.','I couldn\'t find a task by that name. Say its name as it appears in the plan.'); }
    } else if (r.intent === 'list-alarms') {
      var up = upcoming();
      res.msg = up.length ? T('منبهاتك:\n','Your alarms:\n') + up.slice(0, 8).map(function (x) { return (x.type === 'alarm' ? '⏰ ' : '🔔 ') + x.title + ' — ' + fmtWhen(x.at); }).join('\n') : T('مفيش منبهات أو تذكيرات دلوقتي.','No alarms or reminders right now.');
      res.open = 'alarms';
    } else if (r.intent === 'list-tasks') {
      var pend = S.tasks.filter(function (x) { return x.status === 'planned'; });
      res.msg = pend.length ? T('فاضل النهاردة ','Left today: ') + Q.pl(pend.length, 'مهمة واحدة', 'مهمتين', 'مهام', 'task', 'tasks') + ':\n' + pend.map(function (x) { return '• ' + x.title; }).join('\n') : T('مفيش مهام فاضلة. يومك فاضي أو خلّصته.','No tasks left. Your day is empty or all done.');
    } else if (r.intent === 'clear-alarms') {
      var saved = S.alarms.slice();
      S.alarms = []; saved.forEach(function (x) { cancelTrigger(x.id); }); ringing = []; stopRinging(); paintRing(); Q.save(); refreshDock();
      res.undo = function () { S.alarms = saved; Q.save(); refreshDock(); };
      res.msg = T('مسحت كل المنبهات والتذكيرات (','Cleared all alarms and reminders (') + AR(saved.length) + ').';
    } else if (r.intent === 'cancel-alarm') {
      var up2 = upcoming(), hit = null;
      if (r.at) hit = up2.filter(function (x) { return Math.abs(x.at - r.at) < 90 * 1000 || (new Date(x.at).getHours() === new Date(r.at).getHours() && new Date(x.at).getMinutes() === new Date(r.at).getMinutes()); })[0];
      if (!hit && r.hint) { var hn = P.norm(r.hint).trim(); hit = up2.filter(function (x) { return hn && P.norm(x.title).indexOf(hn) >= 0; })[0]; }
      if (!hit && !r.hint && up2.length === 1) hit = up2[0];
      if (hit) { var cp = Object.assign({}, hit); removeAlarm(hit.id); res.undo = function () { S.alarms.push(cp); Q.save(); refreshDock(); }; res.msg = T('الغيت «','Cancelled «') + cp.title + '» ' + fmtWhen(cp.at); }
      else { res.ok = false; res.msg = T('مش عارف أنهي واحد. قول مثلا: الغي منبه الساعة ٧.','Not sure which one. Say e.g.: cancel the 7 am alarm.'); }
    } else if (r.intent === 'timer-preset') {
      if (window.IQT) { Q.state.view = 'timer'; Q.save(); Q.render(); window.IQT.startPreset(r.preset); }
      res.msg = T('بدأت المؤقت.','Timer started.');
    } else if (r.intent === 'need-time') {
      res.ok = false; res.msg = T('عايزني أفكرك إمتى؟ قول مثلا: «بعد ساعة» أو «الساعة ٥ العصر».','When should I remind you? Say e.g.: "in an hour" or "at 5 pm".');
    } else {
      var adv = advise(n);
      if (adv) { res.picks = adv.picks; res.msg = adv.why + T('. جرّب:','. Try:'); }
      else { res.ok = false; res.unknown = true; res.msg = T('ما فهمتش الأمر. جرّب: «فكرني أكلم أحمد الساعة ٥ العصر»، «صحيني بكرة ٧ ونص»، «سجل لي أذاكر ساعتين»، أو «بعد ١٠ دقايق فكرني بالغسالة».','I didn\'t get that command. Try: "remind me to call Ahmed at 5 pm", "wake me tomorrow at 7:30", "add task study for 2 hours", or "in 10 minutes remind me about the laundry".'); }
    }
    return res;
  }

  /* ================= الدوك: مايك + شات ================= */
  var dock = document.createElement('div');
  dock.id = 'dock'; dock.className = 'dock';
  document.body.appendChild(dock);
  function refreshDock() {
    var on = !!S.setup;
    dock.style.display = on ? '' : 'none';
    var v = S.view || 'day';
    var cnt = upcoming().length;
    dock.innerHTML =
      '<button type="button" class="dk' + (v === 'day' ? ' is-on' : '') + T('" data-vact="tab" data-v="day"><span data-bi="day"></span>اليوم</button>','" data-vact="tab" data-v="day"><span data-bi="day"></span>Day</button>') +
      '<button type="button" class="dk' + (['library', 'matrix', 'kanban', 'capture', 'goals', 'timer', 'habits', 'cards', 'ivy'].indexOf(v) >= 0 ? ' is-on' : '') + T('" data-vact="tab" data-v="library"><span data-bi="lib"></span>المكتبة</button>','" data-vact="tab" data-v="library"><span data-bi="lib"></span>Library</button>') +
      '<div class="dk-mic-slot"><button type="button" id="mic" class="mic' + (listening ? ' is-live' : '') + T('" data-vact="mic" aria-label="تحدث"><svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor"><path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z"/></svg></button></div>','" data-vact="mic" aria-label="Speak"><svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor"><path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z"/></svg></button></div>') +
      T('<button type="button" class="dk" data-vact="chat"><span data-bi="chat"></span>باسل</button>','<button type="button" class="dk" data-vact="chat"><span data-bi="chat"></span>Basel</button>') +
      '<button type="button" class="dk' + (v === 'alarms' ? ' is-on' : '') + T('" data-vact="tab" data-v="alarms"><span data-bi="alarm"></span>المنبهات','" data-vact="tab" data-v="alarms"><span data-bi="alarm"></span>Alarms') + (cnt ? '<i class="dk-n">' + AR(cnt) + '</i>' : '') + '</button>';
  }
  new MutationObserver(function () { refreshDock(); }).observe($('app'), { childList: true });

  /* ---------- التعرف على الكلام ---------- */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var rec = null, listening = false, heard = '', vbar = document.createElement('div');
  vbar.id = 'vbar'; vbar.className = 'vbar'; document.body.appendChild(vbar);
  var vcard = document.createElement('div'); vcard.id = 'vcard'; vcard.className = 'vcard'; document.body.appendChild(vcard);
  var vcardTimer = null;

  function showBar(txt, cls) { vbar.className = 'vbar on ' + (cls || ''); vbar.textContent = txt; }
  function hideBar() { vbar.className = 'vbar'; }

  function showCard(said, res) {
    var id = Q.uid();
    if (res.undo) undoMap[id] = res.undo;
    vcard.innerHTML = '<div class="vc-said">«' + esc(said) + '»</div><div class="vc-msg ' + (res.ok ? 'ok' : 'bad') + '">' + esc(res.msg).replace(/\n/g, '<br>') + '</div>' +
      '<div class="vc-btns">' + (res.undo ? '<button type="button" data-vact="undo" data-id="' + id + T('">تراجع</button>','">Undo</button>') : '') +
      (res.open ? '<button type="button" data-vact="tab" data-v="' + res.open + T('">افتح</button>','">Open</button>') : '') +
      (!res.ok ? '<button type="button" data-vact="chat" data-fill="' + esc(said) + T('">عدّل بالكتابة</button>','">Edit by typing</button>') : '') +
      '<button type="button" data-vact="vclose">✕</button></div>';
    vcard.className = 'vcard on';
    clearTimeout(vcardTimer);
    vcardTimer = setTimeout(function () { vcard.className = 'vcard'; }, res.ok ? 9000 : 14000);
  }

  function micSupported() { return !!SR; }

  function stopListen() { try { if (rec) rec.stop(); } catch (e) {} }

  function startListen(onFinal) {
    unlockAudio();
    if (!SR) { onFinal(null, 'unsupported'); return; }
    if (listening) { stopListen(); return; }
    var finalTxt = '', best = '', done = false;
    rec = new SR();
    rec.lang = (window.I18N && I18N.lang === 'en') ? 'en-US' : 'ar-EG'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    rec.onstart = function () { listening = true; refreshDock(); showBar(T('سامعك… قول الأمر','Listening… say the command'), 'live'); };
    rec.onresult = function (e) {
      var interim = '';
      for (var i = e.resultIndex; i < e.results.length; i++) {
        var tr = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalTxt += tr; else interim += tr;
      }
      best = (finalTxt + ' ' + interim).trim();
      showBar(best || T('سامعك…','Listening…'), 'live');
    };
    rec.onerror = function (e) {
      if (done) return;
      done = true; listening = false; refreshDock(); hideBar();
      onFinal(null, e.error || 'error');
    };
    rec.onend = function () {
      listening = false; refreshDock();
      if (done) return;
      done = true;
      var txt = (finalTxt || best).trim();
      hideBar();
      if (txt) onFinal(txt); else onFinal(null, 'no-speech');
    };
    try { rec.start(); } catch (e) { listening = false; onFinal(null, 'error'); }
  }

  function micError(code) {
    if (code === 'unsupported') return T('المتصفح ده مش بيدعم التعرف على الصوت جوه الصفحة. افتح باسل وذ أس في Chrome، أو اكتب في المساعد واستخدم مايك الكيبورد.','This browser doesn\'t support in-page speech recognition. Open Basel With Us in Chrome, or type in the assistant and use the keyboard mic.');
    if (code === 'not-allowed' || code === 'service-not-allowed') return T('المايك مقفول. اسمح بالمايك للموقع من إعدادات المتصفح ورجع جرّب.','The mic is blocked. Allow mic access for the site in browser settings and try again.');
    if (code === 'no-speech') return T('ما سمعتش حاجة. دوس المايك وقول الأمر تاني.','I didn\'t hear anything. Tap the mic and say the command again.');
    if (code === 'network') return T('التعرف على الصوت محتاج إنترنت (بيتم عند خدمة المتصفح). اتأكد من الاتصال أو اكتب الأمر.','Speech recognition needs internet (handled by the browser\'s service). Check the connection or type the command.');
    if (code === 'audio-capture') return T('مفيش مايك شغّال على الجهاز.','No working mic on this device.');
    return T('حصلت مشكلة في المايك (','Mic problem (') + code + T('). اكتب الأمر في المساعد.','). Type the command in the assistant.');
  }

  function micTap(intoChat) {
    if (!S.settings.askedNotif && 'Notification' in window && Notification.permission === 'default') {
      S.settings.askedNotif = true; Q.save(); askNotif();
    }
    startListen(function (txt, err) {
      if (err) {
        var msg = micError(err);
        if (intoChat) chatBot(msg, null); else showCard('', { ok: false, msg: msg });
        if (err === 'unsupported' && !intoChat) openChat();
        return;
      }
      if (intoChat) { chatSay(txt); return; }
      var res = window.BASEL ? window.BASEL.respond(txt) : execute(txt);
      if (res && typeof res.then === 'function') { res.then(function (r) { finishMic(txt, r); }); return; }
      finishMic(txt, res);
    });
  }

  function finishMic(txt, res) {
      if (res.unknown) {
        // أمر مش مفهوم: احفظه في الصندوق عشان ميضيعش
        var c = { id: Q.uid(), text: txt, at: Date.now() };
        if (!Array.isArray(S.capture)) S.capture = [];
        S.capture.push(c); Q.save();
        res.undo = function () { S.capture = S.capture.filter(function (x) { return x.id !== c.id; }); Q.save(); };
        res.msg = T('ما فهمتش كأمر، فحفظتها في صندوق الالتقاط عشان متضيعش. جرّب: «فكرني … الساعة …».','I didn\'t get it as a command, so I saved it in the capture box so it isn\'t lost. Try: "remind me … at …".');
        res.ok = false;
      }
      showCard(txt, res);
  }

  /* ---------- الشات ---------- */
  var chatEl = document.createElement('div');
  chatEl.id = 'chat'; chatEl.className = 'chatp'; chatEl.setAttribute('aria-hidden', 'true');
  document.body.appendChild(chatEl);

  function paintChat() {
    var msgs = S.chat.slice(-30).map(function (m) {
      if (m.who === 'me') return '<div class="cm cm-me">' + esc(m.text) + '</div>';
      var h = '<div class="cm cm-bot"><div>' + esc(m.text).replace(/\n/g, '<br>') + '</div>';
      if (m.picks) h += m.picks.map(function (id) {
        var t = D.TECH.filter(function (x) { return x.id === id; })[0];
        return t ? '<button type="button" class="cm-pick" data-lact="lib" data-id="' + id + '"><b>' + t.name + '</b><span>' + t.line + '</span></button>' : '';
      }).join('');
      if (m.undoId && undoMap[m.undoId]) h += '<button type="button" class="cm-undo" data-vact="undo" data-id="' + m.undoId + T('">تراجع</button>','">Undo</button>');
      if (m.open) h += '<button type="button" class="cm-undo" data-vact="tab" data-v="' + m.open + T('">افتح</button>','">Open</button>');
      return h + '</div>';
    }).join('');
    if (!S.chat.length) {
      msgs = T('<div class="cm cm-bot"><div>أهلا بيك! أنا <b>باسل</b>، مساعدك الشخصي هنا 👋 اكتب أو قول بالمصري وأنا أنفذ فورا:<br>• فكرني أكلم أحمد الساعة ٥ العصر<br>• صحيني بكرة ٧ ونص<br>• سجل لي أذاكر ساعتين<br>• خططلي يومي<br>• اشرحلي بومودورو، أو شغل التنفس<br>• مش قادر أركز (هنصحك بأسلوب)<br><br>بصراحة: أنا مش ذكاء اصطناعي كامل زي ChatGPT. أنا شغال على جهازك بالكامل وبفهم أوامر وأسئلة معينة بس. لو فهمتك غلط، قولّي تاني بطريقة تانية.</div></div>','<div class="cm cm-bot"><div>Welcome! I am <b>Basel</b>, your personal assistant here 👋 Type or speak and I act right away:<br>• remind me to call Ahmed at 5 pm<br>• wake me tomorrow at 7:30<br>• add task study for 2 hours<br>• plan my day<br>• explain pomodoro, or start the breathing<br>• I can\'t focus (I\'ll suggest a technique)<br><br>Honestly: I am not a full AI like ChatGPT. I run entirely on your device and understand specific commands and questions only. If I get you wrong, say it again a different way.</div></div>');
    }
    chatEl.innerHTML = T('<div class="chat-head"><div><b>باسل</b><span>مساعدك الشخصي — شغال على جهازك، اكتب أو قول وبيتنفذ فورا</span></div><button type="button" class="icon-btn" data-vact="chat-close" aria-label="إغلاق">✕</button></div>','<div class="chat-head"><div><b>Basel</b><span>Your personal assistant — runs on your device, type or speak and it acts right away</span></div><button type="button" class="icon-btn" data-vact="chat-close" aria-label="Close">✕</button></div>') +
      '<div class="chat-body" id="chat-body">' + msgs + '</div>' +
      '<div class="chat-chips">' + [T('فكرني بعد ساعة','remind me in an hour'), T('خططلي يومي','plan my day'), T('انصحني','advise me'), T('مش قادر أركز','I can\'t focus')].map(function (c) { return '<button type="button" data-vact="chip" data-t="' + c + '">' + c + '</button>'; }).join('') + '</div>' +
      '<div class="chat-in"><button type="button" class="chat-mic' + (listening ? ' is-live' : '') + T('" data-vact="chat-mic" aria-label="تحدث">🎤</button>','" data-vact="chat-mic" aria-label="Speak">🎤</button>') +
      T('<input id="chat-text" type="text" placeholder="اكتب أمرك هنا..." autocomplete="off" enterkeyhint="send">','<input id="chat-text" type="text" placeholder="Type your command here..." autocomplete="off" enterkeyhint="send">') +
      T('<button type="button" class="chat-send" data-vact="chat-send" aria-label="إرسال">←</button></div>','<button type="button" class="chat-send" data-vact="chat-send" aria-label="Send">→</button></div>');
    var b = $('chat-body'); if (b) b.scrollTop = b.scrollHeight;
  }
  function openChat(fill) {
    paintChat();
    chatEl.setAttribute('aria-hidden', 'false'); document.body.classList.add('chat-open');
    setTimeout(function () { var i = $('chat-text'); if (i) { if (fill) i.value = fill; i.focus(); } }, 120);
  }
  function closeChat() { chatEl.setAttribute('aria-hidden', 'true'); document.body.classList.remove('chat-open'); }
  function chatBot(text, res) {
    var m = { who: 'bot', text: text };
    if (res) { if (res.picks) m.picks = res.picks.map(function (t) { return t.id; }); if (res.open) m.open = res.open; if (res.undo) { m.undoId = Q.uid(); undoMap[m.undoId] = res.undo; } }
    S.chat.push(m); S.chat = S.chat.slice(-40); Q.save(); paintChat();
  }
  function chatSay(text) {
    text = (text || '').trim(); if (!text) return;
    S.chat.push({ who: 'me', text: text }); Q.save();
    var res = window.BASEL ? window.BASEL.respond(text) : execute(text);
    if (res && typeof res.then === 'function') res.then(function (r) { chatBot(r.msg, r); });
    else chatBot(res.msg, res);
  }
  chatEl.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.id === 'chat-text') { var v = e.target.value; e.target.value = ''; chatSay(v); }
  });

  /* ================= شاشة المنبهات ================= */
  function alarmsView() {
    var up = upcoming(), perm = notifState();
    var h = T('<div class="top al-wrap"><div><div class="brand">المنبهات</div><div class="brand-sub">قول «فكرني…» بالمايك، أو ضيف بإيدك</div></div>','<div class="top al-wrap"><div><div class="brand">Alarms</div><div class="brand-sub">Say "remind me…" on the mic, or add by hand</div></div>') +
      T('<button class="icon-btn" type="button" data-vact="tab" data-v="day" aria-label="رجوع">→</button></div>','<button class="icon-btn" type="button" data-vact="tab" data-v="day" aria-label="Back">←</button></div>');

    h += T('<div class="card al-card"><div class="field-label">أضف يدويا</div>','<div class="card al-card"><div class="field-label">Add manually</div>') +
      T('<div class="al-add"><input type="text" id="al-title" placeholder="فكرني بـ..." autocomplete="off">','<div class="al-add"><input type="text" id="al-title" placeholder="Remind me to..." autocomplete="off">') +
      '<input type="time" id="al-time" value="' + hmNow(60) + '"></div>' +
      T('<div class="al-opts"><button type="button" class="chip is-on" data-vact="al-type" data-t="reminder">🔔 تذكير</button>','<div class="al-opts"><button type="button" class="chip is-on" data-vact="al-type" data-t="reminder">🔔 Reminder</button>') +
      T('<button type="button" class="chip" data-vact="al-type" data-t="alarm">⏰ منبه</button>','<button type="button" class="chip" data-vact="al-type" data-t="alarm">⏰ Alarm</button>') +
      T('<button type="button" class="chip" id="al-rep" data-vact="al-rep">كل يوم</button></div>','<button type="button" class="chip" id="al-rep" data-vact="al-rep">Daily</button></div>') +
      T('<button class="cta" type="button" data-vact="al-add">ضيف</button></div>','<button class="cta" type="button" data-vact="al-add">Add</button></div>');

    h += T('<div class="section-title"><h2>الجاية</h2><span>','<div class="section-title"><h2>Upcoming</h2><span>') + (up.length ? AR(up.length) : T('مفيش','None')) + '</span></div>';
    if (!up.length) h += T('<div class="empty">مفيش منبهات. دوس المايك 🎤 وقول «فكرني أشرب مية بعد ساعة».</div>','<div class="empty">No alarms. Tap the mic 🎤 and say "remind me to drink water in an hour".</div>');
    up.forEach(function (a) {
      h += '<div class="d-item al-item"><div class="d-main"><div class="d-title">' + (a.type === 'alarm' ? '⏰ ' : a.type === 'timer' ? '⏳ ' : '🔔 ') + esc(a.title) + '</div>' +
        '<div class="d-meta">' + fmtWhen(a.at) + (a.repeat ? T(' · كل يوم',' · daily') : '') + '</div></div>' +
        '<div class="al-btns"><button class="d-btn" type="button" data-vact="al-ics" data-id="' + a.id + T('">📅 للتقويم</button>','">📅 To calendar</button>') +
        '<button class="cap-x" type="button" data-vact="al-del" data-id="' + a.id + T('" aria-label="امسح">✕</button></div></div>','" aria-label="Delete">✕</button></div></div>');
    });
    if (up.length) h += T('<button class="cta ghost" type="button" data-vact="al-ics-all" style="margin-top:10px">📅 ضيف الكل في تقويم الموبايل</button>','<button class="cta ghost" type="button" data-vact="al-ics-all" style="margin-top:10px">📅 Add all to the phone calendar</button>');

    var missed = S.alarms.filter(function (a) { return a.missed; });
    if (missed.length) h += T('<div class="alert" style="margin-top:12px"><div class="alert-title">فاتتك</div><div class="alert-text">','<div class="alert" style="margin-top:12px"><div class="alert-title">You missed</div><div class="alert-text">') + missed.slice(-3).map(function (a) { return esc(a.title) + ' (' + fmtWhen(a.at) + ')'; }).join('<br>') + '</div></div>';

    h += T('<div class="section-title"><h2>الرنين والتنبيهات</h2></div><div class="card al-card">','<div class="section-title"><h2>Ring and notifications</h2></div><div class="card al-card">') +
      T('<div class="al-row"><div><b>جرّب الرنين دلوقتي</b><div class="d-meta">اتأكد إن الصوت والاهتزاز شغالين</div></div><button class="d-btn" type="button" data-vact="ring-test">جرّب</button></div>','<div class="al-row"><div><b>Test the ring now</b><div class="d-meta">Make sure sound and vibration work</div></div><button class="d-btn" type="button" data-vact="ring-test">Test</button></div>') +
      T('<div class="al-row"><div><b>إشعارات المتصفح</b><div class="d-meta">','<div class="al-row"><div><b>Browser notifications</b><div class="d-meta">') + (perm === 'granted' ? T('مفعّلة','Enabled') : perm === 'denied' ? T('مرفوضة من إعدادات المتصفح','Denied in browser settings') : perm === 'unsupported' ? T('غير مدعومة هنا (على الآيفون لازم تثبّت التطبيق الأول)','Not supported here (on iPhone you must install the app first)') : T('لسه مش مفعّلة','Not enabled yet')) + '</div></div>' +
      (perm === 'default' ? T('<button class="d-btn" type="button" data-vact="notif">فعّل</button>','<button class="d-btn" type="button" data-vact="notif">Enable</button>') : '<span class="al-ok">' + (perm === 'granted' ? '✓' : '') + '</span>') + '</div>' +
      T('<div class="al-row"><div><b>خلّي الشاشة صاحية</b><div class="d-meta">','<div class="al-row"><div><b>Keep the screen awake</b><div class="d-meta">') + ('wakeLock' in navigator ? T('بتمنع القفل التلقائي وباسل وذ أس مفتوح، فالمنبه يرن مضمون','Blocks auto-lock while Basel With Us is open, so the alarm rings for sure') : T('غير مدعومة في المتصفح ده','Not supported in this browser')) + '</div></div>' +
      ('wakeLock' in navigator ? '<button class="d-btn' + (S.settings.keepAwake ? ' is-on' : '') + '" type="button" data-vact="keepawake">' + (S.settings.keepAwake ? T('شغّال','On') : T('شغّل','Start')) + '</button>' : '') + '</div></div>';

    h += T('<div class="alert al-honest"><div class="alert-title">إيه اللي بيرن فعلا ومتى</div><div class="alert-text">','<div class="alert al-honest"><div class="alert-title">What actually rings, and when</div><div class="alert-text">') +
      T('<b>باسل وذ أس مفتوح قدامك:</b> رنين عالي واهتزاز (على أندرويد) وشاشة كاملة، حتى لو الشاشة منورة بس.<br>','<b>Basel With Us is open in front of you:</b> loud ring, vibration (on Android) and full screen, even if the screen is just lit.<br>') +
      T('<b>باسل وذ أس مفتوح في الخلفية والموبايل شغال:</b> بيرن لو المتصفح لسه محتفظ به، وبيطلع إشعار، بس ده <u>مش مضمون</u>: أندرويد وآيفون بيوقفوا الصفحات في الخلفية.<br>','<b>Basel With Us is open in the background and the phone is on:</b> it rings if the browser kept the page alive and shows a notification, but that\'s <u>not guaranteed</u>: Android and iPhone freeze background pages.<br>') +
      T('<b>باسل وذ أس مقفول خالص:</b> أي موقع مفيهوش سيرفر مش هيقدر يرن. ','<b>Basel With Us fully closed:</b> no site without a server can ring. ') + (triggersSupported() ? T('متصفحك بيدعم الإشعارات المجدولة، فبنجرّبها كمان.','Your browser supports scheduled notifications, so we\'ll try those too.') : T('متصفحك مش بيدعم الإشعارات المجدولة.','Your browser doesn\'t support scheduled notifications.')) + '<br>' +
      T('<b>الحل المضمون:</b> زرار «📅 للتقويم» بيحط التنبيه في تقويم الموبايل نفسه، وده بيرن والتطبيق مقفول على أندرويد وآيفون.','<b>The guaranteed fix:</b> the "📅 to calendar" button puts the reminder in the phone\'s own calendar, which rings with the app fully closed on Android and iPhone.') +
      '</div></div>';
    return h;
  }
  function hmNow(plus) { var d = new Date(Date.now() + plus * 60000); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  window.IQT.views.alarms = alarmsView;
  var alDraft = { type: 'reminder', repeat: false };

  /* ================= الأحداث ================= */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-vact]');
    if (!el) return;
    var a = el.getAttribute('data-vact'), id = el.getAttribute('data-id');
    if (a === 'tab') { var v = el.getAttribute('data-v'); S.view = v; Q.save(); closeChat(); Q.render(); window.scrollTo(0, 0); }
    else if (a === 'mic') { micTap(false); }
    else if (a === 'chat') { openChat(el.getAttribute('data-fill')); }
    else if (a === 'chat-close') closeChat();
    else if (a === 'chat-mic') { micTap(true); }
    else if (a === 'chat-send') { var i = $('chat-text'); var t = i.value; i.value = ''; chatSay(t); }
    else if (a === 'chip') { chatSay(el.getAttribute('data-t')); }
    else if (a === 'undo') { var f = undoMap[id]; if (f) { f(); delete undoMap[id]; Q.toast(T('اتراجع','Undone')); el.remove(); vcard.className = 'vcard'; if (chatEl.getAttribute('aria-hidden') === 'false') paintChat(); } }
    else if (a === 'vclose') { vcard.className = 'vcard'; }
    else if (a === 'ring-ok') stopAlarm(id, 0);
    else if (a === 'ring-snz') stopAlarm(id, +el.getAttribute('data-m'));
    else if (a === 'ring-test') {
      var ta = { id: 'test' + Date.now(), title: T('تجربة الرنين','Ring test'), type: 'alarm', at: Date.now(), ringing: true };
      S.alarms.push(ta); ringing.push(ta); Q.save(); paintRing(); startRinging();
    }
    else if (a === 'notif') { askNotif().then(function () { Q.render(); }); }
    else if (a === 'keepawake') { setWake(!S.settings.keepAwake); setTimeout(Q.render, 150); }
    else if (a === 'al-type') { alDraft.type = el.getAttribute('data-t'); Array.prototype.forEach.call(el.parentNode.querySelectorAll('[data-vact="al-type"]'), function (c) { c.classList.toggle('is-on', c === el); }); }
    else if (a === 'al-rep') { alDraft.repeat = !alDraft.repeat; el.classList.toggle('is-on', alDraft.repeat); }
    else if (a === 'al-add') {
      var tt = ($('al-title').value || '').trim(), tm = $('al-time').value;
      if (!tm) { Q.toast(T('اختار الساعة','Pick the time')); return; }
      var p = tm.split(':'), d = new Date(); d.setHours(+p[0], +p[1], 0, 0);
      if (d.getTime() <= Date.now()) d = new Date(d.getTime() + 86400000);
      askNotif();
      addAlarm({ title: tt || (alDraft.type === 'alarm' ? T('منبه','Alarm') : T('تذكير','Reminder')), type: alDraft.type, at: d.getTime(), repeat: alDraft.repeat ? 'daily' : null });
      Q.toast(T('اتضاف ','Added ') + fmtWhen(d.getTime())); Q.render();
    }
    else if (a === 'al-del') { removeAlarm(id); Q.render(); }
    else if (a === 'al-ics') { var al = S.alarms.filter(function (x) { return x.id === id; })[0]; if (al) shareICS([al], 'iqaa-alarm'); }
    else if (a === 'al-ics-all') { shareICS(upcoming(), 'iqaa-alarms'); }
  });

  // تذكير من مكتبة الأساليب (data-lact="remind")
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-lact="remind"]');
    if (!el) return;
    var t = D.TECH.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0];
    if (!t || t.act[0] !== 'remind') return;
    var spec = t.act[2], su = S.setup || { wake: '07:00', sleep: '23:30' };
    var wake = Q.toMin(su.wake), sleep = Q.toMin(su.sleep), m;
    if (/^sleep-(\d+)$/.test(spec)) m = sleep - (+RegExp.$1);
    else if (/^wake\+(\d+)$/.test(spec)) m = wake + (+RegExp.$1);
    else m = Q.toMin(spec);
    m = ((m % 1440) + 1440) % 1440;
    var d = new Date(); d.setHours(Math.floor(m / 60), m % 60, 0, 0);
    if (d.getTime() <= Date.now()) d = new Date(d.getTime() + 86400000);
    askNotif();
    addAlarm({ title: t.act[1], type: 'reminder', at: d.getTime(), repeat: 'daily' });
    Q.closeSheet();
    Q.toast(T('اتضبط تذكير يومي ','Daily reminder set ') + fmtTime(d.getTime()));
  });

  // رابط الإشعار
  try {
    var qs = new URLSearchParams(location.search);
    if (qs.get('alarm')) { history.replaceState(null, '', location.pathname); setTimeout(checkAlarms, 300); }
  } catch (e) {}
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.type === 'iqaa-alarm') checkAlarms(); });

  window.IQV = { execute: execute, parse: P.parse, addAlarm: addAlarm, openChat: openChat, micSupported: micSupported, fmtWhen: fmtWhen };
  if (window.BASEL) window.BASEL._mount(execute, { fmtWhen: fmtWhen, upcoming: upcoming });
  refreshDock();
  if (S.settings.keepAwake) setWake(true);
  checkAlarms();
})();
