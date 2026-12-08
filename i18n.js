/* Basel With Us / باسل وذ أس — language layer (loaded first) */
(function () {
  'use strict';
  var LS = 'bwu.lang';
  function detect() {
    try {
      var s = localStorage.getItem(LS);
      if (s === 'ar' || s === 'en') return s;
    } catch (e) {}
    var n = '';
    try { n = (navigator.languages && navigator.languages[0]) || navigator.language || ''; } catch (e2) {}
    n = String(n || '').toLowerCase();
    return n.indexOf('ar') === 0 ? 'ar' : 'en';
  }
  var lang = detect();
  var root = document.documentElement;
  root.lang = lang;
  root.dir = lang === 'ar' ? 'rtl' : 'ltr';

  var STR = {
    title: ['باسل وذ أس — يومك على ٢٤ ساعة', 'Basel With Us — your 24 hours'],
    desc: ['باسل وذ أس بيبني يومك على ٢٤ ساعة حسب طاقتك. النوم محجوز، والوقت اللي مش كفاية بيتحوّل لبكرة بدل ما يتراكم عليك.',
           'Basel With Us builds your day around 24 hours and your energy. Sleep is booked first, and whatever does not fit moves to tomorrow instead of piling up.'],
    appTitle: ['باسل وذ أس', 'Basel With Us']
  };

  function applyMeta() {
    var i = lang === 'ar' ? 0 : 1;
    document.title = STR.title[i];
    var md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute('content', STR.desc[i]);
    var at = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    if (at) at.setAttribute('content', STR.appTitle[i]);
  }
  applyMeta();

  function t(ar, en) { return lang === 'en' ? (en === undefined ? ar : en) : ar; }
  function set(l) {
    if (l !== 'ar' && l !== 'en') return;
    try { localStorage.setItem(LS, l); } catch (e) {}
    location.reload();
  }
  function toggle() { set(lang === 'ar' ? 'en' : 'ar'); }
  function toggleBtn(extra) {
    return '<button class="icon-btn' + (extra ? ' ' + extra : '') + '" type="button" data-i18n-toggle="1" aria-label="' +
      (lang === 'ar' ? 'Switch to English' : 'التبديل للعربي') + '" title="' +
      (lang === 'ar' ? 'English' : 'العربية') + '">' + (lang === 'ar' ? 'EN' : 'ع') + '</button>';
  }
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-i18n-toggle]') : null;
    if (el) { e.preventDefault(); toggle(); }
  });

  window.I18N = { lang: lang, t: t, set: set, toggle: toggle, toggleBtn: toggleBtn, applyMeta: applyMeta };
  window.T = t;
})();

