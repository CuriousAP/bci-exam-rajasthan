/* ============ BCI CS Paper-2 — App ============ */
(function () {
  'use strict';

  // ---------- storage ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem('bci:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('bci:' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  };
  const prog = Object.assign({ done: {}, quiz: {}, last: null, mocks: [], wrong: {}, saved: {}, daily: {} }, store.get('progress', {}));
  const saveProg = () => store.set('progress', prog);

  // ---------- data merge ----------
  const raw = (window.BCI && window.BCI.units) || [];
  const map = {};
  raw.forEach(u => {
    if (!u || !u.id) return;
    if (!map[u.id]) map[u.id] = Object.assign({}, u, { topics: (u.topics || []).slice() });
    else {
      const m = map[u.id];
      m.topics.push(...(u.topics || []));
      if ((!m.intro || !m.intro.en) && u.intro && u.intro.en) m.intro = u.intro;
    }
  });
  const tnum = id => parseInt(String(id).split('t').pop(), 10) || 0;
  const units = Object.values(map).sort((a, b) => (a.order || 0) - (b.order || 0));
  const allTopics = [];
  units.forEach(u => {
    const tpos = t => (typeof t.pos === "number" ? t.pos : tnum(t.id));
    u.topics.sort((a, b) => tpos(a) - tpos(b));
    u.topics.forEach((t, i) => { t.unit = u; t.idx = i; t.quiz = t.quiz || []; allTopics.push(t); });
  });
  const topicById = {}; allTopics.forEach(t => topicById[t.id] = t);
  const unitById = {}; units.forEach(u => unitById[u.id] = u);
  const totalQ = allTopics.reduce((s, t) => s + t.quiz.length, 0);

  // ---------- helpers ----------
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const tx = o => (o && typeof o === 'object') ? o : { en: o || '', hi: o || '' };
  /** inline bilingual (both → "en / hi") */
  const L = o => { o = tx(o); return `<span class="inline-lang"><span class="l-en">${o.en}</span><span class="l-hi">${o.hi || o.en}</span></span>`; };
  /** stacked bilingual (both → hi below, muted) */
  const LS = o => { o = tx(o); return `<span class="stack-lang"><span class="l-en">${o.en}</span><span class="l-hi">${o.hi || o.en}</span></span>`; };
  const S = (en, hi) => L({ en, hi });
  const stripTags = h => String(h || '').replace(/<svg[\s\S]*?<\/svg>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const KEYS = ['A', 'B', 'C', 'D'];
  const unitProgress = u => { const d = u.topics.filter(t => prog.done[t.id]).length; return { d, n: u.topics.length, p: u.topics.length ? Math.round(d * 100 / u.topics.length) : 0 }; };
  const readMins = t => Math.max(2, Math.round(stripTags(t.en).split(' ').length / 180));
  const toast = msg => { const el = $('#toast'); el.innerHTML = msg; el.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('show'), 2200); };

  const glossary = ((window.BCI && window.BCI.glossary) || []).slice().sort((a, b) => a.t.localeCompare(b.t, 'en', { sensitivity: 'base' }));
  const qKey = (t, qi) => t.id + ':' + qi;
  const liveWrong = () => Object.keys(prog.wrong).filter(k => { const [tid, qi] = k.split(':'); return topicById[tid] && topicById[tid].quiz[+qi]; });
  const mistakeBadge = () => { const n = liveWrong().length; return n ? `<span class="side-badge">${n}</span>` : ''; };
  const todayKey = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  function recordAnswer(t, qi, ok) {
    const k = qKey(t, qi);
    if (ok) delete prog.wrong[k]; else prog.wrong[k] = { at: Date.now(), n: ((prog.wrong[k] && prog.wrong[k].n) || 0) + 1 };
  }

  // ---------- language & theme ----------
  let lang = store.get('lang', 'en');
  function setLang(l, rerender) {
    lang = l; document.body.dataset.lang = l; store.set('lang', l);
    document.documentElement.lang = l === 'hi' ? 'hi' : 'en';
    $$('.lang-switch button').forEach(b => b.classList.toggle('on', b.dataset.lang === l));
    if (rerender) { const pane = $('#lessonPane'); if (pane && current.topic) renderLesson(pane, current.topic); }
  }
  $$('.lang-switch button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang, true)));
  function setTheme(t) {
    document.documentElement.setAttribute('data-theme', t); store.set('theme', t);
    $('#themeBtn').textContent = t === 'dark' ? '☀️' : '🌙';
  }
  $('#themeBtn').addEventListener('click', () => setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'));
  setTheme(document.documentElement.getAttribute('data-theme') || 'light');
  setLang(lang, false);

  // mobile nav
  $('#menuBtn').addEventListener('click', () => document.body.classList.toggle('nav-open'));
  $('#scrim').addEventListener('click', () => document.body.classList.remove('nav-open'));
  // back to top
  const bt = $('#backTop');
  const rb = document.createElement('div'); rb.id = 'readBar'; document.body.appendChild(rb);
  window.addEventListener('scroll', () => {
    bt.classList.toggle('show', window.scrollY > 700);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    rb.style.width = (current.page === 'topic' && max > 0 ? Math.min(100, window.scrollY * 100 / max) : 0) + '%';
  }, { passive: true });
  bt.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  // ---------- sidebar ----------
  function renderSidebar(active) {
    const sb = $('#sidebar');
    const link = (href, ico, label, key) => `<a href="${href}" class="${active.page === key ? 'active' : ''}"><span>${ico}</span>${label}</a>`;
    let h = `<nav class="side-links">
      ${link('#/', '🏠', S('Dashboard', 'डैशबोर्ड'), 'home')}
      ${link('#/mock', '⏱️', S('Mock Test', 'मॉक टेस्ट'), 'mock')}
      ${link('#/revision', '⚡', S('Quick Revision', 'त्वरित पुनरावृत्ति'), 'revision')}
      ${link('#/flash', '🃏', S('Flash Cards', 'फ्लैश कार्ड'), 'flash')}
      ${link('#/practice', '🎯', S('Daily Practice', 'दैनिक अभ्यास'), 'practice')}
      ${link('#/mistakes', '❌', S('My Mistakes', 'मेरी गलतियाँ') + mistakeBadge(), 'mistakes')}
      ${link('#/saved', '🔖', S('Saved Topics', 'सहेजे गए टॉपिक'), 'saved')}
      ${glossary.length ? link('#/glossary', '🔤', S('Glossary & Full Forms', 'शब्दावली व फुल फॉर्म'), 'glossary') : ''}
    </nav><div class="side-title">${S('Syllabus Units', 'पाठ्यक्रम इकाइयाँ')}</div>`;
    units.forEach((u, ui) => {
      const up = unitProgress(u);
      const open = active.unit === u.id;
      h += `<details class="side-unit" ${open ? 'open' : ''}><summary>
        <span class="u-ico" style="background:color-mix(in srgb, ${u.color} 16%, transparent)">${u.icon || '📘'}</span>
        <span><span style="display:block">${L(u.title)}</span><span class="u-prog">${up.d}/${up.n} ${S('done', 'पूर्ण')}</span></span>
        <span class="chev">▶</span></summary><div class="side-topics">`;
      u.topics.forEach(t => {
        const st = prog.done[t.id] ? 'done' : (prog.quiz[t.id] ? 'quiz' : '');
        h += `<a href="#/t/${t.id}" class="${active.topic === t.id ? 'active' : ''}"><span class="dot ${st}"></span><span>${L(t.title)}</span></a>`;
      });
      h += `</div></details>`;
    });
    sb.innerHTML = h;
    const a = $('.side-topics a.active', sb);
    if (a) setTimeout(() => a.scrollIntoView({ block: 'nearest' }), 30);
  }

  // ---------- search ----------
  const sIndex = allTopics.map(t => ({
    t,
    title: (tx(t.title).en + ' | ' + tx(t.title).hi).toLowerCase(),
    kp: ((t.keyPoints && t.keyPoints.en) || []).concat((t.keyPoints && t.keyPoints.hi) || []),
    body: stripTags((t.en || '') + ' ' + (t.hi || ''))
  }));
  const sInput = $('#searchInput'), sRes = $('#searchResults');
  const fullPh = sInput.placeholder;
  const setPh = () => { sInput.placeholder = window.innerWidth < 480 ? 'खोजें / Search' : fullPh; };
  setPh(); window.addEventListener('resize', setPh);
  let sSel = -1;
  function doSearch(q) {
    q = q.trim().toLowerCase();
    if (q.length < 2) { sRes.classList.remove('open'); return; }
    const res = [];
    sIndex.forEach(r => {
      let score = 0, snip = '';
      if (r.title.includes(q)) score += 20;
      const kp = r.kp.find(k => k.toLowerCase().includes(q));
      if (kp) { score += 6; snip = kp; }
      const bl = r.body.toLowerCase(); const i = bl.indexOf(q);
      if (i >= 0) { score += 2; if (!snip) snip = r.body.slice(Math.max(0, i - 40), i + 80); }
      if (score) res.push({ r, score, snip });
    });
    res.sort((a, b) => b.score - a.score);
    const gRank = g => { const t = g.t.toLowerCase().replace(/^\./, ''); return t === q ? 3 : (q.length > 1 && t.startsWith(q)) ? 2 : (q.length > 3 && g.f.toLowerCase().includes(q)) ? 1 : 0; };
    const gHits = glossary.map(g => [g, gRank(g)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
    const re = new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig');
    const mk = s => esc(stripTags(s)).replace(re, '<mark>$1</mark>');
    sRes.innerHTML = (gHits.map(g => `<a class="sr-item sr-gloss" href="#/glossary/${encodeURIComponent(g.t)}"><span class="sr-unit">🔤 ${S('Glossary', 'शब्दावली')}</span><br><b>${esc(g.t)}</b>${g.f ? ' — ' + esc(g.f) : ''}<span class="sr-snip">${LS(g.d)}</span></a>`).join('') + (res.length || gHits.length ? res.slice(0, 14).map(x => `<a class="sr-item" href="#/t/${x.r.t.id}">
        <span class="sr-unit">${x.r.t.unit.icon} ${L(x.r.t.unit.title)}</span><br><b>${L(x.r.t.title)}</b>
        ${x.snip ? `<span class="sr-snip">${mk(x.snip)}</span>` : ''}</a>`).join('')
      : `<div class="sr-empty">${S('No results found.', 'कोई परिणाम नहीं मिला।')}</div>`));
    sSel = -1; sRes.classList.add('open');
  }
  sInput.addEventListener('input', () => doSearch(sInput.value));
  sInput.addEventListener('focus', () => { if (sInput.value.trim().length > 1) doSearch(sInput.value); });
  sInput.addEventListener('keydown', e => {
    const items = $$('.sr-item', sRes);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); if (!items.length) return;
      sSel = (sSel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items.forEach((it, i) => it.classList.toggle('active', i === sSel)); items[sSel].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') { const it = items[sSel >= 0 ? sSel : 0]; if (it) { location.hash = it.getAttribute('href'); closeSearch(); } }
    else if (e.key === 'Escape') closeSearch();
  });
  function closeSearch() { sRes.classList.remove('open'); sInput.blur(); }
  document.addEventListener('click', e => { if (!e.target.closest('.search')) sRes.classList.remove('open'); });
  sRes.addEventListener('click', e => { if (e.target.closest('.sr-item')) { sRes.classList.remove('open'); sInput.value = ''; } });
  document.addEventListener('keydown', e => { if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); sInput.focus(); } });

  // ---------- router ----------
  const main = $('#main');
  let current = {};
  let exam = null; // active mock exam
  function route() {
    const h = location.hash.replace(/^#\/?/, '');
    const [page, arg] = h.split('/');
    document.body.classList.remove('nav-open');
    if (exam && exam.timer && page !== 'mock') { clearInterval(exam.timer); exam = null; }
    current = {};
    if (page === 't' && topicById[arg]) { current = { page: 'topic', topic: topicById[arg], unit: topicById[arg].unit.id }; renderTopic(topicById[arg]); }
    else if (page === 'u' && unitById[arg]) { current = { page: 'unit', unit: arg }; renderUnit(unitById[arg]); }
    else if (page === 'mock') { current = { page: 'mock' }; renderMockSetup(arg); }
    else if (page === 'revision') { current = { page: 'revision' }; renderRevision(); }
    else if (page === 'flash') { current = { page: 'flash' }; renderFlash(arg); }
    else if (page === 'practice') { current = { page: 'practice' }; renderPractice(); }
    else if (page === 'mistakes') { current = { page: 'mistakes' }; renderMistakes(); }
    else if (page === 'saved') { current = { page: 'saved' }; renderSaved(); }
    else if (page === 'glossary' && glossary.length) { current = { page: 'glossary' }; renderGlossary(arg); }
    else { current = { page: 'home' }; renderHome(); }
    renderSidebar({ page: current.page, unit: current.unit, topic: current.topic && current.topic.id });
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);

  // ---------- HOME ----------
  function renderHome() {
    document.title = 'BCI CS Paper-2';
    const done = Object.keys(prog.done).filter(k => topicById[k]).length;
    const pct = allTopics.length ? Math.round(done * 100 / allTopics.length) : 0;
    const qs = Object.entries(prog.quiz).filter(([k]) => topicById[k]);
    const avg = qs.length ? Math.round(qs.reduce((s, [, v]) => s + v.best, 0) / qs.length) : 0;
    const last = prog.last && topicById[prog.last];
    const firstUndone = allTopics.find(t => !prog.done[t.id]) || allTopics[0];
    const cont = last || firstUndone;
    let h = `<div class="container">
      <section class="hero"><div class="hero-grid"><div>
        <div class="pill" style="background:rgba(255,255,255,.16);color:#fff;border-color:rgba(255,255,255,.25)">RSSB · Basic Computer Instructor · Paper-2</div>
        <h1 style="margin-top:12px">Computer Science — Complete Preparation</h1>
        <div class="hero-sub">बेसिक कंप्यूटर अनुदेशक परीक्षा — संपूर्ण तैयारी, हिंदी और अंग्रेज़ी में</div>
        <p>${S('Every syllabus topic explained in exam language, with diagrams, interactive tools, key facts for last-minute revision and a quiz after every topic.', 'पाठ्यक्रम का हर टॉपिक परीक्षा की दृष्टि से — चित्रों, इंटरैक्टिव टूल्स, अंतिम समय की पुनरावृत्ति के मुख्य तथ्यों और हर टॉपिक के बाद क्विज़ के साथ।')}</p>
        <div class="hero-actions">
          ${cont ? `<a class="btn primary" href="#/t/${cont.id}">▶ ${last ? S('Continue', 'जारी रखें') : S('Start Learning', 'पढ़ाई शुरू करें')}</a>` : ''}
          <a class="btn" href="#/mock">⏱️ ${S('Mock Test', 'मॉक टेस्ट')}</a>
          <a class="btn" href="#/revision">⚡ ${S('Quick Revision', 'त्वरित पुनरावृत्ति')}</a>
          <a class="btn" href="#/flash">🃏 ${S('Flash Cards', 'फ्लैश कार्ड')}</a>
        </div>
        ${last ? `<p style="margin-top:14px;font-size:14px;opacity:.85">${S('Last studied', 'पिछली बार पढ़ा')}: <b>${L(last.title)}</b></p>` : ''}
      </div>
      <div class="hero-art"><div class="ring" style="--p:${pct}"><div><b>${pct}%</b><small>${S('complete', 'पूर्ण')}</small></div></div></div>
      </div></section>
      <div class="stats">
        <div class="panel stat"><b>${units.length}</b><span>${S('Units', 'इकाइयाँ')}</span></div>
        <div class="panel stat"><b>${allTopics.length}</b><span>${S('Topics', 'टॉपिक')}</span></div>
        <div class="panel stat"><b>${totalQ}</b><span>${S('Practice MCQs', 'अभ्यास प्रश्न')}</span></div>
        <div class="panel stat"><b>${done}<small class="muted" style="font-size:15px">/${allTopics.length}</small> · ${avg}%</b><span>${S('Completed · Avg quiz score', 'पूर्ण · औसत क्विज़ स्कोर')}</span></div>
      </div>
      <div class="tools-grid">
        <a class="panel tool-card" href="#/practice"><span class="ti">🎯</span><b>${S('Daily Practice', 'दैनिक अभ्यास')}</b><small>${prog.daily[todayKey()] ? S('Done today', 'आज पूरा') + ' · ' + prog.daily[todayKey()].c + '/' + prog.daily[todayKey()].n : S('10 questions a day', 'रोज़ 10 प्रश्न')}</small></a>
        <a class="panel tool-card" href="#/mistakes"><span class="ti">❌</span><b>${S('My Mistakes', 'मेरी गलतियाँ')}</b><small>${liveWrong().length} ${S('to revise', 'दोहराने हेतु')}</small></a>
        ${glossary.length ? `<a class="panel tool-card" href="#/glossary"><span class="ti">🔤</span><b>${S('Glossary & Full Forms', 'शब्दावली व फुल फॉर्म')}</b><small>${glossary.length} ${S('terms', 'शब्द')}</small></a>` : ''}
        <a class="panel tool-card" href="#/saved"><span class="ti">🔖</span><b>${S('Saved Topics', 'सहेजे गए टॉपिक')}</b><small>${Object.keys(prog.saved).filter(k => topicById[k]).length} ${S('saved', 'सहेजे')}</small></a>
      </div>
      <div class="section-h"><h2>📚 ${S('Syllabus Units', 'पाठ्यक्रम इकाइयाँ')}</h2><span class="muted" style="font-size:14px">${S('Tap a unit to begin', 'शुरू करने के लिए इकाई चुनें')}</span></div>
      <div class="units-grid">`;
    units.forEach((u, i) => {
      const up = unitProgress(u);
      const q = u.topics.reduce((s, t) => s + t.quiz.length, 0);
      h += `<a class="panel unit-card" href="#/u/${u.id}" style="--uc:${u.color}">
        <div style="display:flex;gap:12px;align-items:center"><div class="u-ico-lg">${u.icon || '📘'}</div>
        <div><div class="u-num">${S('Unit', 'इकाई')} ${i + 1}</div><h3>${LS(u.title)}</h3></div></div>
        <div class="u-meta"><span>${u.topics.length} ${S('topics', 'टॉपिक')} · ${q} MCQs</span><span>${up.p}%</span></div>
        <div class="bar"><i style="width:${up.p}%"></i></div></a>`;
    });
    h += `</div>
      <div class="section-h"><h2>🎯 ${S('Exam Strategy', 'परीक्षा रणनीति')}</h2></div>
      <div class="info-grid">
        <div class="panel pad"><h3>📝 ${S('Paper-2 at a glance', 'पेपर-2 एक नज़र में')}</h3><ul>
          <li>${S('Objective MCQs on the Computer Science syllabus (all 10 units here).', 'कंप्यूटर विज्ञान पाठ्यक्रम पर वस्तुनिष्ठ बहुविकल्पीय प्रश्न (यहाँ सभी 10 इकाइयाँ)।')}</li>
          <li>${S('RSSB papers usually carry negative marking (⅓ of a question’s marks) and a 5th option for unattempted questions — always check the latest official notification.', 'RSSB प्रश्नपत्रों में सामान्यतः ऋणात्मक अंकन (प्रश्न के अंकों का ⅓) तथा अनुत्तरित प्रश्न के लिए 5वाँ विकल्प होता है — नवीनतम आधिकारिक अधिसूचना अवश्य देखें।')}</li>
          <li>${S('Bilingual paper: Hindi + English terms both matter.', 'द्विभाषी प्रश्नपत्र: हिंदी व अंग्रेज़ी दोनों शब्दावली महत्वपूर्ण।')}</li></ul></div>
        <div class="panel pad"><h3>🔁 ${S('How to use this site', 'इस साइट का उपयोग कैसे करें')}</h3><ul>
          <li>${S('Read the Lesson → revise Key Points → attempt the Quiz.', 'पाठ पढ़ें → मुख्य बिंदु दोहराएँ → क्विज़ हल करें।')}</li>
          <li>${S('Switch language anytime: EN / हिं / EN+हिं (side-by-side).', 'कभी भी भाषा बदलें: EN / हिं / EN+हिं (साथ-साथ)।')}</li>
          <li>${S('Press / to search any term instantly.', 'किसी भी शब्द को तुरंत खोजने के लिए / दबाएँ।')}</li></ul></div>
        <div class="panel pad"><h3>🏆 ${S('Recent mock tests', 'हाल के मॉक टेस्ट')}</h3>
          ${prog.mocks.length ? prog.mocks.slice(0, 5).map(m => `<div class="history-row"><span>${new Date(m.at).toLocaleDateString()} · ${m.n} Q</span><b>${m.net} / ${m.max} (${m.pct}%)</b></div>`).join('') :
        `<p class="muted" style="margin:0">${S('No mock test taken yet. Try a 25-question test!', 'अभी तक कोई मॉक टेस्ट नहीं दिया। 25 प्रश्नों का टेस्ट आज़माएँ!')}</p>`}
          <div style="margin-top:12px"><a class="btn sm primary" href="#/mock">${S('Start a mock test', 'मॉक टेस्ट शुरू करें')}</a></div></div>
      </div></div>`;
    main.innerHTML = h;
  }

  // ---------- UNIT ----------
  function renderUnit(u) {
    document.title = tx(u.title).en + ' · BCI CS';
    const i = units.indexOf(u);
    const up = unitProgress(u);
    let h = `<div class="container" style="--uc:${u.color}">
      <div class="crumbs"><a href="#/">🏠 ${S('Home', 'होम')}</a> › <span>${S('Unit', 'इकाई')} ${i + 1}</span></div>
      <section class="unit-head"><div style="font-size:42px">${u.icon || '📘'}</div>
        <div style="opacity:.85;font-weight:700;letter-spacing:.06em;text-transform:uppercase;font-size:13px">${S('Unit', 'इकाई')} ${i + 1} · ${u.topics.length} ${S('topics', 'टॉपिक')}</div>
        <h1>${LS(u.title)}</h1>
        ${u.intro && u.intro.en ? `<p>${L(u.intro)}</p>` : ''}
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px;align-items:center">
          <a class="btn" href="#/t/${u.topics[0] && u.topics[0].id}">▶ ${S('Start unit', 'इकाई शुरू करें')}</a>
          <a class="btn" href="#/mock/${u.id}">⏱️ ${S('Unit test', 'इकाई टेस्ट')}</a>
          <a class="btn" href="#/flash/${u.id}">🃏 ${S('Flash cards', 'फ्लैश कार्ड')}</a>
          <span style="margin-left:auto;font-weight:700">${up.d}/${up.n} ${S('completed', 'पूर्ण')}</span>
        </div></section>
      <div class="topic-list">`;
    u.topics.forEach((t, j) => {
      const qz = prog.quiz[t.id];
      h += `<a class="panel topic-row" href="#/t/${t.id}"><div class="t-num">${j + 1}</div>
        <div><div class="t-title">${LS(t.title)}</div><div class="muted" style="font-size:13px">${readMins(t)} ${S('min read', 'मिनट पठन')} · ${t.quiz.length} ${S('questions', 'प्रश्न')}${(t.visuals || []).length ? ` · ${(t.visuals || []).length} ${S('diagrams', 'चित्र')}` : ''}</div></div>
        <div class="t-side">${prog.done[t.id] ? `<span class="pill ok">✓ ${S('Done', 'पूर्ण')}</span>` : ''}${qz ? `<span class="pill warn">🏅 ${qz.best}%</span>` : ''}</div></a>`;
    });
    main.innerHTML = h + `</div></div>`;
  }

  // ---------- TOPIC ----------
  function fillPlaceholders(html, t) {
    return String(html || '')
      .replace(/(?:<p>\s*)?\{\{fig:(\d+)\}\}(?:\s*<\/p>)?/g, (m, i) => (t.visuals || [])[+i] || '')
      .replace(/(?:<p>\s*)?\{\{widget:(\w+)\}\}(?:\s*<\/p>)?/g, (m, n) => `<div class="widget" data-w="${n}"></div>`);
  }
  function renderLesson(pane, t) {
    const parts = [];
    if (lang !== 'hi') parts.push(`<article class="lesson lesson-en" lang="en">${fillPlaceholders(t.en, t)}</article>`);
    if (lang !== 'en') parts.push(`<article class="lesson lesson-hi" lang="hi">${fillPlaceholders(t.hi || t.en, t)}</article>`);
    pane.innerHTML = `<div class="lesson-wrap">${parts.join('')}</div>`;
    $$('article.lesson', pane).forEach((art, ai) => {
      const hs = $$(':scope > h3', art);
      if (hs.length < 4) return;
      hs.forEach((h, i) => h.id = 'sec-' + ai + '-' + i);
      const nav = document.createElement('details');
      nav.className = 'toc'; nav.open = window.innerWidth > 900;
      nav.innerHTML = `<summary>${art.lang === 'hi' ? '📑 इस पाठ में' : '📑 On this page'} <span class="muted">(${hs.length})</span></summary><ol>${hs.map(h => `<li><span class="toc-link" role="link" tabindex="0" data-to="${h.id}">${esc(h.textContent.replace(/^\s*\d+[.)]\s*/, ''))}</span></li>`).join('')}</ol>`;
      art.prepend(nav);
      const go = e => { const b = e.target.closest('[data-to]'); if (b && (e.type === 'click' || e.key === 'Enter')) document.getElementById(b.dataset.to).scrollIntoView({ behavior: 'smooth', block: 'start' }); }; nav.addEventListener('click', go); nav.addEventListener('keydown', go);
    });
    $$('.widget[data-w]', pane).forEach(el => {
      const fn = window.BCIWidgets && window.BCIWidgets[el.dataset.w];
      if (fn) { try { fn(el, { S, L }); } catch (e) { console.error(e); el.remove(); } } else el.remove();
    });
  }
  function renderTopic(t) {
    const u = t.unit, ui = units.indexOf(u);
    document.title = tx(t.title).en + ' · BCI CS';
    prog.last = t.id; saveProg();
    const gi = allTopics.indexOf(t), prev = allTopics[gi - 1], next = allTopics[gi + 1];
    const kp = t.keyPoints || { en: [], hi: [] };
    const kpn = Math.max((kp.en || []).length, (kp.hi || []).length);
    const qz = prog.quiz[t.id];
    main.innerHTML = `<div class="container topic-c" style="--uc:${u.color}">
      <div class="crumbs"><a href="#/">🏠</a> › <a href="#/u/${u.id}">${u.icon} ${L(u.title)}</a> › <span>${S('Topic', 'टॉपिक')} ${t.idx + 1}</span></div>
      <h1 class="topic-title">${LS(t.title)}</h1>
      <div class="topic-meta"><span class="pill">📖 ${readMins(t)} ${S('min read', 'मिनट पठन')}</span>
        <span class="pill">📝 ${t.quiz.length} MCQs</span>
        ${prog.done[t.id] ? `<span class="pill ok">✓ ${S('Completed', 'पूर्ण')}</span>` : ''}
        ${qz ? `<span class="pill warn">🏅 ${S('Best', 'सर्वश्रेष्ठ')} ${qz.best}%</span>` : ''}
        <button class="pill save-btn ${prog.saved[t.id] ? 'on' : ''}" id="saveBtn">🔖 ${prog.saved[t.id] ? S('Saved', 'सहेजा गया') : S('Save topic', 'टॉपिक सहेजें')}</button></div>
      <div class="tabs" role="tablist">
        <button data-tab="lesson" class="on">📖 ${S('Lesson', 'पाठ')}</button>
        <button data-tab="kp">⚡ ${S('Key Points', 'मुख्य बिंदु')}<span class="cnt">${kpn}</span></button>
        <button data-tab="quiz">📝 ${S('Quiz', 'क्विज़')}<span class="cnt">${t.quiz.length}</span></button>
      </div>
      <div class="tab-pane on" data-pane="lesson" id="lessonPane"></div>
      <div class="tab-pane" data-pane="kp">${renderKP(kp)}</div>
      <div class="tab-pane" data-pane="quiz" id="quizPane"></div>
      <div class="panel complete-bar">
        <div><b>${S('Finished this topic?', 'यह टॉपिक पूरा हुआ?')}</b><div class="muted" style="font-size:14px">${S('Mark it complete and test yourself.', 'इसे पूर्ण चिह्नित करें और स्वयं को परखें।')}</div></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn ${prog.done[t.id] ? 'ok' : ''}" id="doneBtn">${prog.done[t.id] ? '✓ ' + S('Completed', 'पूर्ण') : S('Mark as complete', 'पूर्ण चिह्नित करें')}</button>
          <button class="btn primary" data-goto="quiz">📝 ${S('Take the quiz', 'क्विज़ दें')}</button></div></div>
      <div class="topic-foot">
        ${prev ? `<a class="panel nav-card" href="#/t/${prev.id}"><small>← ${S('Previous', 'पिछला')}</small>${L(prev.title)}</a>` : '<span></span>'}
        ${next ? `<a class="panel nav-card next" href="#/t/${next.id}"><small>${S('Next', 'अगला')} →</small>${L(next.title)}</a>` : '<span></span>'}
      </div></div>`;
    renderLesson($('#lessonPane'), t);
    const showTab = name => {
      $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
      $$('.tab-pane').forEach(p => p.classList.toggle('on', p.dataset.pane === name));
      const tabs = $('.tabs'); const y = tabs.getBoundingClientRect().top + window.scrollY - 70;
      if (window.scrollY > y) window.scrollTo({ top: y, behavior: 'smooth' });
    };
    $$('.tabs button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
    $$('[data-goto]').forEach(b => b.addEventListener('click', () => showTab(b.dataset.goto)));
    $('#doneBtn').addEventListener('click', e => {
      if (prog.done[t.id]) delete prog.done[t.id]; else prog.done[t.id] = Date.now();
      saveProg();
      e.currentTarget.className = 'btn ' + (prog.done[t.id] ? 'ok' : '');
      e.currentTarget.innerHTML = prog.done[t.id] ? '✓ ' + S('Completed', 'पूर्ण') : S('Mark as complete', 'पूर्ण चिह्नित करें');
      if (prog.done[t.id]) toast('✅ ' + S('Topic marked complete', 'टॉपिक पूर्ण चिह्नित'));
      renderSidebar({ page: 'topic', unit: u.id, topic: t.id });
    });
    $('#saveBtn').addEventListener('click', e => {
      if (prog.saved[t.id]) delete prog.saved[t.id]; else prog.saved[t.id] = Date.now();
      saveProg(); const on = !!prog.saved[t.id];
      e.currentTarget.classList.toggle('on', on);
      e.currentTarget.innerHTML = '🔖 ' + (on ? S('Saved', 'सहेजा गया') : S('Save topic', 'टॉपिक सहेजें'));
      toast(on ? '🔖 ' + S('Saved for later', 'बाद के लिए सहेजा') : S('Removed from saved', 'सहेजे गए से हटाया'));
    });
    topicQuiz($('#quizPane'), t);
  }
  function renderKP(kp) {
    const en = kp.en || [], hi = kp.hi || [];
    const n = Math.max(en.length, hi.length);
    if (!n) return `<p class="muted">—</p>`;
    let h = `<div class="box tip">${S('Read these just before the exam — they are the most frequently asked facts of this topic.', 'इन्हें परीक्षा से ठीक पहले पढ़ें — ये इस टॉपिक के सबसे अधिक पूछे जाने वाले तथ्य हैं।')}</div><ol class="kp-list">`;
    for (let i = 0; i < n; i++) h += `<li>${LS({ en: en[i] || hi[i], hi: hi[i] || en[i] })}</li>`;
    return h + `</ol>`;
  }

  // ---------- QUIZ ENGINE (topic quiz, daily practice, mistakes) ----------
  /** items: [{t, qi}] · opts: {title, showTopic, onFinish(correct, total, resultEl)} */
  function runQuiz(pane, items, opts) {
    opts = opts || {};
    if (!items.length) { pane.innerHTML = `<p class="muted">${S('Quiz coming soon.', 'क्विज़ जल्द आ रहा है।')}</p>`; return; }
    let answered = 0, correct = 0;
    let h = `<div class="quiz-head"><b>${opts.title || S('Quiz', 'क्विज़')}</b><div class="bar"><i class="qBar" style="width:0%"></i></div><span class="muted qCount">0/${items.length}</span></div>`;
    items.forEach(({ t, qi }, n) => {
      const q = t.quiz[qi];
      h += `<div class="q-card" data-n="${n}"><div class="q-n"><span>${S('Question', 'प्रश्न')} ${n + 1}</span>${opts.showTopic ? `<a href="#/t/${t.id}" style="text-transform:none;letter-spacing:0">${t.unit.icon} ${L(t.title)} →</a>` : ''}</div>
        <div class="q-text">${LS(q.q)}</div><div class="opts">`;
      for (let k = 0; k < 4; k++) h += `<button class="opt" data-k="${k}"><span class="key">${KEYS[k]}</span>${LS({ en: (q.o.en || [])[k], hi: (q.o.hi || [])[k] })}</button>`;
      h += `</div><div class="explain"><b>${S('Explanation', 'व्याख्या')}:</b> ${LS(q.e || { en: '', hi: '' })}</div></div>`;
    });
    h += `<div class="qResult"></div>`;
    pane.innerHTML = h;
    $$('.q-card', pane).forEach(card => {
      const { t, qi } = items[+card.dataset.n], q = t.quiz[qi];
      $$('.opt', card).forEach(b => b.addEventListener('click', () => {
        if (card.dataset.done) return;
        card.dataset.done = 1; answered++;
        const k = +b.dataset.k, ok = k === q.a;
        $$('.opt', card).forEach(o => { o.disabled = true; if (+o.dataset.k === q.a) o.classList.add('right'); });
        if (ok) correct++; else b.classList.add('wrong');
        recordAnswer(t, qi, ok); saveProg();
        $('.explain', card).classList.add('show');
        $('.qBar', pane).style.width = (answered * 100 / items.length) + '%';
        $('.qCount', pane).textContent = `${answered}/${items.length} · ✓ ${correct}`;
        if (answered === items.length && opts.onFinish) {
          const r = $('.qResult', pane);
          opts.onFinish(correct, items.length, r);
          r.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }));
    });
  }
  const resultMsg = pct => ({
    emoji: pct >= 90 ? '🏆' : pct >= 70 ? '🎉' : pct >= 50 ? '👍' : '📚',
    msg: pct >= 90 ? S('Outstanding! Exam ready.', 'शानदार! परीक्षा के लिए तैयार।') : pct >= 70 ? S('Great job! Revise the misses.', 'बहुत बढ़िया! गलत उत्तरों को दोहराएँ।') : pct >= 50 ? S('Good effort — re-read the key points.', 'अच्छा प्रयास — मुख्य बिंदु फिर से पढ़ें।') : S('Revise the lesson and try again.', 'पाठ दोहराएँ और फिर से प्रयास करें।')
  });

  // ---------- TOPIC QUIZ ----------
  function topicQuiz(pane, t, order) {
    const qs = order || t.quiz.map((q, i) => i);
    runQuiz(pane, qs.map(qi => ({ t, qi })), {
      title: S('Topic Quiz', 'टॉपिक क्विज़'),
      onFinish(correct, total, r) {
        const pct = Math.round(correct * 100 / total);
        const old = prog.quiz[t.id];
        prog.quiz[t.id] = { best: Math.max(pct, old ? old.best : 0), last: pct, at: Date.now() };
        if (pct >= 60) prog.done[t.id] = prog.done[t.id] || Date.now();
        saveProg();
        renderSidebar({ page: 'topic', unit: t.unit.id, topic: t.id });
        const m = resultMsg(pct), nx = allTopics[allTopics.indexOf(t) + 1];
        r.innerHTML = `<div class="panel result-card"><div class="emoji">${m.emoji}</div><div class="big">${correct}/${total}</div>
          <div style="font-weight:700;font-size:18px">${pct}% — ${m.msg}</div>
          ${pct >= 60 ? `<div class="muted" style="margin-top:6px">✓ ${S('Topic marked complete', 'टॉपिक पूर्ण चिह्नित')}</div>` : ''}
          ${correct < total ? `<div class="muted" style="margin-top:6px">❌ ${S('Wrong answers were added to', 'गलत उत्तर जोड़े गए')} <a href="#/mistakes">${S('My Mistakes', 'मेरी गलतियाँ')}</a></div>` : ''}
          <div class="result-actions"><button class="btn primary retryQ">🔄 ${S('Retry (shuffled)', 'पुनः प्रयास (क्रम बदला)')}</button>
          ${nx ? `<a class="btn" href="#/t/${nx.id}">${S('Next topic', 'अगला टॉपिक')} →</a>` : ''}</div></div>`;
        $('.retryQ', r).addEventListener('click', () => { topicQuiz(pane, t, shuffle(t.quiz.map((q, i) => i))); pane.scrollIntoView({ behavior: 'smooth' }); });
      }
    });
  }

  // ---------- MOCK TEST ----------
  function renderMockSetup(preUnit) {
    document.title = 'Mock Test · BCI CS';
    const sel = preUnit && unitById[preUnit] ? [preUnit] : units.map(u => u.id);
    main.innerHTML = `<div class="container"><div class="crumbs"><a href="#/">🏠 ${S('Home', 'होम')}</a> › ${S('Mock Test', 'मॉक टेस्ट')}</div>
      <h1 class="topic-title">⏱️ ${S('Mock Test', 'मॉक टेस्ट')}</h1>
      <p class="muted">${S('Exam-like practice: random questions, timer, question palette, mark-for-review and negative marking.', 'परीक्षा जैसा अभ्यास: यादृच्छिक प्रश्न, टाइमर, प्रश्न पैलेट, समीक्षा हेतु चिह्नित और ऋणात्मक अंकन।')}</p>
      <div class="panel pad">
        <h3 style="margin-top:0">1. ${S('Choose units', 'इकाइयाँ चुनें')}</h3>
        <div style="display:flex;gap:8px"><button class="btn sm" id="allU">${S('Select all', 'सभी चुनें')}</button><button class="btn sm" id="noneU">${S('Clear', 'हटाएँ')}</button></div>
        <div class="setup-grid">${units.map(u => `<label class="check"><input type="checkbox" value="${u.id}" ${sel.includes(u.id) ? 'checked' : ''}> ${u.icon} ${L(u.title)} <span class="muted" style="margin-left:auto;font-size:12px">${u.topics.reduce((s, t) => s + t.quiz.length, 0)}</span></label>`).join('')}</div>
        <h3>2. ${S('Settings', 'सेटिंग्स')}</h3>
        <div class="form-row">
          <div><span class="lbl">${S('Questions', 'प्रश्न')}</span><div class="seg">${[25, 50, 100, 150].map((n, i) => `<label><input type="radio" name="cnt" value="${n}" ${i === 0 ? 'checked' : ''}>${n}</label>`).join('')}</div></div>
          <div><span class="lbl">${S('Negative marking', 'ऋणात्मक अंकन')}</span><div class="seg"><label><input type="radio" name="neg" value="0.3333" checked>−⅓</label><label><input type="radio" name="neg" value="0.25">−¼</label><label><input type="radio" name="neg" value="0">${S('None', 'नहीं')}</label></div></div>
          <div><span class="lbl">${S('Time per question', 'प्रति प्रश्न समय')}</span><div class="seg"><label><input type="radio" name="tpq" value="60" checked>60s</label><label><input type="radio" name="tpq" value="45">45s</label><label><input type="radio" name="tpq" value="0">∞</label></div></div>
        </div>
        <button class="btn primary" id="startMock" style="margin-top:8px">🚀 ${S('Start test', 'टेस्ट शुरू करें')}</button>
        <span class="muted" id="mockErr" style="margin-left:10px"></span>
      </div></div>`;
    $('#allU').onclick = () => $$('.setup-grid input').forEach(c => c.checked = true);
    $('#noneU').onclick = () => $$('.setup-grid input').forEach(c => c.checked = false);
    $('#startMock').onclick = () => {
      const us = $$('.setup-grid input:checked').map(c => c.value);
      const pool = [];
      allTopics.filter(t => us.includes(t.unit.id)).forEach(t => t.quiz.forEach((q, i) => pool.push({ t, q, qi: i })));
      if (!pool.length) { $('#mockErr').innerHTML = S('Select at least one unit.', 'कम से कम एक इकाई चुनें।'); return; }
      const n = Math.min(+$('input[name=cnt]:checked').value, pool.length);
      // balanced sample across units
      const byU = {}; pool.forEach(p => (byU[p.t.unit.id] = byU[p.t.unit.id] || []).push(p));
      Object.keys(byU).forEach(k => byU[k] = shuffle(byU[k]));
      const picked = []; let ks = Object.keys(byU);
      while (picked.length < n && ks.length) { ks = ks.filter(k => byU[k].length); ks.forEach(k => { if (picked.length < n && byU[k].length) picked.push(byU[k].pop()); }); }
      startExam(shuffle(picked), +$('input[name=neg]:checked').value, +$('input[name=tpq]:checked').value);
    };
  }
  function startExam(qs, neg, tpq) {
    exam = { qs, ans: Array(qs.length).fill(null), rev: Array(qs.length).fill(false), cur: 0, neg, end: tpq ? Date.now() + qs.length * tpq * 1000 : 0, start: Date.now() };
    main.innerHTML = `<div class="container wide"><div class="exam-layout">
      <div id="examQ"></div>
      <aside class="panel pad exam-side">
        <div class="timer" id="timer">${exam.end ? '' : '∞'}</div>
        <div class="palette" id="palette"></div>
        <div class="legend"><span><i style="background:var(--ok)"></i>${S('Answered', 'उत्तरित')}</span><span><i style="background:var(--a5)"></i>${S('Review', 'समीक्षा')}</span><span><i style="border:1px solid var(--border)"></i>${S('Not answered', 'अनुत्तरित')}</span></div>
        <button class="btn primary" id="submitExam" style="width:100%;justify-content:center;margin-top:14px">✅ ${S('Submit test', 'टेस्ट जमा करें')}</button>
      </aside></div></div>`;
    $('#submitExam').onclick = () => {
      const un = exam.ans.filter(a => a == null).length;
      if (un && !confirm(`${un} unanswered. Submit? / ${un} प्रश्न अनुत्तरित हैं। जमा करें?`)) return;
      submitExam();
    };
    if (exam.end) { tick(); exam.timer = setInterval(tick, 1000); }
    drawQ();
  }
  function tick() {
    if (!exam) return;
    const left = Math.max(0, Math.round((exam.end - Date.now()) / 1000));
    const el = $('#timer'); if (!el) return;
    el.textContent = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
    el.classList.toggle('low', left < 60);
    if (left <= 0) { toast('⏰ ' + S('Time up!', 'समय समाप्त!')); submitExam(); }
  }
  function drawQ() {
    const i = exam.cur, { q, t } = exam.qs[i];
    let h = `<div class="q-card"><div class="q-n"><span>${S('Question', 'प्रश्न')} ${i + 1} / ${exam.qs.length}</span><span class="muted" style="text-transform:none;letter-spacing:0">${t.unit.icon} ${L(t.title)}</span></div>
      <div class="q-text">${LS(q.q)}</div><div class="opts">`;
    for (let k = 0; k < 4; k++) h += `<button class="opt ${exam.ans[i] === k ? 'sel' : ''}" data-k="${k}"><span class="key">${KEYS[k]}</span>${LS({ en: (q.o.en || [])[k], hi: (q.o.hi || [])[k] })}</button>`;
    h += `</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px">
      <button class="btn" id="pv" ${i === 0 ? 'disabled' : ''}>← ${S('Previous', 'पिछला')}</button>
      <button class="btn" id="mr">${exam.rev[i] ? '★ ' + S('Unmark review', 'समीक्षा हटाएँ') : '☆ ' + S('Mark for review', 'समीक्षा हेतु चिह्नित')}</button>
      <button class="btn" id="cl">${S('Clear', 'साफ़ करें')}</button>
      <button class="btn primary" id="nx" style="margin-left:auto">${i === exam.qs.length - 1 ? S('Finish', 'समाप्त') : S('Save & Next', 'सेव करें व आगे')} →</button></div></div>`;
    $('#examQ').innerHTML = h;
    $$('#examQ .opt').forEach(b => b.onclick = () => { exam.ans[i] = +b.dataset.k; $$('#examQ .opt').forEach(o => o.classList.toggle('sel', o === b)); drawPalette(); });
    $('#pv').onclick = () => { exam.cur--; drawQ(); };
    $('#nx').onclick = () => { if (i < exam.qs.length - 1) { exam.cur++; drawQ(); } else $('#submitExam').click(); };
    $('#mr').onclick = () => { exam.rev[i] = !exam.rev[i]; drawQ(); };
    $('#cl').onclick = () => { exam.ans[i] = null; drawQ(); };
    drawPalette();
  }
  function drawPalette() {
    const p = $('#palette');
    p.innerHTML = exam.qs.map((_, j) => `<button class="${exam.rev[j] ? 'rev' : exam.ans[j] != null ? 'ans' : ''} ${j === exam.cur ? 'cur' : ''}" data-j="${j}">${j + 1}</button>`).join('');
    $$('button', p).forEach(b => b.onclick = () => { exam.cur = +b.dataset.j; drawQ(); });
  }
  function submitExam() {
    if (!exam) return;
    clearInterval(exam.timer);
    const e = exam; exam = null;
    let c = 0, w = 0, s = 0; const per = {};
    e.qs.forEach(({ q, t }, i) => {
      const u = t.unit.id; per[u] = per[u] || { c: 0, n: 0 }; per[u].n++;
      if (e.ans[i] == null) s++; else if (e.ans[i] === q.a) { c++; per[u].c++; } else w++;
      if (e.ans[i] != null) recordAnswer(t, e.qs[i].qi, e.ans[i] === q.a);
    });
    const net = Math.round((c - w * e.neg) * 100) / 100, max = e.qs.length;
    const pct = Math.max(0, Math.round(net * 100 / max));
    const mins = Math.round((Date.now() - e.start) / 60000);
    prog.mocks.unshift({ at: Date.now(), n: max, c, w, s, net, max, pct }); prog.mocks = prog.mocks.slice(0, 20); saveProg();
    let h = `<div class="container"><div class="crumbs"><a href="#/">🏠</a> › ${S('Mock Test Result', 'मॉक टेस्ट परिणाम')}</div>
      <div class="panel result-card"><div class="emoji">${pct >= 75 ? '🏆' : pct >= 50 ? '🎉' : '📚'}</div>
      <div class="big">${net} / ${max}</div><div style="font-weight:700">${pct}% · ${mins} ${S('min', 'मिनट')}</div>
      <div class="score-grid"><div class="panel"><b style="color:var(--ok)">${c}</b>${S('Correct', 'सही')}</div><div class="panel"><b style="color:var(--bad)">${w}</b>${S('Wrong', 'गलत')}</div><div class="panel"><b>${s}</b>${S('Skipped', 'छोड़े')}</div><div class="panel"><b>−${Math.round(w * e.neg * 100) / 100}</b>${S('Negative', 'ऋणात्मक')}</div></div>
      <div class="unit-break" style="text-align:left">${Object.entries(per).map(([u, v]) => `<div class="ub"><span>${unitById[u].icon} ${L(unitById[u].title)}</span><div class="bar"><i style="width:${v.c * 100 / v.n}%;background:${unitById[u].color}"></i></div><b>${v.c}/${v.n}</b></div>`).join('')}</div>
      <div class="result-actions"><a class="btn primary" href="#/mock">🔄 ${S('New test', 'नया टेस्ट')}</a><button class="btn" id="onlyWrong">${S('Show only wrong/skipped', 'केवल गलत/छोड़े दिखाएँ')}</button></div></div>
      <h2 style="margin-top:30px">${S('Answer review', 'उत्तर समीक्षा')}</h2><div id="review">`;
    e.qs.forEach(({ q, t }, i) => {
      const a = e.ans[i], ok = a === q.a;
      h += `<div class="q-card" data-ok="${ok ? 1 : 0}"><div class="q-n"><span>${S('Question', 'प्रश्न')} ${i + 1} ${a == null ? '· ' + S('Skipped', 'छोड़ा') : ok ? '· ✓' : '· ✗'}</span><a href="#/t/${t.id}" style="text-transform:none;letter-spacing:0">${L(t.title)} →</a></div>
        <div class="q-text">${LS(q.q)}</div><div class="opts">`;
      for (let k = 0; k < 4; k++) h += `<button class="opt ${k === q.a ? 'right' : (k === a ? 'wrong' : '')}" disabled><span class="key">${KEYS[k]}</span>${LS({ en: (q.o.en || [])[k], hi: (q.o.hi || [])[k] })}</button>`;
      h += `</div><div class="explain show"><b>${S('Explanation', 'व्याख्या')}:</b> ${LS(q.e || { en: '', hi: '' })}</div></div>`;
    });
    main.innerHTML = h + `</div></div>`;
    $('#onlyWrong').onclick = ev => { const on = ev.currentTarget.classList.toggle('primary'); $$('#review .q-card').forEach(c => c.style.display = on && c.dataset.ok === '1' ? 'none' : ''); };
    window.scrollTo(0, 0);
  }

  // ---------- REVISION ----------
  function renderRevision() {
    document.title = 'Quick Revision · BCI CS';
    let h = `<div class="container"><div class="crumbs"><a href="#/">🏠 ${S('Home', 'होम')}</a> › ${S('Quick Revision', 'त्वरित पुनरावृत्ति')}</div>
      <h1 class="topic-title">⚡ ${S('Quick Revision — all key points', 'त्वरित पुनरावृत्ति — सभी मुख्य बिंदु')}</h1>
      <p class="muted">${S('One-page summary of every exam fact, unit by unit. Ideal for the last week before the exam.', 'हर परीक्षा तथ्य का एक-पृष्ठीय सार, इकाई-वार। परीक्षा से पहले के अंतिम सप्ताह के लिए आदर्श।')}</p>
      <div style="display:flex;gap:8px;margin:12px 0 18px"><button class="btn sm" id="expAll">${S('Expand all', 'सभी खोलें')}</button><button class="btn sm" id="colAll">${S('Collapse all', 'सभी बंद करें')}</button><button class="btn sm" onclick="window.print()">🖨️ ${S('Print', 'प्रिंट')}</button></div>`;
    units.forEach((u, i) => {
      h += `<details class="panel rev-unit" ${i === 0 ? 'open' : ''}><summary><span style="font-size:22px">${u.icon}</span>${S('Unit', 'इकाई')} ${i + 1}: ${L(u.title)}</summary><div class="rev-body">`;
      u.topics.forEach(t => {
        const kp = t.keyPoints || {}; const en = kp.en || [], hi = kp.hi || [];
        h += `<div class="rev-topic"><h4><a href="#/t/${t.id}">${L(t.title)}</a></h4><ul>`;
        for (let j = 0; j < Math.max(en.length, hi.length); j++) h += `<li>${LS({ en: en[j] || hi[j], hi: hi[j] || en[j] })}</li>`;
        h += `</ul></div>`;
      });
      h += `</div></details>`;
    });
    main.innerHTML = h + `</div>`;
    $('#expAll').onclick = () => $$('.rev-unit').forEach(d => d.open = true);
    $('#colAll').onclick = () => $$('.rev-unit').forEach(d => d.open = false);
  }

  // ---------- FLASH CARDS ----------
  function renderFlash(uid) {
    document.title = 'Flash Cards · BCI CS';
    const pool = [];
    allTopics.filter(t => !uid || t.unit.id === uid).forEach(t => t.quiz.forEach(q => pool.push({ t, q })));
    let deck = shuffle(pool), i = 0, known = 0;
    main.innerHTML = `<div class="container"><div class="crumbs"><a href="#/">🏠 ${S('Home', 'होम')}</a> › ${S('Flash Cards', 'फ्लैश कार्ड')}</div>
      <h1 class="topic-title">🃏 ${S('Flash Cards', 'फ्लैश कार्ड')}</h1>
      <div class="form-row"><select class="w-select" id="fcUnit"><option value="">${'All units / सभी इकाइयाँ'}</option>${units.map(u => `<option value="${u.id}" ${u.id === uid ? 'selected' : ''}>${u.icon} ${tx(u.title).en} / ${tx(u.title).hi}</option>`).join('')}</select>
      <span class="muted" id="fcCount"></span></div>
      <div class="flash" id="flash"><div class="flash-inner"><div class="flash-face front" id="fcFront"></div><div class="flash-face back" id="fcBack"></div></div></div>
      <p class="muted" style="text-align:center">${S('Tap the card to flip', 'पलटने के लिए कार्ड पर टैप करें')}</p>
      <div class="result-actions"><button class="btn" id="fcPrev">←</button><button class="btn" id="fcAgain">🔁 ${S('Again', 'फिर से')}</button><button class="btn ok" id="fcKnow">✓ ${S('I knew it', 'मुझे पता था')}</button><button class="btn" id="fcNext">→</button></div></div>`;
    $('#fcUnit').onchange = e => { location.hash = '#/flash' + (e.target.value ? '/' + e.target.value : ''); };
    const fl = $('#flash');
    fl.onclick = () => fl.classList.toggle('flip');
    function show() {
      if (!deck.length) { $('#fcFront').innerHTML = '—'; return; }
      fl.classList.remove('flip');
      const { q, t } = deck[i];
      setTimeout(() => {
        $('#fcFront').innerHTML = `<div><div style="font-size:12px;opacity:.8;margin-bottom:10px">${t.unit.icon} ${L(t.title)}</div>${LS(q.q)}</div>`;
        $('#fcBack').innerHTML = `<div><div style="color:var(--ok);font-size:20px;margin-bottom:10px">✓ ${LS({ en: q.o.en[q.a], hi: q.o.hi[q.a] })}</div><div class="muted" style="font-size:14.5px;font-weight:500">${LS(q.e || {})}</div></div>`;
      }, fl.classList.contains('flip') ? 250 : 0);
      $('#fcCount').innerHTML = `${i + 1} / ${deck.length} · ✓ ${known}`;
    }
    $('#fcNext').onclick = () => { i = (i + 1) % deck.length; show(); };
    $('#fcPrev').onclick = () => { i = (i - 1 + deck.length) % deck.length; show(); };
    $('#fcKnow').onclick = () => { known++; deck.splice(i, 1); if (!deck.length) { deck = shuffle(pool); known = 0; toast('🏆 ' + S('Deck finished!', 'डेक पूरा!')); } i = i % deck.length; show(); };
    $('#fcAgain').onclick = () => { const c = deck.splice(i, 1)[0]; deck.push(c); i = i % deck.length; show(); };
    show();
  }

  // ---------- DAILY PRACTICE ----------
  function streak() {
    let n = 0; const d = new Date();
    if (!prog.daily[todayKey()]) d.setDate(d.getDate() - 1);
    for (;;) { const k = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); if (!prog.daily[k]) break; n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function renderPractice() {
    document.title = 'Daily Practice · BCI CS';
    // weight: topics never quizzed or weak get picked more often
    const pool = [];
    allTopics.forEach(t => {
      const b = prog.quiz[t.id] ? prog.quiz[t.id].best : -1;
      const w = b < 0 ? 3 : b < 60 ? 3 : b < 85 ? 2 : 1;
      t.quiz.forEach((q, qi) => { for (let i = 0; i < w; i++) pool.push({ t, qi }); });
    });
    const picked = [], seen = new Set(), sh = shuffle(pool), usedU = {};
    for (const p of sh) { // max 2 per unit so the set is mixed
      const k = qKey(p.t, p.qi); if (seen.has(k) || (usedU[p.t.unit.id] || 0) >= 2) continue;
      seen.add(k); usedU[p.t.unit.id] = (usedU[p.t.unit.id] || 0) + 1; picked.push(p); if (picked.length === 10) break;
    }
    const today = prog.daily[todayKey()], st = streak();
    main.innerHTML = `<div class="container"><div class="crumbs"><a href="#/">🏠 ${S('Home', 'होम')}</a> › ${S('Daily Practice', 'दैनिक अभ्यास')}</div>
      <h1 class="topic-title">🎯 ${S('Daily Practice', 'दैनिक अभ्यास')}</h1>
      <p class="muted">${S('10 mixed questions from across the syllabus, chosen more often from topics you have not mastered yet. Do one set every day.', 'पूरे पाठ्यक्रम से 10 मिश्रित प्रश्न — जिन टॉपिक में आप अभी कमज़ोर हैं, उनसे अधिक। रोज़ एक सेट हल करें।')}</p>
      <div class="stats" style="margin:14px 0">
        <div class="panel stat"><b>🔥 ${st}</b><span>${S('Day streak', 'दिन लगातार')}</span></div>
        <div class="panel stat"><b>${today ? today.c + '/' + today.n : '—'}</b><span>${S("Today's score", 'आज का स्कोर')}</span></div>
        <div class="panel stat"><b>${Object.keys(prog.daily).length}</b><span>${S('Days practised', 'अभ्यास के दिन')}</span></div>
        <div class="panel stat"><b>${liveWrong().length}</b><span>${S('Mistakes to revise', 'दोहराने योग्य गलतियाँ')}</span></div>
      </div><div id="pq"></div></div>`;
    runQuiz($('#pq'), picked, {
      title: S("Today's 10", 'आज के 10'), showTopic: true,
      onFinish(c, n, r) {
        const old = prog.daily[todayKey()];
        prog.daily[todayKey()] = { c: Math.max(c, old ? old.c : 0), n, at: Date.now() }; saveProg();
        const pct = Math.round(c * 100 / n), m = resultMsg(pct);
        r.innerHTML = `<div class="panel result-card"><div class="emoji">${m.emoji}</div><div class="big">${c}/${n}</div>
          <div style="font-weight:700;font-size:18px">${pct}% — ${m.msg}</div>
          <div class="muted" style="margin-top:6px">🔥 ${S('Streak', 'लगातार')}: ${streak()} ${S('day(s)', 'दिन')}</div>
          <div class="result-actions"><button class="btn primary" id="anotherSet">🔄 ${S('Another set', 'एक और सेट')}</button>
          ${liveWrong().length ? `<a class="btn" href="#/mistakes">❌ ${S('Revise mistakes', 'गलतियाँ दोहराएँ')}</a>` : ''}</div></div>`;
        $('#anotherSet').onclick = () => renderPractice();
        renderSidebar({ page: 'practice' });
      }
    });
  }

  // ---------- MY MISTAKES ----------
  function renderMistakes() {
    document.title = 'My Mistakes · BCI CS';
    const keys = liveWrong().sort((a, b) => prog.wrong[b].at - prog.wrong[a].at);
    const items = keys.map(k => { const [tid, qi] = k.split(':'); return { t: topicById[tid], qi: +qi, k }; });
    let h = `<div class="container"><div class="crumbs"><a href="#/">🏠 ${S('Home', 'होम')}</a> › ${S('My Mistakes', 'मेरी गलतियाँ')}</div>
      <h1 class="topic-title">❌ ${S('My Mistakes', 'मेरी गलतियाँ')}</h1>
      <p class="muted">${S('Every question you answer wrongly in a topic quiz, daily practice or mock test is saved here automatically. Answer it correctly once and it leaves the list.', 'टॉपिक क्विज़, दैनिक अभ्यास या मॉक टेस्ट में गलत हुआ हर प्रश्न यहाँ अपने-आप सहेजा जाता है। एक बार सही उत्तर देने पर वह सूची से हट जाता है।')}</p>`;
    if (!items.length) {
      main.innerHTML = h + `<div class="panel pad" style="text-align:center"><div style="font-size:46px">🎉</div><h3>${S('No mistakes to revise!', 'दोहराने के लिए कोई गलती नहीं!')}</h3>
        <p class="muted">${S('Take a quiz or the daily practice — any wrong answers will appear here.', 'कोई क्विज़ या दैनिक अभ्यास करें — गलत उत्तर यहाँ दिखेंगे।')}</p>
        <a class="btn primary" href="#/practice">🎯 ${S('Daily Practice', 'दैनिक अभ्यास')}</a></div></div>`;
      return;
    }
    const byU = {}; items.forEach(it => (byU[it.t.unit.id] = byU[it.t.unit.id] || []).push(it));
    h += `<div class="panel pad"><div class="unit-break" style="margin:0">${units.filter(u => byU[u.id]).map(u => `<div class="ub"><span>${u.icon} ${L(u.title)}</span><div class="bar"><i style="width:${Math.min(100, byU[u.id].length * 100 / items.length)}%;background:${u.color}"></i></div><b>${byU[u.id].length}</b></div>`).join('')}</div>
      <div class="result-actions" style="justify-content:flex-start"><button class="btn primary" id="mzGo">🔁 ${S('Practise', 'अभ्यास करें')} ${Math.min(20, items.length)} ${S('mistakes', 'गलतियाँ')}</button>
      <select class="w-select" id="mzUnit"><option value="">${S('All units', 'सभी इकाइयाँ')}</option>${units.filter(u => byU[u.id]).map(u => `<option value="${u.id}">${u.icon} ${tx(u.title).en} (${byU[u.id].length})</option>`).join('')}</select>
      <button class="btn" id="mzClear">🗑️ ${S('Clear list', 'सूची साफ़ करें')}</button></div></div>
      <div id="mzArea"><h2 style="margin-top:26px">${S('Saved questions', 'सहेजे गए प्रश्न')} (${items.length})</h2>`;
    items.forEach(({ t, qi, k }) => {
      const q = t.quiz[qi];
      h += `<div class="q-card mz-row"><div class="q-n"><span>✗ ${prog.wrong[k].n}×</span><a href="#/t/${t.id}" style="text-transform:none;letter-spacing:0">${t.unit.icon} ${L(t.title)} →</a></div>
        <div class="q-text">${LS(q.q)}</div>
        <div class="mz-ans">✓ ${LS({ en: q.o.en[q.a], hi: q.o.hi[q.a] })}</div>
        <details class="mz-exp"><summary>${S('Explanation', 'व्याख्या')}</summary>${LS(q.e || {})}</details></div>`;
    });
    main.innerHTML = h + `</div></div>`;
    $('#mzGo').onclick = () => {
      const u = $('#mzUnit').value;
      const set = shuffle(items.filter(it => !u || it.t.unit.id === u)).slice(0, 20);
      $('#mzArea').innerHTML = '';
      runQuiz($('#mzArea'), set, {
        title: S('Mistake revision', 'गलतियों का अभ्यास'), showTopic: true,
        onFinish(c, n, r) {
          r.innerHTML = `<div class="panel result-card"><div class="emoji">${c === n ? '🏆' : '💪'}</div><div class="big">${c}/${n}</div>
            <div style="font-weight:700">${S('Correct answers were removed from your list.', 'सही उत्तर आपकी सूची से हटा दिए गए।')} ${liveWrong().length} ${S('left', 'शेष')}</div>
            <div class="result-actions"><button class="btn primary" id="mzBack">↩ ${S('Back to list', 'सूची पर लौटें')}</button></div></div>`;
          $('#mzBack').onclick = () => { renderMistakes(); renderSidebar({ page: 'mistakes' }); window.scrollTo(0, 0); };
          renderSidebar({ page: 'mistakes' });
        }
      });
      $('#mzArea').scrollIntoView({ behavior: 'smooth' });
    };
    $('#mzClear').onclick = () => {
      if (!confirm('Clear all saved mistakes? / सभी सहेजी गलतियाँ हटाएँ?')) return;
      prog.wrong = {}; saveProg(); renderMistakes(); renderSidebar({ page: 'mistakes' });
    };
  }

  // ---------- SAVED TOPICS ----------
  function renderSaved() {
    document.title = 'Saved Topics · BCI CS';
    const list = Object.keys(prog.saved).filter(k => topicById[k]).sort((a, b) => prog.saved[b] - prog.saved[a]).map(k => topicById[k]);
    let h = `<div class="container"><div class="crumbs"><a href="#/">🏠 ${S('Home', 'होम')}</a> › ${S('Saved Topics', 'सहेजे गए टॉपिक')}</div>
      <h1 class="topic-title">🔖 ${S('Saved Topics', 'सहेजे गए टॉपिक')}</h1>
      <p class="muted">${S('Topics you bookmarked with the 🔖 button for later revision.', 'बाद में दोहराने के लिए 🔖 बटन से सहेजे गए टॉपिक।')}</p><div class="topic-list">`;
    if (!list.length) h += `<div class="panel pad muted">${S('Nothing saved yet. Open any topic and press “🔖 Save topic”.', 'अभी कुछ सहेजा नहीं गया। कोई टॉपिक खोलें और “🔖 टॉपिक सहेजें” दबाएँ।')}</div>`;
    list.forEach(t => {
      const qz = prog.quiz[t.id];
      h += `<div class="panel topic-row"><div class="t-num" style="background:${t.unit.color}">${t.unit.icon}</div>
        <a href="#/t/${t.id}" style="color:inherit"><div class="t-title">${LS(t.title)}</div><div class="muted" style="font-size:13px">${L(t.unit.title)} · ${readMins(t)} ${S('min read', 'मिनट पठन')}</div></a>
        <div class="t-side">${qz ? `<span class="pill warn">🏅 ${qz.best}%</span>` : ''}<button class="btn sm" data-unsave="${t.id}">✕</button></div></div>`;
    });
    main.innerHTML = h + `</div></div>`;
    $$('[data-unsave]').forEach(b => b.onclick = () => { delete prog.saved[b.dataset.unsave]; saveProg(); renderSaved(); });
  }

  // ---------- GLOSSARY ----------
  function renderGlossary(focus) {
    document.title = 'Glossary · BCI CS';
    focus = focus ? decodeURIComponent(focus) : '';
    const letters = [...new Set(glossary.map(g => /^[a-z]/i.test(g.t) ? g.t[0].toUpperCase() : '#'))];
    main.innerHTML = `<div class="container"><div class="crumbs"><a href="#/">🏠 ${S('Home', 'होम')}</a> › ${S('Glossary', 'शब्दावली')}</div>
      <h1 class="topic-title">🔤 ${S('Glossary & Full Forms', 'शब्दावली व फुल फॉर्म')}</h1>
      <p class="muted">${S('Abbreviations and terms from the whole syllabus — full-form questions come in almost every paper.', 'पूरे पाठ्यक्रम के संक्षिप्त रूप और शब्द — फुल फॉर्म के प्रश्न लगभग हर पेपर में आते हैं।')}</p>
      <div class="panel pad g-tools">
        <input class="g-search" id="gQ" type="search" placeholder="Search term or full form / शब्द या फुल फॉर्म खोजें" value="${esc(focus)}">
        <select class="w-select" id="gU"><option value="">${'All units / सभी इकाइयाँ'}</option>${units.map(u => `<option value="${u.id}">${u.icon} ${tx(u.title).en}</option>`).join('')}</select>
        <button class="btn primary" id="gQuiz">🧠 ${S('Full-form quiz', 'फुल फॉर्म क्विज़')}</button>
        <div class="g-letters">${letters.map(l => `<button data-l="${l}">${l}</button>`).join('')}</div>
      </div>
      <div id="gArea"></div></div>`;
    const area = $('#gArea');
    function list() {
      const q = $('#gQ').value.trim().toLowerCase(), u = $('#gU').value;
      const res = glossary.filter(g => (!u || g.u === u) && (!q || g.t.toLowerCase().includes(q) || g.f.toLowerCase().includes(q) || (g.d.en + ' ' + g.d.hi).toLowerCase().includes(q)));
      let h = `<div class="muted" style="margin:14px 2px">${res.length} ${S('terms', 'शब्द')}</div><div class="g-grid">`;
      let lastL = '';
      res.forEach(g => {
        const l = /^[a-z]/i.test(g.t) ? g.t[0].toUpperCase() : '#';
        const un = unitById[g.u];
        h += `<div class="panel g-card" ${l !== lastL ? `id="gl-${l}"` : ''}><div class="g-top"><b class="g-term">${esc(g.t)}</b>${un ? `<a class="g-unit" href="#/u/${un.id}" title="${esc(tx(un.title).en)}" style="--uc:${un.color}">${un.icon}</a>` : ''}</div>
          ${g.f ? `<div class="g-full">${g.f}</div>` : ''}<div class="g-def">${LS(g.d)}</div></div>`;
        lastL = l;
      });
      area.innerHTML = h + `</div>`;
    }
    $('#gQ').addEventListener('input', list);
    $('#gU').addEventListener('change', list);
    $$('.g-letters button').forEach(b => b.onclick = () => { $('#gQ').value = ''; list(); const el = document.getElementById('gl-' + b.dataset.l); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    $('#gQuiz').onclick = () => {
      const u = $('#gU').value;
      const cand = glossary.filter(g => g.f && (!u || g.u === u));
      if (cand.length < 4) return;
      const qs = shuffle(cand).slice(0, 10);
      let n = 0, c = 0;
      area.innerHTML = `<div class="quiz-head" style="margin-top:16px"><b>🧠 ${S('Full-form quiz', 'फुल फॉर्म क्विज़')}</b><div class="bar"><i class="qBar" style="width:0%"></i></div><span class="muted qCount">0/${qs.length}</span></div>` +
        qs.map((g, i) => {
          const same = shuffle(cand.filter(x => x !== g && x.f !== g.f && x.u === g.u));
          const other = shuffle(cand.filter(x => x !== g && x.f !== g.f && x.u !== g.u));
          const opts = shuffle([g].concat(same.concat(other).slice(0, 3)));
          return `<div class="q-card" data-ans="${opts.indexOf(g)}"><div class="q-n"><span>${S('Question', 'प्रश्न')} ${i + 1}</span></div>
            <div class="q-text">${S('What is the full form of', 'इसका फुल फॉर्म क्या है')} <b>${esc(g.t)}</b>?</div><div class="opts">${opts.map((o, k) => `<button class="opt" data-k="${k}"><span class="key">${KEYS[k]}</span>${o.f}</button>`).join('')}</div>
            <div class="explain"><b>${esc(g.t)}</b> = ${g.f}. ${LS(g.d)}</div></div>`;
        }).join('') + `<div class="qResult"></div>`;
      $$('.q-card', area).forEach(card => $$('.opt', card).forEach(b => b.onclick = () => {
        if (card.dataset.done) return; card.dataset.done = 1; n++;
        const a = +card.dataset.ans;
        $$('.opt', card).forEach(o => { o.disabled = true; if (+o.dataset.k === a) o.classList.add('right'); });
        if (+b.dataset.k === a) c++; else b.classList.add('wrong');
        $('.explain', card).classList.add('show');
        $('.qBar', area).style.width = (n * 10) + '%'; $('.qCount', area).textContent = `${n}/${qs.length} · ✓ ${c}`;
        if (n === qs.length) {
          const r = $('.qResult', area);
          r.innerHTML = `<div class="panel result-card"><div class="emoji">${c >= 8 ? '🏆' : '📚'}</div><div class="big">${c}/${qs.length}</div>
            <div class="result-actions"><button class="btn primary" id="gAgain">🔄 ${S('New quiz', 'नया क्विज़')}</button><button class="btn" id="gList">📖 ${S('Back to glossary', 'शब्दावली पर लौटें')}</button></div></div>`;
          $('#gAgain').onclick = () => $('#gQuiz').click(); $('#gList').onclick = list;
          r.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }));
      area.scrollIntoView({ behavior: 'smooth' });
    };
    list();
    if (focus) { const ex = glossary.find(g => g.t === focus); if (ex) $('#gQ').value = ex.t; list(); }
  }


  // ---------- boot ----------
  if (!units.length) {
    main.innerHTML = `<div class="container"><div class="panel pad"><h2>Content not found</h2><p>Make sure the <code>data/</code> folder is next to index.html.</p></div></div>`;
  } else route();
})();
