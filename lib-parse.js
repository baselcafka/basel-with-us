/* باسل وذ أس — محلل الأوامر العربية (مصري) على الجهاز، من غير أي سيرفر */
(function (root) {
  'use strict';

  var W2N = {
    'واحد': 1, 'واحده': 1, 'وحده': 1, 'اتنين': 2, 'اثنين': 2, 'ثنتين': 2, 'تنتين': 2,
    'تلاته': 3, 'ثلاثه': 3, 'تلات': 3, 'اربعه': 4, 'اربع': 4, 'خمسه': 5, 'خمس': 5, 'سته': 6, 'ست': 6,
    'سبعه': 7, 'سبع': 7, 'تمانيه': 8, 'ثمانيه': 8, 'تمن': 8, 'تسعه': 9, 'تسع': 9, 'عشره': 10, 'عشر': 10,
    'احداشر': 11, 'حداشر': 11, 'اتناشر': 12, 'اثناشر': 12,
    'عشرين': 20, 'تلاتين': 30, 'ثلاثين': 30, 'اربعين': 40, 'خمسين': 50
  };
  var NUMW = Object.keys(W2N).sort(function (a, b) { return b.length - a.length; }).join('|');
  var NUM = '(\\d{1,3}|' + NUMW + ')';
  var FRAC = '(نص|نصف|ربع|تلت|ثلث)';
  var DAYPART = '(صباحا|الصبح|صبحا|الصبحيه|الفجر|فجرا|الضهر|ضهرا|الظهر|ظهرا|العصر|عصرا|المغرب|مساء|مساءا|بالليل|الليل|ليلا|بليل)';
  var WEEK = { 'السبت': 6, 'الاحد': 0, 'الاتنين': 1, 'الاثنين': 1, 'التلات': 2, 'الثلاثاء': 2, 'التلاثاء': 2, 'الاربع': 3, 'الاربعاء': 3, 'الخميس': 4, 'الجمعه': 5 };
  var WEEKRE = Object.keys(WEEK).join('|');

  function numVal(s) { return /^\d+$/.test(s) ? +s : (W2N[s] || 0); }
  function fracVal(s) { return s === 'ربع' ? 15 : (s === 'تلت' || s === 'ثلث') ? 20 : 30; }

  // length-preserving normalisation so match indexes also work on the readable text
  function stripMarks(s) { return String(s || '').replace(/[\u064B-\u065F\u0670\u0640]/g, ''); }
  function digits(s) {
    return s.replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
            .replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); });
  }
  function norm(light) {
    return digits(light).replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[،؛؟?!.,"«»]/g, ' ').toLowerCase();
  }

  function cut(str, spans) {
    spans = spans.filter(Boolean).sort(function (a, b) { return b[0] - a[0]; });
    spans.forEach(function (sp) { str = str.slice(0, sp[0]) + ' ' + str.slice(sp[1]); });
    return str;
  }

  function parseRelative(n) {
    var m = new RegExp('بعد\\s+' + FRAC + '\\s+ساعه').exec(n);
    if (m) return { span: [m.index, m.index + m[0].length], mins: fracVal(m[1]) };
    m = new RegExp('بعد\\s+(?:' + NUM + '\\s+)?(ساعتين|دقيقتين|يومين|ساعه|ساعات|دقيقه|دقايق|يوم|ايام|اسبوع)(?:\\s*و\\s*' + FRAC + ')?').exec(n);
    if (!m) return null;
    var cnt = m[1] ? numVal(m[1]) : 1, u = m[2], mins;
    if (u === 'ساعتين') { cnt = 2; u = 'ساعه'; }
    if (u === 'دقيقتين') { cnt = 2; u = 'دقيقه'; }
    if (u === 'يومين') { cnt = 2; u = 'يوم'; }
    if (/^ساع/.test(u)) mins = cnt * 60;
    else if (/^دقي|^دقا/.test(u)) mins = cnt;
    else if (/^يوم|^ايام/.test(u)) mins = cnt * 1440;
    else mins = cnt * 10080;
    if (m[3]) mins += (/^ساع/.test(u)) ? fracVal(m[3]) : 0;
    if (!mins) return null;
    return { span: [m.index, m.index + m[0].length], mins: mins };
  }

  function parseClock(n) {
    var re1 = new RegExp('(?:الساعه|ساعه)\\s+' + NUM + '(?::(\\d{2}))?(?:\\s*و\\s*(?:' + FRAC + '|(\\d{1,2})))?(?:\\s+الا\\s+(?:' + FRAC + '|(\\d{1,2})))?(?:\\s+' + DAYPART + ')?');
    var m = re1.exec(n), h, mi, dp;
    if (!m) {
      var re2 = new RegExp('(\\d{1,2}):(\\d{2})(?:\\s+' + DAYPART + ')?');
      m = re2.exec(n);
      if (m) { h = +m[1]; mi = +m[2]; dp = m[3]; }
      else {
        var re3 = new RegExp('(?:^|\\s)' + NUM + '(?:\\s*و\\s*' + FRAC + ')?\\s+' + DAYPART);
        m = re3.exec(n);
        if (!m) return null;
        h = numVal(m[1]); mi = m[2] ? fracVal(m[2]) : 0; dp = m[3];
        var st = m.index + (/^\s/.test(m[0]) ? 1 : 0);
        return fin(h, mi, dp, [st, m.index + m[0].length]);
      }
      return fin(h, mi, dp, [m.index, m.index + m[0].length]);
    }
    h = numVal(m[1]); mi = 0;
    if (m[2]) mi = +m[2];
    else if (m[3]) mi = fracVal(m[3]);
    else if (m[4]) mi = +m[4];
    else if (m[5]) { mi = 60 - fracVal(m[5]); h = h - 1; if (h < 0) h = 23; }
    else if (m[6]) { mi = 60 - (+m[6]); h = h - 1; if (h < 0) h = 23; }
    return fin(h, mi, m[7], [m.index, m.index + m[0].length]);
    function fin(hh, mm, part, span) {
      if (hh > 24 || mm > 59) return null;
      return { h: hh, m: mm, part: part || null, span: span };
    }
  }

  function partKind(p) {
    if (!p) return null;
    if (/صبح|صباح|فجر/.test(p)) return 'am';
    if (/ضهر|ظهر/.test(p)) return 'noon';
    if (/عصر/.test(p)) return 'pm';
    return 'night'; // مغرب، مساء، ليل
  }

  function resolveHour(h, part, hasDate, base, mi, dayOff) {
    var kind = partKind(part);
    if (h > 12 || h === 0) return [h % 24];
    if (kind === 'am') return [h === 12 ? 0 : h];
    if (kind === 'noon') return [h === 12 ? 12 : (h < 6 ? h + 12 : h)];
    if (kind === 'pm') return [h === 12 ? 12 : h + 12];
    if (kind === 'night') {
      if (h === 12) return [0];
      return [h >= 6 ? h + 12 : h];
    }
    if (hasDate) {
      if (h === 12) return [12];
      return [h >= 5 ? h : h + 12];
    }
    return [h % 12, h % 12 + 12];
  }

  function parseDate(n) {
    var m;
    if ((m = /بعد\s+بكر[هة]|بعد بكره/.exec(n))) return { off: 2, span: [m.index, m.index + m[0].length] };
    if ((m = /بكر[هة]/.exec(n))) return { off: 1, span: [m.index, m.index + m[0].length] };
    if ((m = /النهارد[هة]|النهارده|الليله|الليلة/.exec(n))) return { off: 0, span: [m.index, m.index + m[0].length], today: true };
    if ((m = new RegExp('(?:يوم\\s+)?(' + WEEKRE + ')').exec(n))) return { week: WEEK[m[1]], span: [m.index, m.index + m[0].length] };
    return null;
  }

  function buildTime(n, now) {
    var rel = parseRelative(n);
    if (rel) {
      return { at: now.getTime() + rel.mins * 60000, spans: [rel.span], rel: true, mins: rel.mins };
    }
    var clk = parseClock(n);
    var dt = parseDate(n);
    if (!clk) {
      if (dt) return null; // date alone isn't enough
      return null;
    }
    var spans = [clk.span];
    if (dt) spans.push(dt.span);
    var base = new Date(now.getTime());
    var offDays = 0;
    if (dt && dt.off != null) offDays = dt.off;
    else if (dt && dt.week != null) {
      offDays = (dt.week - base.getDay() + 7) % 7;
      if (offDays === 0 && (clk.h < base.getHours())) offDays = 7;
    }
    var gp = clk.part || ((/(?:^|\s)(?:ال)?(?:فجر|صبح)/.test(n) ? 'الفجر' : null));
    var hours = resolveHour(clk.h, gp, !!dt && !dt.today, base, clk.m, offDays);
    var best = null;
    hours.forEach(function (hh) {
      var d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offDays, hh, clk.m, 0, 0);
      if (d.getTime() <= now.getTime() + 20000 && !(dt && dt.week != null)) {
        if (!dt || dt.off === 0 || dt.today) d = new Date(d.getTime() + 0);
      }
      if (best === null || (d > now && (best <= now || d < best))) best = d;
    });
    if (best.getTime() <= now.getTime() && !(dt && (dt.off === 2 || dt.off === 1))) {
      if (!dt || dt.today) { best = new Date(best.getTime() + 86400000); }
    }
    return { at: best.getTime(), spans: spans, rel: false, explicitDate: !!dt };
  }

  function parseDuration(n) {
    var m = new RegExp(FRAC + '\\s+ساعه').exec(n);
    if (m) return { mins: fracVal(m[1]), span: [m.index, m.index + m[0].length] };
    m = new RegExp('(?:' + NUM + '\\s+)?(ساعتين|دقيقتين|ساعه|ساعات|دقيقه|دقايق)(?:\\s*و\\s*' + FRAC + ')?').exec(n);
    if (!m) return null;
    var c = m[1] ? numVal(m[1]) : 1, u = m[2], mins;
    if (u === 'ساعتين') { c = 2; u = 'ساعه'; }
    if (u === 'دقيقتين') { c = 2; u = 'دقيقه'; }
    mins = /^ساع/.test(u) ? c * 60 + (m[3] ? fracVal(m[3]) : 0) : c;
    return { mins: mins, span: [m.index, m.index + m[0].length] };
  }


  /* ---- English command parsing (on-device, same intents) ---- */
  var E2N = { 'a':1,'an':1,'one':1,'two':2,'three':3,'four':4,'five':5,'six':6,'seven':7,'eight':8,'nine':9,'ten':10,'eleven':11,'twelve':12,'thirteen':13,'fourteen':14,'fifteen':15,'sixteen':16,'seventeen':17,'eighteen':18,'nineteen':19,'twenty':20,'thirty':30,'forty':40,'fifty':50 };
  var ENUM = '(\\d{1,3}|a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty)';
  var EWEEK = { 'sunday':0, 'monday':1, 'tuesday':2, 'wednesday':3, 'thursday':4, 'friday':5, 'saturday':6 };

  function enumVal(w) { return /^\d+$/.test(w) ? +w : (E2N[w] || 0); }

  function enRelative(n) {
    var m = /in\s+half\s+an?\s+hour/.exec(n);
    if (m) return { span: [m.index, m.index + m[0].length], mins: 30 };
    m = new RegExp('in\\s+(?:an?\\s+hour\\s+and\\s+a\\s+half|' + ENUM + '\\s+(?:and\\s+a\\s+half\\s+)?(minutes?|mins?|hours?|hrs?|days?|weeks?))').exec(n);
    if (!m) return null;
    if (/hour\s+and\s+a\s+half/.test(m[0])) return { span: [m.index, m.index + m[0].length], mins: 90 };
    var cnt = m[1] ? enumVal(m[1]) : 1, u = m[2], mins;
    if (/^h/.test(u)) { mins = cnt * 60; if (/and a half/.test(m[0])) mins += 30; }
    else if (/^d/.test(u)) mins = cnt * 1440;
    else if (/^w/.test(u)) mins = cnt * 10080;
    else mins = cnt;
    if (!mins) return null;
    return { span: [m.index, m.index + m[0].length], mins: mins };
  }

  function enClock(n) {
    var m = new RegExp('(?:at\\s+)?(\\d{1,2})(?::(\\d{2}))?\\s*(a\\.?m\\.?|p\\.?m\\.?)(?![a-z])').exec(n);
    if (m) return fin(+m[1], m[2] ? +m[2] : 0, m[3][0] === 'a' ? 'am' : 'pm', [m.index, m.index + m[0].length]);
    m = /at\s+(\d{1,2})(?::(\d{2}))?(?!\d)/.exec(n);
    if (m) return fin(+m[1], m[2] ? +m[2] : 0, null, [m.index, m.index + m[0].length]);
    m = /(?:^|\s)(\d{1,2}):(\d{2})(?!\d)/.exec(n);
    if (m) return fin(+m[1], +m[2], null, [m.index, m.index + m[0].length]);
    m = new RegExp('(?:at\\s+)' + ENUM + '\\s+(o\'clock)').exec(n);
    if (m) return fin(enumVal(m[1]), 0, null, [m.index, m.index + m[0].length]);
    return null;
    function fin(h, mi, part, span) {
      if (h > 24 || mi > 59) return null;
      return { h: h, m: mi, part: part, span: span };
    }
  }

  function enDate(n) {
    var m;
    if ((m = /day after tomorrow/.exec(n))) return { off: 2, span: [m.index, m.index + m[0].length] };
    if ((m = /tomorrow/.exec(n))) return { off: 1, span: [m.index, m.index + m[0].length] };
    if ((m = /tonight|today|this (morning|evening|afternoon)/.exec(n))) return { off: 0, span: [m.index, m.index + m[0].length], today: true };
    if ((m = /(?:on\s+)?(next\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)/.exec(n))) {
      return { week: EWEEK[m[2]], next: !!m[1], span: [m.index, m.index + m[0].length] };
    }
    return null;
  }

  function enDuration(n) {
    var m = /half\s+an?\s+hour/.exec(n);
    if (m) return { mins: 30, span: [m.index, m.index + m[0].length] };
    m = /an?\s+hour\s+and\s+a\s+half/.exec(n);
    if (m) return { mins: 90, span: [m.index, m.index + m[0].length] };
    m = new RegExp(ENUM + '\\s+(minutes?|mins?|hours?|hrs?)').exec(n);
    if (!m) return null;
    var c = enumVal(m[1]), u = m[2];
    return { mins: /^h/.test(u) ? c * 60 : c, span: [m.index, m.index + m[0].length] };
  }

  function enBuildTime(n, now) {
    var rel = enRelative(n);
    if (rel) return { at: now.getTime() + rel.mins * 60000, spans: [rel.span], rel: true, mins: rel.mins };
    var clk = enClock(n);
    var dt = enDate(n);
    if (!clk) return null;
    var spans = [clk.span];
    if (dt) spans.push(dt.span);
    var base = new Date(now.getTime());
    var offDays = 0;
    if (dt && dt.off != null) offDays = dt.off;
    else if (dt && dt.week != null) {
      offDays = (dt.week - base.getDay() + 7) % 7;
      if (offDays === 0 || dt.next) { if (offDays === 0 || dt.next) offDays = dt.next ? offDays + 7 : (clk.h * 60 + clk.m <= base.getHours() * 60 + base.getMinutes() ? 7 : 0); }
    }
    var cands = [];
    if (clk.part === 'am') cands = [clk.h % 12 === 12 ? 0 : clk.h % 12 === clk.h ? clk.h : clk.h % 12];
    if (clk.part === 'am') cands = [clk.h === 12 ? 0 : clk.h];
    else if (clk.part === 'pm') cands = [clk.h === 12 ? 12 : (clk.h % 12) + 12];
    else if (clk.h > 12 || clk.h === 0) cands = [clk.h % 24];
    else if (dt && !dt.today) cands = [clk.h === 12 ? 12 : (clk.h >= 5 && clk.h < 12 ? clk.h : clk.h % 12), (clk.h % 12) + 12];
    else cands = [clk.h % 12, (clk.h % 12) + 12];
    var best = null;
    cands.forEach(function (hh) {
      var d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offDays, hh, clk.m, 0, 0);
      if (best === null || (d > now && (best <= now || d < best))) best = d;
    });
    if (best.getTime() <= now.getTime() && (!dt || dt.today)) best = new Date(best.getTime() + 86400000);
    return { at: best.getTime(), spans: spans, rel: false, explicitDate: !!dt };
  }

  var EN_TRIG = /(remind me( to)?|wake me( up)?|set|add|log|record|write down|please|an? alarm( for)?|a reminder( to)?|timer for|alarm)/g;

  function enTitle(light, spans) {
    var t = cut(light, spans);
    t = t.replace(/[\u0600-\u06FF]+/g, ' ');
    var mm, re = EN_TRIG;
    while ((mm = re.exec(t.toLowerCase()))) { t = t.slice(0, mm.index) + ' ' + t.slice(mm.index + mm[0].length); re.lastIndex = 0; }
    t = t.replace(/^[\s:\-–,.]+/, '').replace(/\s+/g, ' ').trim();
    t = t.replace(/^(to|task|a|i need to|i have to|i will|i'll|my|the)\s+/i, '').replace(/^(to|task|a|i need to|i have to|i will|i'll|my|the)\s+/i, '').trim();
    t = t.replace(/\s+(at|in|on|for|every|by)$/, '').trim();
    return t;
  }

  function parseEnglish(light, now) {
    var n = light.toLowerCase();
    var m;
    if (/(my alarms|show( me)?( my)? alarms|list( my)? alarms|what alarms|any alarms)/.test(n)) return { raw: light, intent: 'list-alarms' };
    if (/(my (plan|schedule|tasks)|show( me)?( my)? (plan|tasks|day)|what'?s (left|remaining|on today)|what do i have today|my day)/.test(n)) return { raw: light, intent: 'list-tasks' };
    if (/(cancel|delete|clear|remove)\s+(all\s+)?(my\s+)?(alarms|reminders)/.test(n)) return { raw: light, intent: 'clear-alarms' };
    if ((m = /(?:cancel|delete|remove)\s+(?:the\s+|my\s+)?(?:alarm|reminder)\s*(.*)/.exec(n))) {
      var tm = enBuildTime(m[1], now);
      return { raw: light, intent: 'cancel-alarm', at: tm ? tm.at : null, hint: m[1].trim() };
    }
    if ((m = /^(?:done|finished|completed|i finished|i did|i'?ve done)\s+(.+)/.exec(n))) return { raw: light, intent: 'done', hint: light.slice(light.toLowerCase().indexOf(m[1])).trim() };
    if ((m = /(?:start|begin)\s+(?:a\s+|my\s+)?(pomodoro|52[\/ ]?17|deep( focus| work| session)?|focus)/.exec(n))) {
      return { raw: light, intent: 'timer-preset', preset: /52/.test(m[1]) ? 'f52' : /deep|focus/.test(m[1]) ? 'deep' : 'pomodoro' };
    }
    if (/(timer|countdown)/.test(n)) {
      var d = enRelative(n) || enDuration(n);
      if (d) return { raw: light, intent: 'timer', mins: d.mins, at: now.getTime() + d.mins * 60000 };
    }
    var isAlarm = /(wake me|alarm|ring me)/.test(n);
    var isRemind = /(remind me|reminder|remember to|don'?t let me forget)/.test(n);
    var isNote = /(note|idea)/.test(n);
    var isTaskVerb = /(add|log|record|write down|i need to|i have to|i will|i'?ll|todo|to-do|new task)/.test(n);
    var repM = /(every day|daily|every morning|every evening)/.exec(n);
    var repeat = repM ? 'daily' : null;
    var tmx = enBuildTime(n, now);
    if (isAlarm || isRemind || (tmx && !isTaskVerb && !isNote)) {
      if (!tmx) return { raw: light, intent: 'need-time', type: isAlarm ? 'alarm' : 'reminder', title: enTitle(light, []) };
      var spans = tmx.spans.slice();
      if (repM) spans.push([repM.index, repM.index + repM[0].length]);
      var title = enTitle(light, spans);
      var type = isAlarm && !isRemind ? 'alarm' : 'reminder';
      if (!title) title = type === 'alarm' ? 'Alarm' : 'Reminder';
      return { raw: light, intent: 'alarm', type: type, title: title, at: tmx.at, repeat: repeat };
    }
    if (isNote && !tmx) return { raw: light, intent: 'capture', title: enTitle(light, []) || light };
    if (isTaskVerb) {
      var spans2 = [];
      var heavy = /(heavy|hard|difficult|tough)/.exec(n), lightw = /(light|easy|simple|quick)/.exec(n);
      var weight = heavy ? 'heavy' : lightw ? 'light' : 'mid';
      if (heavy) spans2.push([heavy.index, heavy.index + heavy[0].length]);
      if (lightw) spans2.push([lightw.index, lightw.index + lightw[0].length]);
      var dur = tmx ? null : enDuration(n);
      if (dur) spans2.push(dur.span);
      if (tmx) spans2 = spans2.concat(tmx.spans);
      var t2 = enTitle(light, spans2);
      if (!t2) return { raw: light, intent: 'unknown' };
      var mins = dur ? Math.max(5, Math.min(240, dur.mins)) : 30;
      mins = Math.round(mins / 5) * 5;
      return { raw: light, intent: 'task', title: t2, weight: weight, mins: mins, at: tmx ? tmx.at : null };
    }
    return { raw: light, intent: 'unknown' };
  }

  var TRIGGERS = [
    /فكرني|ذكرني|ذكرلي|فكرلي|فكرنى/,
    /صحيني|صحيني|نبهني|رنلي/,
    /(?:اضبط|ظبط|اعمل|ضيف|سجل|حط)(?:\s*لي|\s*لى|\s*ل)?\s+(?:منبه|تذكير|عداد|تايمر|مؤقت)/,
    /(?:سجل|ضيف|اضف|حط|اكتب|ضيفلي|سجلي|اضيف)(?:\s*لي|\s*لى|\s*ل)?(?:\s+مهمه)?/
  ];

  function parse(text, nowDate) {
    var now = nowDate || new Date();
    var light = stripMarks(text).replace(/\s+/g, ' ').trim();
    var n = norm(light);
    var out = { raw: light, intent: 'unknown' };
    if (!n.trim()) return out;
    if (!/[\u0600-\u06FF]/.test(light) && /[a-z]/i.test(light)) return parseEnglish(light, now);

    var m;
    // قوائم
    if (/(منبهاتي|تذكيراتي|ايه المنبهات|وريني المنبهات|المنبهات اللي|عندي ايه منبه|عندي منبهات)/.test(n)) return { raw: light, intent: 'list-alarms' };
    if (/(خطتي|جدولي|مهامي|عندي ايه النهارد[هة]|ايه المتبقي|ايه اللي فاضل|ايه اللي ورايا|وريني اليوم)/.test(n)) return { raw: light, intent: 'list-tasks' };
    if (/(الغي|امسح|احذف|شيل)\s+(كل\s+)?(المنبهات|التذكيرات|منبهاتي)/.test(n)) return { raw: light, intent: 'clear-alarms' };
    if ((m = /(?:الغي|امسح|احذف|شيل)\s+(?:ال)?(?:منبه|تذكير)\s*(.*)/.exec(n))) {
      var tm = buildTime(m[1], now);
      return { raw: light, intent: 'cancel-alarm', at: tm ? tm.at : null, hint: m[1].trim() };
    }
    if ((m = /^(?:خلصت|خلصنا|انجزت|تم|خلص)\s+(.+)/.exec(n))) return { raw: light, intent: 'done', hint: light.slice(n.indexOf(m[1])).trim() };
    if ((m = /(?:ابدا|ابدأ|شغل|ابتدي|ابدء)\s*(?:لي\s*)?(بومودورو|بوموردو|52|٥٢|عميق|تركيز|عميقه)/.exec(n))) {
      return { raw: light, intent: 'timer-preset', preset: /52/.test(m[1]) ? 'f52' : /عميق|تركيز/.test(m[1]) ? 'deep' : 'pomodoro' };
    }
    // عداد
    if (/(عداد|تايمر|مؤقت)/.test(n)) {
      var rel = parseRelative(n.replace(/(?:^|\s)(عداد|تايمر|مؤقت)\s+(?=\d|ساع|دقي|نص|ربع|تلت)/, ' بعد '));
      var d = rel || (function () { var dd = parseDuration(n); return dd ? { mins: dd.mins } : null; })();
      if (d) return { raw: light, intent: 'timer', mins: d.mins, at: now.getTime() + d.mins * 60000 };
    }

    var isAlarm = /(صحيني|منبه|رنلي|رن لي)/.test(n);
    var isRemind = /(فكرني|ذكرني|ذكرلي|فكرلي|تذكير|نبهني|فكرنى)/.test(n);
    var isTaskVerb = /(سجل|ضيف|اضف|اضيف|اكتب|حط|هعمل|عايز اعمل|لازم|ضيفلي|سجلي)/.test(n);
    var isNote = /(ملاحظه|فكره|لاحظ|خاطر|ارمي)/.test(n);

    var repeat = /كل يوم|يوميا|كل صباح|كل صبح/.test(n) ? 'daily' : null;
    var repSpan = null;
    if ((m = /كل يوم|يوميا|كل صباح|كل صبح/.exec(n))) repSpan = [m.index, m.index + m[0].length];

    var tmx = buildTime(n, now);

    if (isAlarm || isRemind || (tmx && !isTaskVerb && !isNote)) {
      if (!tmx) return { raw: light, intent: 'need-time', type: isAlarm ? 'alarm' : 'reminder', title: titleOf(light, n, [], now) };
      var spans = tmx.spans.concat(repSpan ? [repSpan] : []);
      var title = titleOf(light, n, spans, now);
      var type = isAlarm && !isRemind ? 'alarm' : 'reminder';
      if (!title) title = type === 'alarm' ? 'منبه' : 'تذكير';
      return { raw: light, intent: 'alarm', type: type, title: title, at: tmx.at, repeat: repeat };
    }

    if (isNote && !tmx) {
      return { raw: light, intent: 'capture', title: titleOf(light, n, [], now) || light };
    }

    if (isTaskVerb || /(?:هذاكر|هشتغل|هخلص)/.test(n)) {
      var spans2 = [];
      var heavy = /(?:تقيله?|صعبه?|ثقيله?)/.exec(n), lightw = /(?:خفيفه?|بسيطه?|سهله?)/.exec(n);
      var weight = heavy ? 'heavy' : lightw ? 'light' : 'mid';
      if (heavy) spans2.push([heavy.index, heavy.index + heavy[0].length]);
      if (lightw) spans2.push([lightw.index, lightw.index + lightw[0].length]);
      var ex = /(?:مهمه|مهمة)\s+(?:تقيله|خفيفه)/.exec(n);
      var dur = tmx ? null : parseDuration(n);
      if (dur) spans2.push(dur.span);
      if (tmx) spans2 = spans2.concat(tmx.spans);
      var t2 = titleOf(light, n, spans2, now);
      if (!t2) return { raw: light, intent: 'unknown' };
      var mins = dur ? Math.max(5, Math.min(240, dur.mins)) : 30;
      mins = Math.round(mins / 5) * 5;
      return { raw: light, intent: 'task', title: t2, weight: weight, mins: mins, at: tmx ? tmx.at : null };
    }
    return { raw: light, intent: 'unknown' };
  }

  function titleOf(light, n, spans, now) {
    var all = spans.slice();
    TRIGGERS.forEach(function (re) {
      var mm = re.exec(n);
      if (mm) all.push([mm.index, mm.index + mm[0].length]);
    });
    var extra = [/ملاحظه|فكره/, /(?:^|\s)(?:انا|اني|ان|اللي|عشان|ل)\s/, /(?:^|\s)(?:لو سمحت|يا ريس|يا صاحبي)(?=\s|$)/];
    var t = cut(light, all);
    var nt = norm(t);
    extra.forEach(function (re) {
      var mm = re.exec(nt);
      if (mm) { var s = mm.index, e = mm.index + mm[0].length; t = t.slice(0, s) + ' ' + t.slice(e); nt = norm(t); }
    });
    t = t.replace(/^[\s:\-–]+/, '').replace(/\s+/g, ' ').trim();
    t = t.replace(/^(?:ب)(?=ال)/, '').replace(/^(?:اني|اننى|ان|اللي|لـ?)\s+/, '').replace(/^(?:و|ف)\s+/, '').trim();
    t = t.replace(/\s+(?:في|ع|على|ب|بعد|كل|الساعه|الساعة)$/, '').trim();
    t = t.replace(/^(?:ب)(?=ال)/, '');
    return t;
  }

  var api = { parse: parse, norm: norm, stripMarks: stripMarks };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.IQP = api;
})(typeof window !== 'undefined' ? window : this);
