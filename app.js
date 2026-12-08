(function () {
  'use strict';

  var KEY = 'iqaa.state.v2';
  var HOUR_H = 58;
  var AR = '٠١٢٣٤٥٦٧٨٩';
  var WEIGHT = {
    light: { label: T('خفيف','Light'), base: 6 },
    mid: { label: T('متوسط','Medium'), base: 12 },
    heavy: { label: T('تقيل','Heavy'), base: 20 }
  };
  var ENERGY = {
    low: { label: T('تعبان','Tired'), factor: 0.8 },
    normal: { label: T('عادي','Normal'), factor: 1 },
    high: { label: T('فول طاقة','Full energy'), factor: 1.2 }
  };
  var ORDER = { heavy: 0, mid: 1, light: 2 };

  /* ---------- helpers ---------- */
  function ar(v) { if (window.I18N && I18N.lang === 'en') return String(v); return String(v).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function toMin(s) { var a = String(s || '0:0').split(':'); return (+a[0]) * 60 + (+a[1] || 0); }
  function hhmm(m) { m = ((m % 1440) + 1440) % 1440; return p2(Math.floor(m / 60)) + ':' + p2(m % 60); }
  function hhmmAr(m) { return ar(hhmm(m)); }
  function nowMinutes() { var d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
  function todayKey() { var d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function uid() { return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function pl(n, one, two, many, enOne, enMany) {
    if (window.I18N && I18N.lang === 'en') {
      if (enOne === undefined) return String(n) + ' ' + many;
      return n === 1 ? '1 ' + enOne : String(n) + ' ' + (enMany || enOne + 's');
    }
    if (n === 1) return one;
    if (n === 2) return two;
    return ar(n) + ' ' + many;
  }
  function dur(m) {
    if (window.I18N && I18N.lang === 'en') {
      if (m < 60) return m + 'm';
      var hh = Math.floor(m / 60), rr = m % 60;
      return hh + 'h' + (rr ? ' ' + rr + 'm' : '');
    }
    if (m < 60) return ar(m) + 'د';
    var h = Math.floor(m / 60), r = m % 60;
    return ar(h) + 'س' + (r ? ' ' + ar(r) + 'د' : '');
  }

  /* ---------- state ---------- */
  function blank() {
    return { v: 2, setup: null, tasks: [], day: todayKey(), running: null, installDismissed: false };
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && typeof s === 'object' && Array.isArray(s.tasks)) {
          s.day = s.day || todayKey();
          s.running = s.running || null;
          return s;
        }
      }
    } catch (e) {}
    return blank();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  var state = load();

  function rollover() {
    var t = todayKey();
    if (state.day !== t) {
      state.tasks = state.tasks.filter(function (x) { return x.status !== 'done'; });
      state.tasks.forEach(function (x) { x.status = 'planned'; });
      state.day = t;
      state.running = null;
      save();
    }
  }

  /* ---------- planner ---------- */
  function mult(offsetMin) {
    var h = offsetMin / 60;
    if (h < 1) return 1.15;   // لسه صاحي
    if (h < 4) return 0.85;   // ذروة
    if (h < 8) return 1.0;
    if (h < 11) return 1.3;   // هبوط بعد الضهر
    return 1.2;
  }
  function prio(t) {
    var s = 0;
    if (t.frog) s += 100;
    if (t.impact) s += 30;
    if (t.important !== false) s += 10;
    if (t.urgent) s += 5;
    return s;
  }
  function windowsFor(weight, total) {
    if (weight === 'heavy') return [[60, 240], [240, 480], [480, total]];
    if (weight === 'mid') return [[60, 480], [480, total], [0, 60]];
    return [[0, total]];
  }

  function planDay(st) {
    var wake = toMin(st.setup.wake);
    var sleep = toMin(st.setup.sleep);
    if (sleep <= wake) sleep += 1440;
    var total = sleep - wake;
    var step = 15;
    var n = Math.max(1, Math.floor(total / step));
    var busy = new Array(n).fill(false);

    function idx(m) { return Math.floor((m - wake) / step); }
    function isFree(a, len) {
      var i0 = idx(a), c = Math.ceil(len / step);
      if (i0 < 0 || i0 + c > n) return false;
      for (var i = i0; i < i0 + c; i++) if (busy[i]) return false;
      return true;
    }
    function take(a, len) {
      var i0 = idx(a), c = Math.ceil(len / step);
      for (var i = i0; i < i0 + c; i++) busy[i] = true;
    }

    var blocks = [];
    var deferred = [];
    var placed = [];

    // 1) rest in the post-lunch dip
    if (total >= 8 * 60) {
      var dip = wake + 7 * 60;
      if (isFree(dip, 20)) { take(dip, 20); blocks.push({ type: 'rest', start: dip, end: dip + 20, label: T('راحة قصيرة','Short break') }); }
    }

    // 2) tasks, heaviest first (done ones stay on the map, they already spent their energy)
    var pending = st.tasks.filter(function (t) { return t.status !== 'deferred'; }).slice().sort(function (a, b) {
      return prio(b) - prio(a) || (ORDER[a.weight] - ORDER[b.weight]) || (a.createdAt - b.createdAt);
    });

    function untake(a, len) {
      var i0 = idx(a), c = Math.ceil(len / step);
      for (var i = i0; i < i0 + c; i++) busy[i] = false;
    }
    function slotFor(t) {
      var wins = t.frog ? [[0, total]] : windowsFor(t.weight, total);
      for (var w = 0; w < wins.length; w++) {
        var o0 = Math.min(wins[w][0], total), o1 = Math.min(wins[w][1], total);
        var a = wake + o0;
        a = wake + Math.ceil((a - wake) / step) * step;
        for (; a + t.mins <= wake + o1; a += step) {
          if (isFree(a, t.mins)) return a;
        }
      }
      return null;
    }
    function place(t) {
      var slot = slotFor(t);
      if (slot === null) return null;
      take(slot, t.mins);
      var cost = Math.round(WEIGHT[t.weight].base * (t.mins / 30) * mult(slot - wake));
      var b = { type: 'task', start: slot, end: slot + t.mins, task: t, cost: cost };
      blocks.push(b);
      placed.push(b);
      return b;
    }

    pending.forEach(function (t) {
      if (!place(t)) deferred.push({ task: t, reason: 'room' });
    });

    // 3) energy budget: only tasks not done yet can be pushed to tomorrow
    var budget = Math.round((total / 60) * 10 * ENERGY[st.setup.energy].factor);
    var spent = placed.reduce(function (s, b) { return s + b.cost; }, 0);
    var prunable = placed.filter(function (b) { return b.task.status === 'planned'; });
    for (var i = prunable.length - 1; i >= 0 && spent > budget; i--) {
      var bb = prunable[i];
      spent -= bb.cost;
      blocks.splice(blocks.indexOf(bb), 1);
      placed.splice(placed.indexOf(bb), 1);
      untake(bb.start, bb.task.mins);
      deferred.push({ task: bb.task, reason: 'energy' });
    }

    // 3b) fill the day back up with whatever still fits in the energy left
    if (deferred.length) {
      var room = budget - spent;
      var stillOut = [];
      deferred.slice().sort(function (a, b) {
        return (ORDER[a.task.weight] - ORDER[b.task.weight]) || (a.task.createdAt - b.task.createdAt);
      }).forEach(function (d) {
        if (room <= 0) { stillOut.push(d); return; }
        var b = place(d.task);
        if (!b) { stillOut.push({ task: d.task, reason: 'room' }); return; }
        if (b.cost <= room) { room -= b.cost; spent += b.cost; }
        else {
          blocks.splice(blocks.indexOf(b), 1);
          placed.splice(placed.indexOf(b), 1);
          untake(b.start, d.task.mins);
          stillOut.push({ task: d.task, reason: 'energy' });
        }
      });
      deferred = stillOut;
    }

    // 4) short rest after a long block
    placed.slice().forEach(function (b) {
      if (b.task.mins >= 60 && isFree(b.end, 10)) {
        take(b.end, 10);
        blocks.push({ type: 'rest', start: b.end, end: b.end + 10, label: T('راحة ١٠ دقايق','10-min break') });
      }
    });

    blocks.sort(function (a, b) { return a.start - b.start; });

    var remaining = placed.filter(function (b) { return b.task.status === 'planned'; }).length;

    return {
      wake: wake, sleep: sleep, total: total,
      blocks: blocks, deferred: deferred,
      budget: budget, spent: spent,
      plannedCount: remaining
    };
  }

  /* ---------- views ---------- */
  function setupView() {
    var wake = (state.setup && state.setup.wake) || '07:00';
    var sleep = (state.setup && state.setup.sleep) || '23:30';
    var en = (state.setup && state.setup.energy) || 'normal';
    return '' +
      '<div class="setup">' +
        '<div style="display:flex;justify-content:flex-end">' + I18N.toggleBtn() + '</div>' +
        T('<div class="brand">باسل وذ أس</div>','<div class="brand">Basel With Us</div>') +
        T('<p class="setup-tag">يومك على ٢٤ ساعة. طاقة واحدة تتصرّف، والنوم محجوز قبل أي مهمة.</p>','<p class="setup-tag">Your day over 24 hours. One energy budget to spend, and sleep is booked before any task.</p>') +
        T('<div class="field"><div class="field-label">بتصحى الساعة كام؟</div>','<div class="field"><div class="field-label">What time do you wake up?</div>') +
          '<input type="time" id="s-wake" value="' + wake + '"></div>' +
        T('<div class="field"><div class="field-label">وبتنام الساعة كام؟</div>','<div class="field"><div class="field-label">And what time do you sleep?</div>') +
          '<input type="time" id="s-sleep" value="' + sleep + '"></div>' +
        T('<div class="field"><div class="field-label">طاقتك النهاردة؟</div>','<div class="field"><div class="field-label">Your energy today?</div>') +
          '<div class="seg" id="s-energy">' +
            ['low', 'normal', 'high'].map(function (k) {
              return '<button type="button" class="chip' + (k === en ? ' is-on' : '') + '" data-energy="' + k + '">' + ENERGY[k].label + '</button>';
            }).join('') +
          '</div></div>' +
        '<div class="err" id="s-err"></div>' +
        T('<button class="cta" id="s-start" type="button">ابدأ يومك</button>','<button class="cta" id="s-start" type="button">Start your day</button>') +
      '</div>';
  }

  function dayView() {
    var p = planDay(state);
    var now = nowMinutes();
    var left = Math.max(0, p.budget - p.spent);
    var pct = Math.max(0, Math.min(100, Math.round(left / p.budget * 100)));
    var busyMin = p.blocks.reduce(function (s, b) { return s + (b.type === 'task' ? (b.end - b.start) : 0); }, 0);
    var inDay = now >= p.wake && now < p.sleep;
    var running = state.running ? state.tasks.filter(function (t) { return t.id === state.running.id; })[0] : null;

    var d = new Date();
    var dateLine = '';
    try {
      dateLine = new Intl.DateTimeFormat((window.I18N && I18N.lang === 'en') ? 'en-GB' : 'ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }).format(d);
    } catch (e) { dateLine = ''; }

    var h = '';
    h += T('<div class="top"><div><div class="brand">باسل وذ أس</div><div class="brand-sub">','<div class="top"><div><div class="brand">Basel With Us</div><div class="brand-sub">') + dateLine + '</div></div>' +
         T('<button class="icon-btn" type="button" data-act="help">؟</button>','<button class="icon-btn" type="button" data-act="help">?</button>') + I18N.toggleBtn() + '</div>';

    // gauge
    h += '<section class="card gauge">' +
      T('<div class="gauge-top"><div><div class="gauge-label">طاقة النهاردة</div>','<div class="gauge-top"><div><div class="gauge-label">Today\'s energy</div>') +
      '<div class="gauge-value">' + ar(pct) + T('٪ فاضلة</div></div>','% left</div></div>') +
      '<div class="gauge-meta">' + pl(p.plannedCount, 'مهمة واحدة فاضلة', 'مهمتين فاضلتين', 'مهام فاضلة', 'task left', 'tasks left') + '<br>' + dur(busyMin) + T(' مشغولة</div></div>',' busy</div></div>') +
      '<div class="gauge-bar"><div class="gauge-fill" style="width:' + pct + '%"></div></div>' +
      T('<div class="gauge-hint">المهام التقيلة بتاخد طاقة أقل في <b>ساعات ذروتك</b>، فباسل وذ أس بيحطها هناك الأول.</div>','<div class="gauge-hint">Heavy tasks cost less energy in <b>your peak hours</b>, so Basel With Us places them there first.</div>') +
      '</section>';

    if (running) {
      h += '<section class="card" style="margin-top:12px;border-color:rgba(227,194,113,.35)">' +
        T('<div class="gauge-top"><div><div class="gauge-label">شغّال دلوقتي</div>','<div class="gauge-top"><div><div class="gauge-label">Running now</div>') +
        '<div class="gauge-value" style="font-size:18px">' + esc(running.title) + '</div></div>' +
        '<button class="d-btn" type="button" data-act="done" data-id="' + running.id + T('">خلصتها</button></div></section>','">Done</button></div></section>');
    }

    h += '<div class="plus-row">' +
      '<button type="button" class="plus-btn" data-lact="go" data-v="focus"><span data-bi="focus"></span>' + T('وضع التركيز','Focus mode') + '</button>' +
      '<button type="button" class="plus-btn" data-lact="go" data-v="review"><span data-bi="moon"></span>' + T('قفلة اليوم','Day shutdown') + '</button>' +
      '<button type="button" class="plus-btn" data-lact="go" data-v="report"><span data-bi="chart"></span>' + T('تقرير الأسبوع','Weekly report') + '</button>' +
      '</div>';

    if (p.deferred.length) {
      h += T('<div class="alert"><div class="alert-title">النهاردة مش هتكفي</div>','<div class="alert"><div class="alert-title">Today won\'t fit</div>') +
        '<div class="alert-text">' + (p.deferred.length === 1 ? T('مهمة واحدة اتحوّلت لبكرة','one task moved to tomorrow') : ar(p.deferred.length) + T(' مهام اتحوّلوا لبكرة',' tasks moved to tomorrow')) + T('، لأن النوم محجوز ومش هيتأجل عشانهم.</div>',', because sleep is booked and won\'t move for them.</div>') +
        T('<button class="alert-btn" type="button" data-act="scroll-deferred">شوفهم</button></div>','<button class="alert-btn" type="button" data-act="scroll-deferred">See them</button></div>');
    }

    // night band
    h += T('<div class="section-title"><h2>خريطة اليوم</h2><span>','<div class="section-title"><h2>Day map</h2><span>') + hhmmAr(p.wake) + ' — ' + hhmmAr(p.sleep) + '</span></div>';
    h += T('<div class="night"><span class="moon" data-bi="moon"></span><div>نوم محجوز · <b>','<div class="night"><span class="moon" data-bi="moon"></span><div>Sleep booked · <b>') + hhmmAr(p.sleep) + ' → ' + hhmmAr(p.wake) + '</b> · ' + dur(p.total ? (1440 - p.total) : 0) + '</div>' +
      T('<span class="lock">مش بيتحرك</span></div>','<span class="lock">won\'t move</span></div>');

    if (!state.tasks.length) {
      h += T('<div class="empty" style="margin-top:12px">لسه مفيش مهام. اضغط <b style="color:var(--gold)">+</b> وقول عندك إيه النهاردة، وباسل وذ أس هيوزّعه على ساعاتك.</div>','<div class="empty" style="margin-top:12px">No tasks yet. Tap <b style="color:var(--gold)">+</b> and say what you have today, and Basel With Us will spread it across your hours.</div>');
    }

    // rail
    h += '<div class="rail-wrap" id="rail-wrap"><div class="rail" style="height:' + Math.round(p.total / 60 * HOUR_H) + 'px">';
    for (var m = 0; m <= p.total; m += 60) {
      var top = m / 60 * HOUR_H;
      h += '<div class="hour" style="top:' + top + 'px"></div>' +
           '<div class="hour-label" style="top:' + top + 'px' + (m === 0 ? ';transform:none' : '') + '">' + hhmmAr(p.wake + m) + '</div>';
    }
    p.blocks.forEach(function (b) {
      var t = Math.max(0, b.start - p.wake), e = Math.min(p.total, b.end - p.wake);
      var top2 = t / 60 * HOUR_H;
      var hh = Math.max(24, (e - t) / 60 * HOUR_H - 3);
      var isNow = inDay && now >= b.start && now < b.end;
      if (b.type === 'rest') {
        h += '<div class="block block--rest' + (isNow ? ' is-now' : '') + '" style="top:' + top2 + 'px;height:' + hh + 'px">' +
             '<div class="b-title">' + b.label + '</div></div>';
        return;
      }
      var tsk = b.task;
      var cls = 'block block--' + tsk.weight + (isNow ? ' is-now' : '') + (tsk.status === 'done' ? ' block--done' : '') + (hh < 34 ? ' block--slim' : '');
      h += '<div class="' + cls + '" role="button" tabindex="0" aria-label="' + esc(tsk.title) + '" style="top:' + top2 + 'px;height:' + hh + 'px" data-act="task" data-id="' + tsk.id + '">' +
           '<div class="b-title">' + (tsk.frog ? '🐸 ' : (tsk.impact ? '★ ' : '')) + esc(tsk.title) + '</div>' +
           (hh >= 38 ? '<div class="b-meta">' + hhmmAr(b.start) + ' · ' + dur(tsk.mins) + ' · ' + ar(b.cost) + T(' طاقة</div>',' energy</div>') : '') +
           '</div>';
    });
    if (inDay) {
      var ntop = (now - p.wake) / 60 * HOUR_H;
      h += '<div class="now-line" style="top:' + ntop + T('px"><span class="now-chip">دلوقتي</span></div>','px"><span class="now-chip">now</span></div>');
    }
    h += '</div></div>';

    // deferred
    h += T('<div class="deferred" id="deferred"><div class="section-title"><h2>بكرة</h2><span>','<div class="deferred" id="deferred"><div class="section-title"><h2>Tomorrow</h2><span>') + pl(p.deferred.length, 'مهمة واحدة', 'مهمتين', 'مهام', 'task', 'tasks') + '</span></div>';
    if (!p.deferred.length) {
      h += T('<div class="empty">مفيش حاجة اتحوّلت لبكرة. يومك مظبوط.</div>','<div class="empty">Nothing moved to tomorrow. Your day is set.</div>');
    } else {
      p.deferred.forEach(function (d2) {
        h += '<div class="d-item"><div class="d-main"><div class="d-title">' + esc(d2.task.title) + '</div>' +
          '<div class="d-meta">' + WEIGHT[d2.task.weight].label + ' · ' + dur(d2.task.mins) + ' · ' +
          (d2.reason === 'energy' ? T('الطاقة مش كفاية','not enough energy') : T('مفيش وقت قبل النوم','no time before sleep')) + '</div></div>' +
          '<button class="d-btn" type="button" data-act="restore" data-id="' + d2.task.id + T('">رجّعها</button></div>','">Bring back</button></div>');
      });
    }
    h += '</div>';

    h += T('<button class="fab" type="button" data-act="add" aria-label="أضف مهمة">+</button>','<button class="fab" type="button" data-act="add" aria-label="Add task">+</button>');
    return h;
  }

  /* ---------- sheet ---------- */
  var sheetEl = document.getElementById('sheet');
  var sheetCard = document.getElementById('sheet-card');

  function openSheet(html) {
    sheetCard.innerHTML = html;
    sheetEl.setAttribute('aria-hidden', 'false');
  }
  function closeSheet() {
    sheetEl.setAttribute('aria-hidden', 'true');
    setTimeout(function () { if (sheetEl.getAttribute('aria-hidden') === 'true') sheetCard.innerHTML = ''; }, 300);
  }

  var draft = { weight: 'mid', mins: 30 };

  function addSheet() {
    draft = { weight: 'mid', mins: 30 };
    return T('<div class="grip"></div><h3>مهمة جديدة</h3>','<div class="grip"></div><h3>New task</h3>') +
      T('<p class="sub">اسمها وقد إيه تقيلة، وباسل وذ أس يحطها في أحسن ساعة في طاقتك.</p>','<p class="sub">Its name and how heavy it is, and Basel With Us places it in the best hour of your energy.</p>') +
      T('<div class="field"><input type="text" id="t-title" placeholder="مثال: أخلّص العرض" autocomplete="off"></div>','<div class="field"><input type="text" id="t-title" placeholder="e.g. finish the presentation" autocomplete="off"></div>') +
      T('<div class="field"><div class="field-label">قد إيه تقيلة؟</div><div class="chips" id="w-chips">','<div class="field"><div class="field-label">How heavy is it?</div><div class="chips" id="w-chips">') +
        Object.keys(WEIGHT).map(function (k) {
          return '<button type="button" class="chip' + (k === 'mid' ? ' is-on' : '') + '" data-w="' + k + '">' + WEIGHT[k].label + '</button>';
        }).join('') + '</div></div>' +
      T('<div class="field"><div class="field-label">هتاخد وقت قد إيه؟</div><div class="chips" id="m-chips">','<div class="field"><div class="field-label">How long will it take?</div><div class="chips" id="m-chips">') +
        [15, 30, 60, 120].map(function (m) {
          return '<button type="button" class="chip' + (m === 30 ? ' is-on' : '') + '" data-m="' + m + '">' + dur(m) + '</button>';
        }).join('') + '</div></div>' +
      '<div class="err" id="t-err"></div>' +
      T('<button class="cta" type="button" id="t-add">ضيفها لليوم</button>','<button class="cta" type="button" id="t-add">Add to today</button>');
  }

  function taskSheet(id) {
    var p = planDay(state);
    var t = state.tasks.filter(function (x) { return x.id === id; })[0];
    if (!t) return '';
    var b = p.blocks.filter(function (x) { return x.type === 'task' && x.task.id === id; })[0];
    var meta = b ? (hhmmAr(b.start) + ' — ' + hhmmAr(b.end) + ' · ' + ar(b.cost) + T(' وحدة طاقة',' energy'))
                 : T('مش داخلة في خطة النهاردة','Not in today\'s plan');
    return '<div class="grip"></div><h3>' + esc(t.title) + '</h3>' +
      '<p class="sub">' + meta + '</p>' +
      '<div class="meta-line"><span class="tag">' + WEIGHT[t.weight].label + '</span><span class="tag">' + dur(t.mins) + '</span></div>' +
      '<button class="cta" type="button" data-act="start" data-id="' + t.id + '">' + (state.running && state.running.id === t.id ? T('وقّف العداد','Stop timer') : T('ابدأ دلوقتي','Start now')) + '</button>' +
      '<div class="btn-row"><button class="cta ghost" type="button" data-act="done" data-id="' + t.id + T('">خلصتها</button>','">Done</button>') +
      '<button class="cta ghost" type="button" data-act="defer" data-id="' + t.id + T('">أجّلها لبكرة</button></div>','">Move to tomorrow</button></div>') +
      (window.IQAA_TASK_EXTRA ? window.IQAA_TASK_EXTRA(t) : '') +
      '<button class="cta danger" type="button" data-act="delete" data-id="' + t.id + T('" style="margin-top:10px">امسحها</button>','" style="margin-top:10px">Delete</button>');
  }

  function helpSheet() {
    return T('<div class="grip"></div><h3>إزاي باسل وذ أس بيشتغل</h3>','<div class="grip"></div><h3>How Basel With Us works</h3>') +
      T('<p class="sub">ثلاث قواعد بس، وكلها مبنية على إن اليوم ٢٤ ساعة مش قايمة مفتوحة.</p>','<p class="sub">Three simple rules, all built on the idea that a day is 24 hours, not an open list.</p>') +
      T('<div class="rule"><div class="rule-n">١</div><div class="rule-t"><b>طاقتك عملة.</b> كل مهمة ليها تمن بالطاقة، مش بالوقت بس. أول ما الطاقة تخلص، باسل وذ أس بيقولك خلاص بدل ما يكدّس.</div></div>','<div class="rule"><div class="rule-n">1</div><div class="rule-t"><b>Your energy is currency.</b> Every task has a price in energy, not just time. Once energy runs out, Basel With Us tells you to stop instead of piling up.</div></div>') +
      T('<div class="rule"><div class="rule-n">٢</div><div class="rule-t"><b>النوم محجوز.</b> وقت النوم مش بيتاخد منه ولا دقيقة. اللي مش هيلحق، بيتحوّل لبكرة لوحده.</div></div>','<div class="rule"><div class="rule-n">2</div><div class="rule-t"><b>Sleep is booked.</b> Not a single minute is taken from sleep time. Whatever doesn\'t fit moves to tomorrow on its own.</div></div>') +
      T('<div class="rule"><div class="rule-n">٣</div><div class="rule-t"><b>التقيل في الذروة.</b> نفس المهمة بتاخد طاقة أقل في أول ٣ ساعات بعد ما تصحى، فباسل وذ أس بيرتّب على كده.</div></div>','<div class="rule"><div class="rule-n">3</div><div class="rule-t"><b>Heavy at peak.</b> The same task costs less energy in the first 3 hours after you wake up, so Basel With Us orders accordingly.</div></div>') +
      T('<button class="cta ghost" type="button" data-act="settings" style="margin-top:6px">تعديل وقت النوم والصحيان</button>','<button class="cta ghost" type="button" data-act="settings" style="margin-top:6px">Edit sleep and wake times</button>');
  }

  function installSheet() {
    return T('<div class="grip"></div><h3>ثبّت باسل وذ أس على موبايلك</h3>','<div class="grip"></div><h3>Install Basel With Us on your phone</h3>') +
      T('<p class="sub">يفتح زي أي تطبيق، بأيقونته، من غير ما تدور على اللينك تاني.</p>','<p class="sub">Opens like any app, with its own icon, without searching for the link again.</p>') +
      T('<div class="rule"><div class="rule-n">١</div><div class="rule-t"><b>آيفون (سفاري):</b> زرار المشاركة تحت ← «إضافة إلى الشاشة الرئيسية».</div></div>','<div class="rule"><div class="rule-n">1</div><div class="rule-t"><b>iPhone (Safari):</b> the Share button below, then "Add to Home Screen".</div></div>') +
      T('<div class="rule"><div class="rule-n">٢</div><div class="rule-t"><b>أندرويد (كروم):</b> النقط الثلاثة فوق ← «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».</div></div>','<div class="rule"><div class="rule-n">2</div><div class="rule-t"><b>Android (Chrome):</b> the three dots above, then "Install app" or "Add to Home Screen".</div></div>') +
      T('<div class="rule"><div class="rule-n">٣</div><div class="rule-t"><b>جوه تيك توك أو واتساب:</b> افتح اللينك في كروم الأول، وبعدين ثبّت.</div></div>','<div class="rule"><div class="rule-n">3</div><div class="rule-t"><b>Inside TikTok or WhatsApp:</b> open the link in Chrome first, then install.</div></div>') +
      T('<button class="cta" type="button" data-act="close">تمام</button>','<button class="cta" type="button" data-act="close">OK</button>');
  }

  /* ---------- toast ---------- */
  var toastEl = document.getElementById('toast');
  var toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('on'); }, 2200);
  }

  /* ---------- render ---------- */
  var focusId = null;

  function render() {
    var root = document.getElementById('app');
    var wrap = document.getElementById('rail-wrap');
    var keepScroll = wrap ? wrap.scrollTop : null;
    root.innerHTML = state.setup ? (window.IQAA_VIEW ? window.IQAA_VIEW() : dayView()) : setupView();
    if (state.setup) {
      var w2 = document.getElementById('rail-wrap');
      if (w2) {
        if (keepScroll === null) {
          var p = planDay(state);
          var now = nowMinutes();
          w2.scrollTop = (now > p.wake && now < p.sleep) ? Math.max(0, (now - p.wake) / 60 * HOUR_H - 90) : 0;
        } else {
          w2.scrollTop = keepScroll;
        }
      }
    }
    bind();
    if (focusId) {
      var w3 = document.getElementById('rail-wrap');
      var blk = document.querySelector('.block[data-id="' + focusId + '"]');
      if (w3 && blk) w3.scrollTop = Math.max(0, blk.offsetTop - 90);
      focusId = null;
    }
  }

  /* ---------- events ---------- */
  function bind() {
    var root = document.getElementById('app');

    // setup screen
    var startBtn = document.getElementById('s-start');
    if (startBtn) {
      var en = 'normal';
      var seg = document.getElementById('s-energy');
      seg.addEventListener('click', function (e) {
        var b = e.target.closest('[data-energy]');
        if (!b) return;
        en = b.getAttribute('data-energy');
        Array.prototype.forEach.call(seg.querySelectorAll('.chip'), function (c) { c.classList.toggle('is-on', c === b); });
      });
      startBtn.addEventListener('click', function () {
        var wake = document.getElementById('s-wake').value || '07:00';
        var sleep = document.getElementById('s-sleep').value || '23:30';
        var err = document.getElementById('s-err');
        if (toMin(sleep) <= toMin(wake)) {
          err.textContent = T('وقت النوم لازم يكون بعد وقت الصحيان.','Bedtime must be after wake-up time.');
          return;
        }
        state.setup = { wake: wake, sleep: sleep, energy: en };
        state.day = todayKey();
        save();
        render();
      });
      return;
    }
  }

  // one delegated listener for the whole app (attached once, at boot)
  function bindApp() {
    document.getElementById('app').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var el = e.target.closest('[data-act]');
      if (!el) return;
      e.preventDefault();
      el.click();
    });
    document.getElementById('app').addEventListener('click', function (e) {
      var el = e.target.closest('[data-act]');
      if (!el) return;
      var act = el.getAttribute('data-act');
      var id = el.getAttribute('data-id');

      if (act === 'add') { openSheet(addSheet()); bindSheet(); }
      else if (act === 'help') { openSheet(helpSheet()); }
      else if (act === 'task') { openSheet(taskSheet(id)); }
      else if (act === 'scroll-deferred') {
        var d = document.getElementById('deferred');
        if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      else if (act === 'done') { markDone(id); }
      else if (act === 'defer') { deferTask(id); }
      else if (act === 'delete') { deleteTask(id); }
      else if (act === 'restore') { restoreTask(id); }
      else if (act === 'start') { toggleRun(id); }
      else if (act === 'settings') { state.setup = null; save(); closeSheet(); render(); }
      else if (act === 'close') { closeSheet(); }
      else if (act === 'install') {
        if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt = null; var pill = document.getElementById('pill'); if (pill) pill.remove(); }
        else { openSheet(installSheet()); }
      }
    });
  }

  function bindSheet() {
    var card = sheetCard;
    var wch = card.querySelector('#w-chips');
    var mch = card.querySelector('#m-chips');
    if (wch) wch.addEventListener('click', function (e) {
      var b = e.target.closest('[data-w]'); if (!b) return;
      draft.weight = b.getAttribute('data-w');
      Array.prototype.forEach.call(wch.querySelectorAll('.chip'), function (c) { c.classList.toggle('is-on', c === b); });
    });
    if (mch) mch.addEventListener('click', function (e) {
      var b = e.target.closest('[data-m]'); if (!b) return;
      draft.mins = +b.getAttribute('data-m');
      Array.prototype.forEach.call(mch.querySelectorAll('.chip'), function (c) { c.classList.toggle('is-on', c === b); });
    });
    var addBtn = card.querySelector('#t-add');
    if (addBtn) {
      var submit = function () {
        var input = card.querySelector('#t-title');
        var title = (input.value || '').trim();
        if (!title) { card.querySelector('#t-err').textContent = T('اكتب اسم المهمة الأول.','Write the task name first.'); input.focus(); return; }
        var nt = { id: uid(), title: title, weight: draft.weight, mins: draft.mins, status: 'planned', createdAt: Date.now() };
        state.tasks.push(nt);
        focusId = nt.id;
        save();
        closeSheet();
        render();
        toast(T('ضفناها وحطيناها في خطة اليوم','Added and placed in today\'s plan'));
      };
      addBtn.addEventListener('click', submit);
      card.querySelector('#t-title').addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
      setTimeout(function () { var i = card.querySelector('#t-title'); if (i) i.focus(); }, 120);
    }
  }

  function markDone(id) {
    var t = state.tasks.filter(function (x) { return x.id === id; })[0];
    if (!t) return;
    t.status = 'done';
    if (!Array.isArray(state.doneLog)) state.doneLog = [];
    state.doneLog.push({ title: t.title, mins: t.mins || 0, weight: t.weight, ts: Date.now() });
    if (state.doneLog.length > 500) state.doneLog = state.doneLog.slice(-500);
    if (state.running && state.running.id === id) state.running = null;
    save(); closeSheet(); render(); toast(T('تمام. واحدة خلصت.','Done. One less.'));
  }
  function deferTask(id) {
    var t = state.tasks.filter(function (x) { return x.id === id; })[0];
    if (!t) return;
    t.status = 'deferred';
    if (state.running && state.running.id === id) state.running = null;
    save(); closeSheet(); render(); toast(T('حوّلناها لبكرة','Moved to tomorrow'));
  }
  function deleteTask(id) {
    state.tasks = state.tasks.filter(function (x) { return x.id !== id; });
    if (state.running && state.running.id === id) state.running = null;
    save(); closeSheet(); render(); toast(T('اتمسحت','Deleted'));
  }
  function restoreTask(id) {
    var t = state.tasks.filter(function (x) { return x.id === id; })[0];
    if (!t) return;
    t.status = 'planned';
    focusId = id;
    save(); render();
    var p = planDay(state);
    var back = p.blocks.some(function (b) { return b.type === 'task' && b.task.id === id; });
    toast(back ? T('رجّعناها لليوم','Brought back to today') : T('رجّعناها بس اليوم لسه مش كفاية','Brought back, but today still doesn\'t fit'));
  }
  function toggleRun(id) {
    if (state.running && state.running.id === id) state.running = null;
    else state.running = { id: id, at: Date.now() };
    save(); closeSheet(); render();
  }

  /* ---------- sheet wiring ---------- */
  sheetEl.addEventListener('click', function (e) {
    var act = e.target.closest('[data-act]');
    if (e.target.getAttribute('data-close') || e.target === sheetEl) { closeSheet(); return; }
    if (!act) return;
    var a = act.getAttribute('data-act'), id = act.getAttribute('data-id');
    if (a === 'done') markDone(id);
    else if (a === 'defer') deferTask(id);
    else if (a === 'delete') deleteTask(id);
    else if (a === 'start') toggleRun(id);
    else if (a === 'close') closeSheet();
    else if (a === 'install') { if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt = null; } closeSheet(); }
  });

  /* ---------- install ---------- */
  var deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    if (state.setup && !document.getElementById('pill')) {
      var b = document.createElement('button');
      b.id = 'pill';
      b.className = 'install-pill';
      b.setAttribute('data-act', 'install');
      b.innerHTML = T('<span>⤓</span> ثبّت التطبيق','<span>⤓</span> Install the app');
      b.addEventListener('click', function () {
        if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt = null; b.remove(); }
        else { openSheet(installSheet()); }
      });
      document.body.appendChild(b);
    }
  });
  window.addEventListener('appinstalled', function () {
    var b = document.getElementById('pill'); if (b) b.remove();
    toast(T('باسل وذ أس اتثبت على موبايلك','Basel With Us is installed on your phone'));
  });

  /* ---------- library bridge ---------- */
  window.IQAA = {
    state: state, save: save, render: render, planDay: planDay, toast: toast,
    esc: esc, ar: ar, dur: dur, pl: pl, hhmm: hhmm, hhmmAr: hhmmAr, uid: uid,
    todayKey: todayKey, nowMinutes: nowMinutes, toMin: toMin,
    openSheet: openSheet, closeSheet: closeSheet, addSheet: addSheet, bindSheet: bindSheet,
    sheetCard: sheetCard, WEIGHT: WEIGHT, ENERGY: ENERGY, dayView: dayView
  };

  /* ---------- boot ---------- */
  rollover();
  bindApp();
  render();

  // keep T('دلوقتي','now') fresh
  setInterval(function () {
    if (!state.setup) return;
    if (document.querySelector('.sheet[aria-hidden="false"]')) return;
    render();
  }, 60000);

  // service worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