/* small line icons (replace emoji in chrome), filled in after every render */
(function () {
  'use strict';
  var P = {
    day: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    lib: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3"/>',
    chat: '<path d="M20.5 12a8 8 0 0 1-11.7 7.1L4 20l1-4.4A8 8 0 1 1 20.5 12z"/>',
    alarm: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 1.5M5 4 2.8 6.2M19 4l2.2 2.2"/>',
    bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 21h4"/>',
    timer: '<path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/>',
    focus: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    chart: '<path d="M5 20v-7M12 20V5M19 20v-10"/>',
    flame: '<path d="M12 3c.8 3.4 5 5.4 5 10a5 5 0 0 1-10 0c0-2 .9-3.2 2-4.2.2 1.3.9 2.1 2 2.2-.4-3 .1-5.4 1-8z"/>',
    'c-plan': '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01" stroke-width="2.6"/>',
    'c-focus': '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>',
    'c-track': '<path d="M3.5 17l6-6 4 4 7-7"/><path d="M15 8h5.5v5.5"/>',
    'c-life': '<path d="M12 20s-7.5-4.5-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.5-7.5 10-7.5 10z"/>',
    't-timeblock': '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M7 13.5h4.5M7 17h7"/>',
    't-pomodoro': '<circle cx="12" cy="13.5" r="7"/><path d="M12 6.5c-.4-1.8-1.8-2.8-3.7-3 1.3.6 2.2 1.6 2.6 3zm0 0c.4-1.8 1.8-2.8 3.7-3-1.3.6-2.2 1.6-2.6 3zM12 6.5V5"/>',
    't-f5217': '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.2 2"/><path d="M12 3.5V5.2M20.5 12h-1.7"/>',
    't-eisenhower': '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    't-gtd': '<path d="M4.5 13.5 6.3 6A1.7 1.7 0 0 1 8 4.7h8a1.7 1.7 0 0 1 1.7 1.3l1.8 7.5"/><path d="M4.5 13.5H9l1.4 2.2h3.2L15 13.5h4.5V18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M12 7.6v3.6M10.4 9.7l1.6 1.7 1.6-1.7"/>',
    't-frog': '<circle cx="8.2" cy="7.6" r="2.2"/><circle cx="15.8" cy="7.6" r="2.2"/><path d="M4.3 13.8c0-3.2 3.4-4.6 7.7-4.6s7.7 1.4 7.7 4.6c0 3.4-3.4 6.2-7.7 6.2s-7.7-2.8-7.7-6.2z"/><path d="M9.6 14.6c.8.8 4 .8 4.8 0"/>',
    't-p2': '<path d="M13 3 5.5 13.5H11L10 21l7.5-10.5H12z"/>',
    't-pareto': '<circle cx="11" cy="13" r="7.5"/><path d="M11 5.5V13l5.3-5.3"/>',
    't-parkinson': '<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/><path d="M4 4l5.2 5.2M20 4l-5.2 5.2M4 20l5.2-5.2M20 20l-5.2-5.2"/>',
    't-deepwork': '<path d="M12 3.5 4 7.8l8 4.3 8-4.3z"/><path d="m4 12.3 8 4.3 8-4.3"/><path d="m4 16.6 8 4.3 8-4.3"/>',
    't-flow': '<path d="M3 8c2.8-2.8 5.6 2.8 8.4 0s5.6 2.8 9.6 0"/><path d="M3 13c2.8-2.8 5.6 2.8 8.4 0s5.6 2.8 9.6 0"/><path d="M3 18c2.8-2.8 5.6 2.8 8.4 0s5.6 2.8 9.6 0"/>',
    't-ivylee': '<path d="M7 3.5h7.6L19 7.9V20.5H7z"/><path d="M14.6 3.5V8H19"/><path d="M9.8 11.8h5.4M9.8 15.4h5.4"/>',
    't-r135': '<path d="M4 6.5h16"/><path d="M4 12h10.5"/><path d="M4 17.5h5.5"/>',
    't-kanban': '<rect x="3.5" y="4" width="4.8" height="16" rx="1.2"/><rect x="9.6" y="4" width="4.8" height="11" rx="1.2"/><rect x="15.7" y="4" width="4.8" height="7" rx="1.2"/>',
    't-zeigarnik': '<path d="M20.2 12a8.2 8.2 0 1 1-5.3-7.1"/><circle cx="19" cy="5.4" r="1.7"/>',
    't-habitstack': '<rect x="4" y="15" width="7.2" height="5" rx="1"/><rect x="12.8" y="15" width="7.2" height="5" rx="1"/><rect x="8.4" y="9" width="7.2" height="5" rx="1"/><rect x="8.4" y="3" width="7.2" height="5" rx="1"/>',
    't-implint': '<circle cx="5.5" cy="18.5" r="2"/><circle cx="18.5" cy="5.5" r="2"/><path d="M5.5 16.5V11a3 3 0 0 1 3-3h7"/><path d="M13.5 5.5 16 8l-2.5 2.5"/>',
    't-seinfeld': '<path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.6-5.6L12 7.2"/><path d="M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.6 5.6L12 16.8"/>',
    't-spacedrep': '<path d="M4.5 9h11"/><path d="M13 5.5 16.5 9 13 12.5"/><path d="M19.5 15h-11"/><path d="M11 11.5 7.5 15l3.5 3.5"/>',
    't-ultradian': '<path d="M2.5 12c2.5-6 5.5-6 8 0s5.5 6 8 0"/>',
    't-audit': '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.2 15.2 20.3 20.3"/><path d="M10.5 7.3v3.2l2.2 1.4"/>',
    't-smart': '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.6"/><path d="M12 12 17.8 6.2"/><path d="M14.6 6h3.4v3.4"/>',
    't-sleep': '<path d="M19.5 13.5A7.5 7.5 0 0 1 10.5 4a7.5 7.5 0 1 0 9 9.5z"/><path d="M15.6 3.5h3.3l-3.3 3.6h3.3"/>',
    't-shutdown': '<path d="M12 3.5v7"/><path d="M17.3 6.3a7.5 7.5 0 1 1-10.6 0"/>',
    't-braindump': '<circle cx="12" cy="8.5" r="4.5"/><path d="M12 13v7.5M9 17.5l3 3 3-3"/>',
    't-morninglight': '<path d="M12 4.5v2.6M5.8 7.8l1.8 1.8M18.2 7.8l-1.8 1.8"/><path d="M7 16a5 5 0 0 1 10 0"/><path d="M3.5 16h17"/><path d="M6.5 20h11"/>',
    't-walk': '<circle cx="13.5" cy="4.5" r="1.7"/><path d="M13 7.2 11 12l-3 4.3M11 12l3.8 2.4 1 4.9M13 7.2c1.8.3 3.2 1.6 3.9 3.3l1.6 1.2M13 7.2 10.5 8.6 8 11"/>',
    't-nap': '<path d="M4 6.5h6.2L4 13.7h6.2"/><path d="M14.5 4h5.2l-5.2 5.2h5.2"/>',
    't-breath': '<rect x="6" y="6" width="12" height="12" rx="2.5"/><path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2"/>',
    't-caffeine': '<path d="M5 9.5h11V15a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10.5h1.6a2.5 2.5 0 0 1 0 5H16"/><path d="M8.2 3.6c-.9 1 .9 1.9 0 2.9M12.2 3.6c-.9 1 .9 1.9 0 2.9"/>',
    't-singletask': '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M8.6 12.4l2.4 2.4 4.4-4.6"/>',
    't-batching': '<path d="M4 7.6 12 3.6l8 4v8.8l-8 4-8-4z"/><path d="M4 7.6 12 11.6l8-4M12 11.6v8.8"/>',
    't-nevermiss': '<path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15"/>',
    't-bundling': '<path d="M4.5 15.5v-2a7.5 7.5 0 0 1 15 0v2"/><rect x="3.3" y="13.8" width="3.6" height="6" rx="1.6"/><rect x="17.1" y="13.8" width="3.6" height="6" rx="1.6"/>',
    't-weekly': '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M9 15.2l2.1 2.1 4-4.3"/>',
    't-premortem': '<circle cx="12" cy="10" r="6"/><path d="M9.5 15.6 8.5 20h7l-1-4.4"/><path d="M9.4 8.4a3.4 3.4 0 0 1 2.3-1.7"/>',
    't-phone': '<rect x="7.5" y="3" width="9" height="18" rx="2"/><path d="M11 18.3h2"/><path d="M4.8 4.8l14.4 14.4"/>'
  };
  window.BWI = { i: function (n) {
    return P[n] ? '<svg class="bi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + P[n] + '</svg>' : '';
  } };
  var busy = false;
  function fill() {
    if (busy) return; busy = true;
    var els = document.querySelectorAll('[data-bi]:empty');
    for (var k = 0; k < els.length; k++) els[k].innerHTML = window.BWI.i(els[k].getAttribute('data-bi'));
    busy = false;
  }
  function start() { fill(); new MutationObserver(fill).observe(document.body, { childList: true, subtree: true }); }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
