/* باسل — المساعد الشخصي: عقل محلي على الجهاز + واجهة جاهزة لمخ حقيقي بعدين */
(function () {
  'use strict';
  var Q = window.IQAA, P = window.IQP, D = window.IQL_DATA;
  if (!Q || !P) return;

  function personaNow() {
    return {
      name: T('باسل', 'Basel'),
      role: T('مساعدك الشخصي في باسل وذ أس', 'Your personal assistant in Basel With Us'),
      honesty: T('بصراحة معاك: أنا مش ذكاء اصطناعي كامل زي ChatGPT. أنا مساعد شغّال على جهازك بالكامل، من غير سيرفر ولا حسابات ولا فلوس، وبفهم أوامر وأسئلة معينة بس. لو فهمتك غلط، قولّي تاني بطريقة تانية.',
        'Honestly: I am not a full AI like ChatGPT. I am an assistant that runs entirely on your device, no server, no accounts, no cost, and I understand specific commands and questions only. If I get you wrong, say it again a different way.')
    };
  }
  var persona = personaNow();

  /* ============================================================
     واجهة المخ (Backend interface)
     أي مخ لازم يوفّر:  respond(input, ctx) →
       { ok, msg, picks?: [techId...], open?: view, undo?: fn }
     أو Promise بترجع نفس الشكل.

     دلوقتي شغالين بالمخ المحلي (on-device) اللي تحت.
     لما المستخدم يقرر يدفع لمخ LLM حقيقي، يتوصّل من هنا
     من غير ما نلمس باقي التطبيق:

       BASEL.useBackend({
         name: 'llm',
         respond: async function (input, ctx) {
           // نداء الـ API هنا — المفتاح يتاخد من المستخدم وقتها،
           // ومتتحطش أي مفاتيح في الكود أبدا.
           return { ok: true, msg: '...' };
         }
       });
     ============================================================ */

  var exec = null;       // بيركّب من lib-voice.js: تنفيذ أوامر المنبهات والمهام والعدادات
  var helpers = {};      // بيركّب من lib-voice.js: fmtWhen, upcoming ...

  function norm(s) { return P.norm(P.stripMarks(s || '').replace(/\s+/g, ' ').trim()); }

  function findTech(n) {
    var best = null, bestLen = 0;
    ((D && D.TECH) || []).forEach(function (t) {
      var nm = norm(t.name);
      if (!nm) return;
      if (n.indexOf(nm) !== -1 && nm.length > bestLen) { best = t; bestLen = nm.length; }
    });
    if (best) return best;
    // أسماء شائعة بالعامية
    var ALIAS = {
      pomodoro: /(بومودورو|بومدور|طماطم|pomodoro)/,
      eisenhower: /(ايزنهاور|أيزنهاور|مصفوفه|eisenhower)/,
      frog: /(ضفدع|ضفدعه|frog)/,
      deepwork: /(عميق|ديب ورك|deep ?work)/,
      gtd: /(جي تي دي|جتد|\bgtd\b)/,
      kanban: /(كانبان|kanban)/,
      breath: /(تنفس|نفس|breath)/,
      braindump: /(تفريغ|افراغ|brain ?dump)/,
      timeblock: /(تايم بلوك|حجز الوقت|بلوكات|time ?block)/,
      pareto: /(باريتو|٢٠ ٨٠|80 20|pareto|80.?20)/,
      sleep: /(النوم|نوم|sleep)/
    };
    var ids = Object.keys(ALIAS);
    for (var i = 0; i < ids.length; i++) {
      if (ALIAS[ids[i]].test(n)) {
        var t = D.TECH.filter(function (x) { return x.id === ids[i]; })[0];
        if (t) return t;
      }
    }
    return null;
  }

  function dayPlanReply() {
    var S = Q.state;
    if (!S.setup) return { ok: true, msg: T('لسه مظبطناش يومك. افتح شاشة «اليوم» وظبط ميعاد صحيانك ونومك الأول، وبعدها أقدر أخطط معاك.', 'We have not set up your day yet. Open the Day screen and set your wake and sleep times first, then I can plan with you.'), open: 'day' };
    var pend = S.tasks.filter(function (t) { return t.status === 'planned'; });
    var done = S.tasks.filter(function (t) { return t.status === 'done'; });
    if (!pend.length && !done.length) {
      return { ok: true, msg: T('يومك فاضي لسه. قولّي مثلا «سجل لي أذاكر ساعتين» أو ضيف مهامك من زرار + وأنا أوزّعها على طاقتك.', 'Your day is still empty. Tell me something like "add task study for 2 hours" or add tasks with the + button and I will spread them across your energy.'), open: 'day' };
    }
    var lines = [];
    var frog = pend.filter(function (t) { return t.frog; })[0];
    if (frog) lines.push(T('🐸 ضفدعتك النهاردة: ', '🐸 Your frog today: ') + frog.title + T(' — ابدأ بيها.', ' — start with it.'));
    var heavy = pend.filter(function (t) { return t.weight === 'heavy'; });
    if (heavy.length > 1) lines.push(T('⚠️ عندك ', '⚠️ You have ') + Q.ar(heavy.length) + T(' مهام تقيلة. المثالي واحدة بس، فكّر تأجل واحدة لبكرة.', ' heavy tasks. Ideally just one, so think about postponing one to tomorrow.'));
    lines.push(pend.length
      ? T('فاضل ', 'Left: ') + Q.ar(pend.length) + ' ' + Q.pl(pend.length, 'مهمة', 'مهمتين', 'مهام', 'task', 'tasks') + (done.length ? T('، وخلّصت ', ', and you finished ') + Q.ar(done.length) + T(' برافو.', '. Well done.') : '.')
      : T('خلّصت كل مهامك (', 'You finished all your tasks (') + Q.ar(done.length) + T('). يوم نضيف!', '). Clean day!'));
    var next = helpers.upcoming ? helpers.upcoming()[0] : null;
    if (next) lines.push(T('أقرب تنبيه: «', 'Next reminder: «') + next.title + '» ' + (helpers.fmtWhen ? helpers.fmtWhen(next.at) : '') + '.');
    lines.push(T('خريطة يومك في شاشة «اليوم»: التقيل في ساعات ذروتك، وفيه راحة بعد الضهر.', 'Your day map is on the Day screen: heavy work in your peak hours, and a break after noon.'));
    return { ok: true, msg: lines.join('\n'), open: 'day' };
  }

  function adviceReply() {
    var S = Q.state;
    var pend = (S.tasks || []).filter(function (t) { return t.status === 'planned'; });
    var ids;
    if (pend.length > 5) ids = ['r135', 'pareto', 'eisenhower'];
    else if (pend.some(function (t) { return t.weight === 'heavy'; })) ids = ['frog', 'deepwork', 'pomodoro'];
    else ids = ['timeblock', 'pomodoro', 'nevermiss'];
    var picks = ids.map(function (id) { return D.TECH.filter(function (t) { return t.id === id; })[0]; }).filter(Boolean);
    return { ok: true, msg: T('نصيحتي على حسب يومك دلوقتي. كل أسلوب من دول بيتنفذ جوه التطبيق نفسه، افتحه وجربه:', 'My advice based on your day right now. Each of these techniques runs inside the app itself, open it and try it:'), picks: picks.map(function (t) { return t.id; }) };
  }

  function explainTech(t, withWhy) {
    var msg = t.name + ' — ' + t.line;
    if (withWhy && t.why) msg += '\n' + t.why;
    if (t.how && t.how.length) msg += T('\nإزاي تنفذها: ', '\nHow to do it: ') + t.how.join(' ← ');
    msg += T('\nافتح البطاقة تحت ونفذها من جوه التطبيق.', '\nOpen the card below and do it from inside the app.');
    return { ok: true, msg: msg, picks: [t.id] };
  }

  /* المخ المحلي: بيفهم من غير سيرفر ولا إنترنت */
  function localBrain(input) {
    var n = norm(input);
    if (!n) return { ok: false, msg: T('ما وصلنيش كلام.', 'Nothing reached me.') };
    var isEn = !/[\u0600-\u06FF]/.test(input);

    /* ١) أسئلة عن المساعد نفسه */
    if (/(مين انت|انت مين|عرفني بنفسك|انت ايه|اسمك ايه)/.test(n) || (isEn && /(who are you|your name|what are you|introduce yourself)/.test(n))) {
      return { ok: true, msg: T('أنا باسل، مساعدك الشخصي هنا. بفهمك بالمصري: بظبط منبهات وتذكيرات وعدادات، بسجل مهامك وبخطط يومك، وبشرحلك وبشغّل معاك أي أسلوب من المكتبة، وبنصحك لما تحكيلي إيه اللي مضايقك.\n', 'I am Basel, your personal assistant here. I set alarms, reminders and timers, log your tasks and plan your day, explain and run any technique from the library with you, and advise you when you tell me what is bothering you.\n') + personaNow().honesty };
    }
    if (/(تقدر تعمل ايه|بتعمل ايه|ساعدني|مساعده|الاوامر|استخدمك ازاي|بتعرف تعمل ايه)/.test(n) || (isEn && /(what can you do|^help$|help me|commands|how (do i|to) use)/.test(n))) {
      return { ok: true, msg: T('أقدر:\n• أفكرك وأصحيك: «فكرني أكلم أحمد الساعة ٥ العصر»، «صحيني بكرة ٧ ونص»\n• أسجل مهامك: «سجل لي أذاكر ساعتين»\n• عدادات: «اضبط عداد ١٠ دقايق»\n• أخطط يومك: «خططلي يومي»\n• أشرح وأشغّل أي أسلوب: «اشرحلي بومودورو»، «شغل التنفس»\n• أنصحك: «مش قادر أركز»، «مضغوط»، «نومي بايظ»\n', 'I can:\n• Remind you and wake you: "remind me to call Ahmed at 5 pm", "wake me tomorrow at 7:30"\n• Log your tasks: "add task study for 2 hours"\n• Timers: "set a timer for 10 minutes"\n• Plan your day: "plan my day"\n• Explain and run any technique: "explain pomodoro", "start the breathing"\n• Advise you: "I can\'t focus", "I\'m stressed", "my sleep is bad"\n') + personaNow().honesty };
    }

    /* ٢) سلام ومجاملة سريعة */
    if (/^(صباح الخير|صباح|مساء الخير|مساء|ازيك|عامل ايه|اهلا|هاي|هلو|سلام)/.test(n) || (isEn && /^(good (morning|evening|afternoon)|hi|hey|hello|hola|how are you|what'?s up)/.test(n))) {
      return { ok: true, msg: T('أهلا بيك! أنا باسل، موجود معاك. تحب أخطط يومك، أفكرك بحاجة، ولا عايز نصيحة؟', 'Welcome! I am Basel, here with you. Want me to plan your day, remind you of something, or give you advice?') };
    }
    if ((/^(شكرا|متشكر|تسلم|برافو|تمام)/.test(n) || (isEn && /^(thanks|thank you|thx|great|ok|okay)/.test(n))) && n.length < 25) {
      return { ok: true, msg: T('العفو! أي حاجة تانية قولّي على طول.', 'Anytime! Tell me right away if you need anything else.') };
    }

    /* ٣) تخطيط وشرح اليوم */
    if (/(خططلي|خطط|رتبلي|نظملي).*(يوم|نهار)|خطة (اليوم|النهارده)|ازاي انظم يومي|خطط يومي/.test(n) || (isEn && /(plan|organize|arrange)\s+.*day|plan my day|my day plan/.test(n))) return dayPlanReply();
    if (/^(يومي عامل ايه|عامل ايه يومي|ملخص يومي|ملخص اليوم)/.test(n) || (isEn && /^(how'?s my day|my day summary|day summary|my day)/.test(n))) return dayPlanReply();

    /* ٤) طلب نصيحة صريح */
    if (/(انصحني|اديني نصيحه|عايز نصيحه|نصائح)/.test(n) || (isEn && /(advice|advise me|tips|what should i do)/.test(n))) return adviceReply();

    /* ٥) شرح أو تشغيل أسلوب بالاسم */
    var tech = findTech(n);
    if (tech) {
      var explainWanted = /(اشرح|شرح|ايه |يعني ايه|عرفني|وريني|افتح|قلي عن|كلام عن)/.test(n) || (isEn && /(explain|what is|what'?s|tell me about|open|show me)/.test(n));
      var runWanted = /(شغل|ابدا|نفذ|جرب|يلا)/.test(n) || (isEn && /(start|run|try|begin|let'?s)/.test(n));
      if (explainWanted || runWanted) return explainTech(tech, explainWanted);
      if (n.replace(/^(يا )/, '') === norm(tech.name) || n === 'عايز ' + norm(tech.name)) return explainTech(tech, false);
    }

    /* ٦) الأوامر التنفيذية (منبهات، مهام، عدادات، نصائح المشاكل) */
    if (exec) return exec(input);
    return { ok: false, unknown: true, msg: T('المساعد لسه مش جاهز.', 'The assistant is not ready yet.') };
  }

  /* ============================================================ */
  var backend = { name: 'on-device', respond: localBrain };
  function refreshPersona() { persona = personaNow(); }

  window.BASEL = {
    get persona() { return personaNow(); },
    backendName: function () { return backend.name; },
    useBackend: function (b) {
      if (b && typeof b.respond === 'function') backend = b;
    },
    respond: function (input, ctx) {
      try { return backend.respond(input, ctx || {}); }
      catch (e) { return { ok: false, msg: 'حصلت مشكلة وأنا بفكر. جرّب تاني.' }; }
    },
    /* بيركّب من lib-voice.js */
    _mount: function (executor, h) { exec = executor; helpers = h || {}; }
  };
})();
