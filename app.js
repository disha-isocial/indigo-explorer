/* DISHA Toolkit explorer. Plain JavaScript, no build step. Data in data.js. */
(function () {
  'use strict';
  var D = window.DISHA_DATA;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var mqSmall = window.matchMedia('(max-width: 999px)');

  var PDF = { toolkit: 'docs/INDIGO-HCD-Toolkit-2.0.pdf', guide: 'docs/INDIGO-HCD-Facilitator-Guide.pdf' };
  var BOOK = { toolkit: 'Toolkit 2.0', guide: 'Facilitator Guide' };
  var PHASE_NAME = { setup: 'Set-up', inspiration: 'Phase 1: Inspiration', ideation: 'Phase 2: Ideation', implementation: 'Phase 3: Implementation', expert: 'Facilitator Guide templates' };
  var TYPE_NAME = { tool: 'Tool card', checklist: 'Readiness checklist', guidance: 'Guidance', template: 'Facilitator Guide template', guide: 'Facilitator Guide chapter', chapter: 'Toolkit 2.0 chapter', 'case': 'Case study' };
  var SLOT_NAME = { M1: 'Morning, first session', M2: 'Morning, second session', A1: 'Afternoon, first session', A2: 'Afternoon, second session' };
  var SHORT = { s1: ['Before', 'Selection'], b1: ['Before', 'Locations'], b2: ['Before', 'Structures'], b3: ['Before', 'Selection'],
    dr1: ['Review', 'Design Review 1'], dr2: ['Review', 'Design Review 2'], fin: ['Decision', 'Final review'], sel: ['Review', 'Selection'] };
  var PHASE_OF = { p1: 'Phase 1', p2: 'Phase 2', p3: 'Phase 3', r1: 'Phase 1', r2: 'Phase 2', r3: 'Phase 3' };

  /* ---------- lookups ---------- */
  var ITEM = {};
  D.items.forEach(function (i) { if (i.type === 'template') i.isNew = false; ITEM[i.id] = i; });
  D.guide.forEach(function (g) { g.type = 'guide'; g.does = g.gives; ITEM[g.id] = g; });
  D.chapters.forEach(function (c) { c.type = 'chapter'; ITEM[c.id] = c; });
  D.cases.forEach(function (c) { c.type = 'case'; ITEM[c.id] = c; });

  // add an "after" pseudo-step to each cohort
  Object.keys(D.cohorts).forEach(function (k) {
    var c = D.cohorts[k];
    c.steps.push({ id: 'after', kind: 'after', label: 'After', title: c.afterTitle, when: '', expert: 'after', text: c.afterNote });
  });

  function stepOf(cohort, id) { return D.cohorts[cohort].steps.filter(function (s) { return s.id === id; })[0]; }
  function stepNo(cohort, id) {
    var n = 0, out = 0;
    D.cohorts[cohort].steps.forEach(function (s) { if (s.kind !== 'after') { n++; if (s.id === id) out = n; } });
    return out;
  }

  function firstPage(p) { return parseInt(String(p).split(/[–-]/)[0], 10); }
  function printed(item) {
    if (item.src !== 'toolkit') return '';
    return String(item.pages).split(/[–-]/).map(function (n) { return parseInt(n, 10) - D.printedOffset; }).join('–');
  }
  function pageLine(item) {
    if (!item.pages) return '';
    var pr = printed(item);
    return 'Page ' + item.pages + (pr ? ' (printed ' + pr + ')' : '');
  }
  function pdfHref(item) { return PDF[item.src] + '#page=' + firstPage(item.pages); }

  /* Where each item shows up in the journeys */
  var APPEAR = {};
  function addAppear(id, label, hash) { (APPEAR[id] = APPEAR[id] || []).push({ label: label, hash: hash }); }
  ['p1', 'p2', 'p3'].forEach(function (pk) {
    var ph = D.residentials[pk];
    ph.days.forEach(function (d, di) {
      d.slots.forEach(function (s) {
        s.items.forEach(function (id) {
          addAppear(id, PHASE_OF[pk] + ' residential, Day ' + (di + 1) + ', ' + s.slot + ': ' + d.title, '#/j/c1/learner/' + pk + '/' + (di + 1));
        });
      });
    });
    (ph.unplaced || []).forEach(function (id) { addAppear(id, PHASE_OF[pk] + ': in this stage, not yet placed on a day', '#/j/c1/learner/' + pk); });
  });
  ['r1', 'r2', 'r3'].forEach(function (rk) {
    D.remotes[rk].field.forEach(function (id) { addAppear(id, PHASE_OF[rk] + ' fieldwork: usable between remote sessions', '#/j/c1/learner/' + rk); });
  });
  var READ_LABEL = { prepare: 'Getting ready', res: 'Running a residential day', remote: 'Running remote sessions', review: 'Design reviews and selection', after: 'After the cohort', before: 'Before the cohort' };
  var READ_HASH = { prepare: '#/j/c1/expert/s1', res: '#/j/c1/expert/p1', remote: '#/j/c1/expert/r1', review: '#/j/c1/expert/dr1', after: '#/j/c1/expert/after', before: '#/j/c2/expert/b1' };
  Object.keys(D.reading).forEach(function (k) {
    D.reading[k].guide.concat(D.reading[k].items).forEach(function (id) { addAppear(id, 'HCD Experts: ' + READ_LABEL[k], READ_HASH[k]); });
  });

  /* ---------- state and routing ---------- */
  var S = { view: 'journeys', cohort: 'c1', lens: 'learner', step: 'p1', n: 0, item: null };
  var firstPaint = true, lastFocus = null, pendingReveal = false;

  function parse() {
    var h = location.hash.replace(/^#\/?/, '');
    var q = '', qi = h.indexOf('?');
    if (qi > -1) { q = h.slice(qi + 1); h = h.slice(0, qi); }
    var p = h.split('/').filter(Boolean);
    var item = (q.match(/(?:^|&)item=([^&]+)/) || [])[1];
    S.item = item && ITEM[decodeURIComponent(item)] ? decodeURIComponent(item) : null;
    if (p[0] === 'tools') { S.view = 'tools'; return; }
    if (p[0] === 'chapters') { S.view = 'chapters'; return; }
    if (p[0] === 'item' && ITEM[p[1]]) { S.item = p[1]; return; }
    S.view = 'journeys';
    if (p[1] && D.cohorts[p[1]]) S.cohort = p[1];
    if (p[2] === 'learner' || p[2] === 'expert') S.lens = p[2];
    var st = p[3] && stepOf(S.cohort, p[3]);
    S.step = st ? st.id : (stepOf(S.cohort, S.step) ? S.step : 'p1');
    S.n = parseInt(p[4], 10) || 0;
  }
  function hashFor(o) {
    var s = Object.assign({}, S, o || {});
    var base = s.view === 'tools' ? '#/tools' : s.view === 'chapters' ? '#/chapters'
      : '#/j/' + s.cohort + '/' + s.lens + '/' + s.step + (s.n ? '/' + s.n : '');
    return base + (s.item ? '?item=' + encodeURIComponent(s.item) : '');
  }
  function go(o, reveal) {
    if (reveal) pendingReveal = true;
    var h = hashFor(o);
    if (h === location.hash) render(); else location.hash = h;
  }

  /* ---------- small renderers ---------- */
  function chip(id) {
    var i = ITEM[id]; if (!i) return '';
    return '<button type="button" class="chip chip--' + i.type + '" data-item="' + id + '" data-tipitem="' + id + '">' +
      '<span class="chip__id">' + esc(id.replace('FG-', '')) + '</span><span class="chip__name">' + esc(shortName(i)) + '</span>' +
      (i.pages ? '<span class="chip__pg">p. ' + esc(i.pages) + '</span>' : '') + '</button>';
  }
  function shortName(i) { return i.type === 'guide' ? i.name.split(':')[0] : i.name; }
  function chips(ids) { return ids.length ? '<div class="toolchips">' + ids.map(chip).join('') + '</div>' : ''; }
  function slotCode(c) { return '<span class="slot__code" tabindex="0" data-tip="' + esc(SLOT_NAME[c] || c) + '">' + esc(c) + '</span>'; }

  /* ---------- strip ---------- */
  function renderStrip() {
    var c = D.cohorts[S.cohort], i = 0, html = '';
    c.steps.forEach(function (st) {
      var shapes = '', label;
      if (st.kind === 'res') {
        var ph = D.residentials[st.id];
        for (var d = 1; d <= 5; d++) {
          shapes += '<button class="shape shape--disc" style="--i:' + (i++) + '" data-step="' + st.id + '" data-n="' + d + '" data-tip="' +
            esc(st.label + ', Day ' + d + ': ' + ph.days[d - 1].title) + '" aria-label="' + esc(st.label + ' Day ' + d) + '"></button>';
        }
        label = '<b>' + esc(st.label) + '</b>' + esc(ph.name);
      } else if (st.kind === 'remote') {
        for (var r = 1; r <= 3; r++) {
          shapes += '<button class="shape shape--pill" style="--i:' + (i++) + '" data-step="' + st.id + '" data-n="' + r + '" data-tip="' +
            esc(st.label + ', remote session ' + r) + '" aria-label="' + esc(st.label + ' remote session ' + r) + '"></button>';
        }
        label = '<b>Fieldwork</b>3 sessions';
      } else if (st.kind === 'after') {
        return;
      } else {
        var cls = st.kind === 'review' ? 'shape--bar' : 'shape--ring';
        shapes = '<button class="shape ' + cls + '" style="--i:' + (i++) + '" data-step="' + st.id + '" data-n="0" data-tip="' +
          esc(st.title + (st.when ? ', ' + st.when : '')) + '" aria-label="' + esc(st.title) + '"></button>';
        var sh = SHORT[st.id] || [st.label, st.title];
        label = '<b>' + esc(sh[0]) + '</b>' + esc(sh[1]);
      }
      html += '<div class="strip__group"><div class="strip__shapes">' + shapes + '</div><div class="strip__label">' + label + '</div></div>';
    });
    html += '<div class="strip__tail"><div class="strip__shapes"><button class="shape shape--pill" style="--i:' + (i++) +
      '" data-step="after" data-n="0" data-tip="' + esc(c.afterTitle) + '" aria-label="' + esc(c.afterTitle) + '"></button><span class="strip__run"></span></div>' +
      '<div class="strip__label"><b>After</b>' + (S.cohort === 'c1' ? 'Three routes' : 'Into the LGIs') + '</div></div>';
    var strip = $('#strip');
    strip.innerHTML = html;
    if (firstPaint) { strip.classList.add('is-entering'); setTimeout(function () { strip.classList.remove('is-entering'); }, 1800); }
    markStrip();
  }
  function markStrip() {
    $$('#strip .shape').forEach(function (b) {
      var same = b.dataset.step === S.step;
      b.setAttribute('aria-current', same && parseInt(b.dataset.n, 10) === S.n ? 'true' : 'false');
      b.classList.toggle('is-in', same && S.n === 0 && b.dataset.n !== '0');
    });
    var cur = $('#strip .shape[aria-current="true"]') || $('#strip .shape[data-step="' + S.step + '"]');
    if (cur) {
      var strip = $('#strip'), left = cur.offsetLeft - strip.clientWidth / 2;
      strip.scrollTo({ left: Math.max(0, left), behavior: firstPaint ? 'auto' : 'smooth' });
    }
  }

  /* ---------- route ---------- */
  function renderFacts() {
    var c = D.cohorts[S.cohort], html;
    if (S.lens === 'learner') {
      html = '<dl class="facts"><div class="facts__title">' + esc(c.name) + ': ' + esc(c.who) + '</div>' +
        c.facts.map(function (f) { return '<dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd>'; }).join('') + '</dl>';
    } else {
      html = '<dl class="facts"><div class="facts__title">' + esc(c.expert.title) + '</div><dt>Who</dt><dd>' + esc(c.expert.who) + '</dd>' +
        '<dt>Note</dt><dd>' + esc(c.expert.foot) + '</dd></dl>';
    }
    $('#facts').innerHTML = html;
  }
  function renderRoute() {
    var c = D.cohorts[S.cohort], n = 0;
    $('#route').innerHTML = c.steps.map(function (st) {
      var num = st.kind === 'after' ? '' : String(++n);
      var picks = '';
      if (st.kind === 'res') {
        picks = '<div class="step__picks" role="group" aria-label="Days">' + [1, 2, 3, 4, 5].map(function (d) {
          return '<button type="button" class="pick pick--day" data-step="' + st.id + '" data-n="' + d + '" data-tip="' + esc('Day ' + d + ': ' + D.residentials[st.id].days[d - 1].title) + '" aria-label="Day ' + d + '">' + d + '</button>';
        }).join('') + '</div>';
      } else if (st.kind === 'remote') {
        picks = '<div class="step__picks" role="group" aria-label="Remote sessions">' + [1, 2, 3].map(function (r) {
          return '<button type="button" class="pick pick--session" data-step="' + st.id + '" data-n="' + r + '" data-tip="Remote session ' + r + '" aria-label="Remote session ' + r + '">' + r + '</button>';
        }).join('') + '</div>';
      }
      return '<li class="step step--' + st.kind + '" data-step="' + st.id + '">' +
        '<span class="step__num" aria-hidden="true">' + num + '</span>' +
        '<button type="button" class="step__head" data-step="' + st.id + '" data-n="0">' +
        '<span class="step__label">' + esc(st.label) + '</span><span class="step__title">' + esc(st.title) + '</span>' +
        (st.when ? '<span class="step__when">' + esc(st.when) + '</span>' : '') + '</button>' + picks + '</li>';
    }).join('');
    $('#after').innerHTML = '';
  }
  function markRoute() {
    $$('#route .step').forEach(function (li) { li.classList.toggle('is-current', li.dataset.step === S.step); });
    $$('#route .pick').forEach(function (b) {
      b.setAttribute('aria-current', b.dataset.step === S.step && parseInt(b.dataset.n, 10) === S.n ? 'true' : 'false');
    });
    $$('#route .step__head').forEach(function (b) { b.setAttribute('aria-expanded', b.dataset.step === S.step ? 'true' : 'false'); });
  }

  /* ---------- detail ---------- */
  function dayDetail(st, d, compact) {
    var ph = D.residentials[st.id], day = ph.days[d - 1];
    var slots = '<ol class="slots">' + day.slots.map(function (s) {
      return '<li class="slot">' + slotCode(s.slot) + '<div>' + (s.text ? '<p class="slot__text">' + esc(s.text) + '</p>' : '') + chips(s.items) + '</div></li>';
    }).join('') + '</ol>';
    if (compact) return slots;
    return slots + '<div class="box"><h3>They leave the day with</h3><p>' + esc(day.achieve) + '</p></div>';
  }
  function pager(st) {
    var max = st.kind === 'res' ? 5 : 3, word = st.kind === 'res' ? 'Day ' : 'Session ';
    return '<div class="pager"><button type="button" data-step="' + st.id + '" data-n="' + (S.n - 1) + '"' + (S.n <= 1 ? ' disabled' : '') + '>Previous: ' + word + (S.n - 1) + '</button>' +
      '<button type="button" data-step="' + st.id + '" data-n="' + (S.n + 1) + '"' + (S.n >= max ? ' disabled' : '') + '>Next: ' + word + (S.n + 1) + '</button></div>';
  }
  function dayList(st) {
    var ph = D.residentials[st.id];
    return '<ul class="daygrid">' + ph.days.map(function (d, i) {
      var count = d.slots.reduce(function (a, s) { return a + s.items.length; }, 0);
      return '<li><button type="button" data-step="' + st.id + '" data-n="' + (i + 1) + '"><span class="dn">' + (i + 1) + '</span><span class="dt">' + esc(d.title) +
        '</span><span class="dc">' + count + (count === 1 ? ' item' : ' items') + '</span></button></li>';
    }).join('') + '</ul>';
  }
  var DRAFT = 'Draft placement by iSocial from the Participant Journey Grid (December 2026). Reference only: tables revise it on Day 2.';

  function learnerDetail(st) {
    var c = D.cohorts[S.cohort], h = '', no = stepNo(S.cohort, st.id);
    if (st.kind === 'res') {
      var ph = D.residentials[st.id];
      if (S.n) {
        var day = ph.days[S.n - 1];
        h += '<p class="detail__kicker">' + esc(st.label) + ' residential, Day ' + S.n + ' of 5</p><h2>' + esc(day.title) + '</h2>' +
          '<p class="detail__lead">' + esc(ph.name) + ': ' + esc(ph.focus.toLowerCase()) + '. Toolkit 2.0 stages: ' + esc(ph.stages) + '.</p>' +
          dayDetail(st, S.n) + '<p class="detail__draft">' + DRAFT + (S.cohort === 'c2' ? ' The grid was drafted for Cohort 1; Cohort 2 is expected to reuse it.' : '') + '</p>' + pager(st);
      } else {
        h += '<p class="detail__kicker">Step ' + no + ': ' + esc(st.label) + ', ' + esc(st.when) + '</p><h2>' + esc(st.title) + '</h2>' +
          '<p class="detail__lead">' + esc(st.text) + '</p>' + dayList(st) +
          (ph.unplaced.length ? '<h3>Also in this stage, not placed on a day yet</h3>' + chips(ph.unplaced) : '') +
          '<p class="detail__draft">' + DRAFT + '</p>';
      }
      h += '<div class="box box--gate"><h3>By the end of the phase: gate output</h3><p>' + esc(ph.gate) + '</p></div>';
    } else if (st.kind === 'remote') {
      var rm = D.remotes[st.id];
      h += '<p class="detail__kicker">Step ' + no + ': ' + esc(st.label) + (S.n ? ', remote session ' + S.n + ' of 3' : '') + '</p><h2>' + esc(st.title) + '</h2>' +
        '<p class="detail__lead">' + esc(st.text ? st.text + ' ' : '') + 'Groups work on their own in the field between sessions. ' + esc(st.when) + '.</p>' +
        '<div class="box"><h3>What each remote session covers</h3><p>Not designed yet. Tables co-design these sessions on Day 2, on sheet 4 of the Participant Journey Grid.</p></div>' +
        '<h3>Toolkit items groups can use in the field</h3>' + chips(rm.field) +
        '<div class="box box--gate"><h3>Groups come out with</h3><p>' + esc(st.output) + '</p></div>' +
        '<p class="note">' + esc(st.into) + '.</p>' + (S.n ? pager(st) : '');
    } else if (st.kind === 'after') {
      h += '<p class="detail__kicker">' + esc(c.name) + '</p><h2>' + esc(c.afterTitle) + '</h2><p class="detail__lead">' + esc(c.afterNote) + '</p>' +
        '<div class="tracks">' + c.after.map(function (a) { return '<div class="track"><div class="track__name">' + esc(a[0]) + '</div><p>' + esc(a[1]) + '</p></div>'; }).join('') + '</div>' +
        '<p class="note">' + esc(D.reading.after.gap) + '</p>';
    } else {
      h += '<p class="detail__kicker">Step ' + no + ': ' + esc(st.label) + '</p><h2>' + esc(st.title) + '</h2>' +
        (st.when ? '<p class="detail__kicker">' + esc(st.when) + '</p>' : '') + '<p class="detail__lead" style="margin-top:8px">' + esc(st.text) + '</p>';
      if (st.kind === 'review') {
        h += '<h3>Nearest material in Toolkit 2.0</h3>' + chips(D.reading.review.items) + '<p class="note">' + esc(D.reading.review.gap) + '</p>';
      }
    }
    return h;
  }

  function expertDetail(st) {
    var c = D.cohorts[S.cohort], stage = c.expert.stages[st.expert], h = '';
    var moment = st.kind === 'res' ? 'res' : st.kind === 'remote' ? 'remote' : st.kind === 'review' ? 'review' : st.kind === 'after' ? 'after' : 'prepare';
    if (st.id === 'fin') moment = 'review';
    var rd = D.reading[moment];
        var ttl = st.kind === 'after' ? c.afterTitle : st.kind === 'res' && S.n ? st.label + ' residential, Day ' + S.n + ': ' + D.residentials[st.id].days[S.n - 1].title
      : st.kind === 'remote' && S.n ? st.label + ': remote session ' + S.n + ' of 3' : st.title;
    h += '<p class="detail__kicker">' + esc(stage.name) + ', ' + esc(stage.when) + '</p><h2>' + esc(ttl) + '</h2>' +
      '<p class="detail__lead">' + esc(st.when ? st.when + '. ' : '') + 'What each expert team does in this stage of the journey.</p>' +
      '<div class="tracks">' + c.expert.tracks.map(function (t, i) {
        return '<div class="track"><div class="track__name">' + esc(t) + '<span>' + esc(c.expert.trackNotes[i]) + '</span></div><p>' + esc(stage.rows[i]) + '</p></div>';
      }).join('') + '</div>' +
      '<h3>From the Facilitator Guide for this moment</h3>' + chips(rd.guide) +
      (rd.items.length ? '<h3>' + (moment === 'review' ? 'Nearest material for reviews' : 'Templates and checklists') + '</h3>' + chips(rd.items) : '') +
      (rd.gap ? '<p class="note">' + esc(rd.gap) + '</p>' : '') +
      '<p class="detail__draft">Suggested reading by iSocial, from the DISHA Corpus Map. ' + esc(c.expert.foot) + '</p>';
    if (st.kind === 'res') {
      h += S.n ? '<h3>What your groups do on Day ' + S.n + ': ' + esc(D.residentials[st.id].days[S.n - 1].title) + '</h3>' + dayDetail(st, S.n, true) + pager(st)
        : '<h3>The five days your groups go through</h3>' + dayList(st);
    } else if (st.kind === 'remote') {
      h += '<h3>Toolkit items your groups can use in the field</h3>' + chips(D.remotes[st.id].field) + (S.n ? pager(st) : '');
    }
    return h;
  }

  function renderDetail() {
    var st = stepOf(S.cohort, S.step);
    var det = $('#detail');
    det.innerHTML = S.lens === 'learner' ? learnerDetail(st) : expertDetail(st);
    placeDetail();
  }
  function placeDetail() {
    var det = $('#detail');
    if (mqSmall.matches) {
      var li = $('#route .step[data-step="' + S.step + '"]');
      if (li && det.parentNode !== li) li.appendChild(det);
    } else if (det.parentNode !== $('#detail-col')) {
      $('#detail-col').appendChild(det);
    }
  }
  function revealDetail() {
    var target = mqSmall.matches ? $('#route .step[data-step="' + S.step + '"]') : $('#detail');
    if (!target) return;
    var r = target.getBoundingClientRect();
    if (r.top < 60 || r.top > window.innerHeight * 0.6) {
      var y = window.scrollY + r.top - 72;
      window.scrollTo({ top: y, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  }

  /* ---------- tools view ---------- */
  var F = { phase: 'all', field: false, isNew: false, type: 'all', q: '' };
  function renderFilters() {
    var phases = [['all', 'All'], ['setup', 'Set-up'], ['inspiration', 'Inspiration'], ['ideation', 'Ideation'], ['implementation', 'Implementation'], ['expert', 'Facilitator Guide templates']];
    $('#f-phase').innerHTML = phases.map(function (p) {
      return '<button type="button" class="fchip" data-fphase="' + p[0] + '" aria-pressed="' + (F.phase === p[0]) + '">' + p[1] + '</button>';
    }).join('');
    var types = [['tool', 'Tool cards'], ['checklist', 'Checklists'], ['guidance', 'Guidance']];
    $('#f-more').innerHTML = types.map(function (t) {
      return '<button type="button" class="fchip" data-ftype="' + t[0] + '" aria-pressed="' + (F.type === t[0]) + '">' + t[1] + '</button>';
    }).join('') +
      '<button type="button" class="fchip" data-fflag="field" aria-pressed="' + F.field + '" data-tip="Marked usable in the fieldwork weeks between residentials">Usable in fieldwork</button>' +
      '<button type="button" class="fchip" data-fflag="isNew" aria-pressed="' + F.isNew + '" data-tip="Added in Toolkit 2.0 (2026)">New in 2.0</button>';
  }
  function match(i, q) {
    if (!q) return true;
    var hay = (i.id + ' ' + i.name + ' ' + (i.does || '') + ' ' + (i.stage || '') + ' ' + (i.gives || '')).toLowerCase();
    return q.toLowerCase().split(/\s+/).every(function (w) { return hay.indexOf(w) > -1; });
  }
  function renderTools() {
    var list = D.items.filter(function (i) {
      return (F.phase === 'all' || i.phase === F.phase) && (F.type === 'all' || i.type === F.type) &&
        (!F.field || i.field) && (!F.isNew || i.isNew) && match(i, F.q);
    });
    $('#tool-count').textContent = 'Showing ' + list.length + ' of ' + D.items.length;
    if (!list.length) { $('#tool-list').innerHTML = '<p class="empty">Nothing matches these filters. Clear the search or pick "All".</p>'; return; }
    var html = '', curP = '', curS = '';
    list.forEach(function (i) {
      if (i.phase !== curP) {
        if (curP) html += '</ul></section>';
        curP = i.phase; curS = '';
        html += '<section class="group" data-phase="' + i.phase + '"><h3>' + esc(PHASE_NAME[i.phase]) + '</h3><ul class="rows">';
      }
      if (i.stage !== curS && i.phase !== 'expert' && i.phase !== 'setup') { curS = i.stage; html += '</ul><h4>' + esc(i.stage) + '</h4><ul class="rows">'; }
      var flags = (i.isNew ? '<span class="flag">New in 2.0</span>' : '') + (i.field ? '<span class="flag">Fieldwork</span>' : '');
      html += '<li><button type="button" class="row" data-item="' + i.id + '"><span class="row__id">' + esc(i.id.replace('FG-', '')) + '</span>' +
        '<span><span class="row__name">' + esc(i.name) + (flags ? '<span class="row__flags">' + flags + '</span>' : '') + '</span><span class="row__does">' + esc(i.does) + '</span></span>' +
        '<span class="row__time">' + esc(i.time || TYPE_NAME[i.type]) + '</span><span class="row__pg">' + esc(pageLine(i)) + '</span></button></li>';
    });
    html += '</ul></section>';
    $('#tool-list').innerHTML = html;
  }

  /* ---------- chapters view ---------- */
  function renderChapters() {
    var row = function (i, extra) {
      return '<li><button type="button" class="row' + (extra ? ' row--3' : '') + '" data-item="' + i.id + '"><span><span class="row__name">' + esc(i.name) + '</span>' +
        (i.gives ? '<span class="row__does">' + esc(i.gives) + '</span>' : '') + '</span>' + (extra ? '<span class="row__time">' + extra + '</span>' : '') +
        '<span class="row__pg">' + esc(pageLine(i)) + '</span></button></li>';
    };
    var tmpl = D.items.filter(function (i) { return i.phase === 'expert'; });
    var html = '<section class="chap"><h3>Toolkit 2.0 chapters</h3><p>Page numbers are PDF pages. Printed copies run 8 pages lower, shown in brackets.</p><ul class="rows">' +
      D.chapters.map(function (c) { return row(c); }).join('') + '</ul></section>' +
      '<section class="chap"><h3>Facilitator Guide chapters</h3><p>The second column shows how the DISHA Corpus Map rates each chapter for designing the remote sessions.</p><ul class="rows">' +
      D.guide.map(function (g) { return row(g, g.remote ? 'Remote sessions: ' + esc(g.remote.split(':')[0]) : 'Remote sessions: not rated'); }).join('') + '</ul></section>' +
      '<section class="chap"><h3>Facilitator Guide templates</h3><p>Blank templates A1 to A15 in the appendix.</p><ul class="rows">' + tmpl.map(function (t) { return row(t); }).join('') + '</ul></section>' +
      '<section class="chap"><h3>Case studies in Toolkit 2.0</h3><p>Real projects from Palestine and around the world, grouped by the phase they sit in.</p>' +
      ['inspiration', 'ideation', 'implementation'].map(function (p) {
        return '<h4 style="margin:14px 0 4px;color:var(--blue);font-size:var(--t-small)">' + PHASE_NAME[p] + '</h4><ul class="rows">' +
          D.cases.filter(function (c) { return c.phase === p; }).map(function (c) { return row(c); }).join('') + '</ul>';
      }).join('') + '</section>' +
      '<section class="chap"><h3>What neither book covers yet</h3><p>From the Gaps tab of the DISHA Corpus Map, with the nearest material and where DISHA plans to fill each gap.</p><ol class="gaps">' +
      D.gaps.filter(function (g) { return ['11', '13', '10'].indexOf(g.n) < 0; }).map(function (g) {
        return '<li><span class="gn">' + esc(g.n) + '</span><div><strong>' + esc(g.gap) + '</strong><span>Nearest material: ' + esc(g.near) + '. Lands in: ' + esc(g.lands) + '.</span></div></li>';
      }).join('') + '</ol></section>';
    $('#chapters-body').innerHTML = html;
  }

  /* ---------- drawer ---------- */
  function renderDrawer() {
    var dr = $('#drawer'), scrim = $('#scrim');
    if (!S.item) {
      if (!dr.hidden) { dr.hidden = true; scrim.hidden = true; document.body.style.overflow = ''; if (lastFocus && document.contains(lastFocus)) lastFocus.focus(); }
      return;
    }
    var i = ITEM[S.item];
    var where = APPEAR[i.id] || [];
    var kind = i.type === 'guide' ? 'Facilitator Guide, chapter ' + i.ch : i.type === 'chapter' ? 'Toolkit 2.0 chapter' : i.type === 'case' ? 'Toolkit 2.0 case study, ' + PHASE_NAME[i.phase] : TYPE_NAME[i.type] + (i.stage ? ', ' + i.stage : '');
    var facts = [];
    if (i.time) facts.push(['Time', i.time + ' (Toolkit estimate)']);
    if (i.pages) facts.push(['Pages', pageLine(i)]);
    if (i.type === 'tool') facts.push(['Worked example', i.example ? 'Yes, on the card' : 'No']);
    if (i.isNew) facts.push(['New in Toolkit 2.0', 'Yes']);
    if (i.field) facts.push(['Fieldwork weeks', 'Usable between residentials']);
    if (i.word) facts.push(['Package Word template', i.word.join('; ') + ' (from the GFA resource package, not on this site)']);
    if (i.remote) facts.push(['For remote sessions', i.remote]);
    if (i.note) facts.push(['DISHA note', i.note]);
    var html = '<div class="dhead"><span class="dhead__id">' + esc(i.id.replace(/^(K|X)\d+$/, function (m) { return i.type === 'case' ? 'Case' : 'Chapter'; }).replace('FG-', '')) + '</span>' +
      '<h2 id="drawer-title">' + esc(i.name) + '</h2><p>' + esc(kind) + '</p></div><div class="dbody">' +
      (i.does ? '<p class="does">' + esc(i.does) + '<small>In DISHA\'s words, not the book\'s. Read the page for the method.</small></p>' : '') +
      (i.pages ? '<a class="open" href="' + pdfHref(i) + '" target="_blank" rel="noopener"><b>Open ' + BOOK[i.src] + ' at page ' + firstPage(i.pages) + '</b>' +
        '<span>' + esc(pageLine(i)) + '. On some phones the PDF opens at page 1: use the page box to jump.</span></a>' : '') +
      (facts.length ? '<dl class="dl">' + facts.map(function (f) { return '<dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd>'; }).join('') + '</dl>' : '') +
      (where.length ? '<h3>Where it shows up in the journeys</h3><ul class="where">' + where.map(function (w) {
        return '<li><a href="' + w.hash + '">' + esc(w.label) + '</a></li>';
      }).join('') + '</ul>' : (i.type === 'tool' || i.type === 'checklist' || i.type === 'guidance' ? '<p class="note">Not placed in the draft journeys yet.</p>' : '')) +
      '</div>';
    $('#drawer-body').innerHTML = html;
    $('#drawer-body').scrollTop = 0;
    if (dr.hidden) {
      lastFocus = document.activeElement;
      dr.hidden = false; scrim.hidden = false; document.body.style.overflow = 'hidden';
      $('#drawer-close').focus();
    }
  }
  function closeDrawer() { go({ item: null }); }

  /* ---------- search ---------- */
  var INDEX = [];
  (function buildIndex() {
    Object.keys(ITEM).forEach(function (id) {
      var i = ITEM[id];
      INDEX.push({ k: i.type === 'case' ? 'Case' : i.type === 'chapter' ? 'Chapter' : i.type === 'guide' ? 'Guide' : id.replace('FG-', ''),
        n: i.name, d: (i.does || '') + (i.pages ? ' ' + pageLine(i) : ''), hay: (id + ' ' + i.name + ' ' + (i.does || '') + ' ' + (i.stage || '')).toLowerCase(), act: { item: id } });
    });
    ['c1', 'c2'].forEach(function (ck) {
      var c = D.cohorts[ck];
      c.steps.forEach(function (st) {
        INDEX.push({ k: ck === 'c1' ? 'Cohort 1' : 'Cohort 2', n: st.title, d: st.label + (st.when ? ', ' + st.when : ''), hay: (c.name + ' ' + st.title + ' ' + st.label + ' ' + (st.text || '')).toLowerCase(), act: { view: 'journeys', cohort: ck, step: st.id, n: 0 } });
        if (st.kind === 'res' && ck === 'c1') D.residentials[st.id].days.forEach(function (d, di) {
          INDEX.push({ k: 'Day plan', n: st.label + ', Day ' + (di + 1) + ': ' + d.title, d: d.achieve, hay: (st.label + ' day ' + (di + 1) + ' ' + d.title + ' ' + d.achieve).toLowerCase(), act: { view: 'journeys', cohort: ck, lens: 'learner', step: st.id, n: di + 1 } });
        });
      });
    });
  })();
  var sel = 0, results = [];
  function runSearch() {
    var q = $('#search-q').value.trim().toLowerCase();
    if (!q) { results = []; $('#search-results').innerHTML = ''; return; }
    var words = q.split(/\s+/);
    results = INDEX.filter(function (e) { return words.every(function (w) { return e.hay.indexOf(w) > -1; }); })
      .map(function (e) { var s = 0; var nm = e.n.toLowerCase(); if (nm.indexOf(q) === 0) s += 3; if (nm.indexOf(q) > -1) s += 2; if (e.hay.indexOf(q + ' ') === 0) s += 5; return { e: e, s: s }; })
      .sort(function (a, b) { return b.s - a.s; }).slice(0, 30).map(function (x) { return x.e; });
    sel = 0;
    $('#search-results').innerHTML = results.length ? results.map(function (e, n) {
      return '<li role="option" id="sr' + n + '" aria-selected="' + (n === 0) + '" data-n="' + n + '"><span class="sk">' + esc(e.k) + '</span><span><span class="sn">' + esc(e.n) + '</span><span class="sd">' + esc(e.d) + '</span></span></li>';
    }).join('') : '<li aria-disabled="true"><span class="sk"></span><span class="sd">No match. Try a shorter word, or a tool ID such as T14.</span></li>';
  }
  function pick(n) {
    var e = results[n]; if (!e) return;
    $('#search').close();
    var a = e.act;
    if (a.item) go({ item: a.item }); else go(Object.assign({ item: null }, a), true);
  }
  function openSearch() { var d = $('#search'); if (!d.open) { d.showModal(); $('#search-q').select(); runSearch(); } }

  /* ---------- tooltip ---------- */
  var tip = $('#tip'), tipFor = null;
  function showTip(el) {
    var html;
    if (el.dataset.tipitem) {
      var i = ITEM[el.dataset.tipitem];
      html = '<b>' + esc(i.id.replace('FG-', '') + ' ' + i.name) + '</b><span>' + esc(i.does || '') + '</span><em>' + esc([i.time, pageLine(i)].filter(Boolean).join(', ')) + '</em>';
    } else html = esc(el.dataset.tip);
    tip.innerHTML = html; tip.hidden = false; tipFor = el;
    var r = el.getBoundingClientRect(), t = tip.getBoundingClientRect();
    var left = Math.min(Math.max(8, r.left + r.width / 2 - t.width / 2), window.innerWidth - t.width - 8);
    var top = r.top - t.height - 10; if (top < 8) top = r.bottom + 10;
    tip.style.left = left + 'px'; tip.style.top = top + 'px';
  }
  function hideTip() { tip.hidden = true; tipFor = null; }
  document.addEventListener('pointerover', function (e) {
    if (e.pointerType !== 'mouse') return;
    var el = e.target.closest('[data-tip],[data-tipitem]');
    if (el && el !== tipFor) showTip(el); else if (!el && tipFor) hideTip();
  });
  document.addEventListener('focusin', function (e) {
    var el = e.target.closest && e.target.closest('[data-tip],[data-tipitem]');
    if (el && el.matches(':focus-visible')) showTip(el); else hideTip();
  });
  document.addEventListener('focusout', hideTip);
  window.addEventListener('scroll', hideTip, { passive: true });

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target;
    var itemEl = t.closest('[data-item]');
    if (itemEl) { hideTip(); go({ item: itemEl.dataset.item }); return; }
    var stepEl = t.closest('[data-step]');
    if (stepEl && (stepEl.tagName === 'BUTTON')) {
      hideTip();
      var fromHero = !!stepEl.closest('#strip');
      go({ view: 'journeys', step: stepEl.dataset.step, n: parseInt(stepEl.dataset.n, 10) || 0 }, fromHero || stepEl.closest('.pager') || stepEl.closest('.daygrid'));
      return;
    }
    var c = t.closest('[data-cohort]'); if (c) { go({ view: 'journeys', cohort: c.dataset.cohort, step: 'p1', n: 0, item: null }); return; }
    var l = t.closest('[data-lens]'); if (l) { go({ view: 'journeys', lens: l.dataset.lens, item: null }); return; }
    var fp = t.closest('[data-fphase]'); if (fp) { F.phase = fp.dataset.fphase; renderFilters(); renderTools(); return; }
    var ft = t.closest('[data-ftype]'); if (ft) { F.type = F.type === ft.dataset.ftype ? 'all' : ft.dataset.ftype; renderFilters(); renderTools(); return; }
    var ff = t.closest('[data-fflag]'); if (ff) { F[ff.dataset.fflag] = !F[ff.dataset.fflag]; renderFilters(); renderTools(); return; }
    if (t.closest('#drawer-close') || t === $('#scrim')) { closeDrawer(); return; }
    if (t.closest('.search-open')) { openSearch(); return; }
    if (t.closest('#search-close')) { $('#search').close(); return; }
    var li = t.closest('#search-results li[data-n]'); if (li) { pick(parseInt(li.dataset.n, 10)); return; }
    var v = t.closest('.views a');
    if (v && v.dataset.view === 'journeys') { e.preventDefault(); go({ view: 'journeys', item: null }); }
  });
  $('#tool-q').addEventListener('input', function (e) { F.q = e.target.value.trim(); renderTools(); });
  $('#search-q').addEventListener('input', runSearch);
  $('#search-q').addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); if (!results.length) return;
      sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
      $$('#search-results li').forEach(function (li, n) { li.setAttribute('aria-selected', n === sel); });
      var cur = $('#sr' + sel); if (cur) { cur.scrollIntoView({ block: 'nearest' }); $('#search-q').setAttribute('aria-activedescendant', 'sr' + sel); }
    } else if (e.key === 'Enter') { e.preventDefault(); pick(sel); }
  });
  document.addEventListener('keydown', function (e) {
    var typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if (e.key === '/' && !typing) { e.preventDefault(); openSearch(); }
    else if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); openSearch(); }
    else if (e.key === 'Escape' && S.item && !$('#search').open) closeDrawer();
  });
  mqSmall.addEventListener('change', placeDetail);
  window.addEventListener('hashchange', render);

  /* ---------- main render ---------- */
  var lastKey = '';
  function render() {
    parse();
    $$('.views a').forEach(function (a) { a.setAttribute('aria-current', a.dataset.view === S.view ? 'page' : 'false'); });
    $('#view-journeys').hidden = S.view !== 'journeys';
    $('#view-tools').hidden = S.view !== 'tools';
    $('#view-chapters').hidden = S.view !== 'chapters';
    $('.hero').hidden = S.view !== 'journeys';
    $$('#seg-cohort button').forEach(function (b) { b.setAttribute('aria-checked', b.dataset.cohort === S.cohort); });
    $$('#seg-lens button').forEach(function (b) { b.setAttribute('aria-checked', b.dataset.lens === S.lens); });
    if (S.view === 'journeys') {
      var key = S.cohort + S.lens;
      if (key !== lastKey) { renderStrip(); renderFacts(); renderRoute(); lastKey = key; } else markStrip();
      markRoute(); renderDetail();
      if (pendingReveal) revealDetail();
    } else if (S.view === 'tools') {
      if (!$('#tool-list').innerHTML) { renderFilters(); renderTools(); }
    } else if (S.view === 'chapters') {
      if (!$('#chapters-body').innerHTML) renderChapters();
    }
    pendingReveal = false;
    renderDrawer();
    document.title = (S.item ? ITEM[S.item].name + ' | ' : '') + 'INDIGO Toolkit Explorer | DISHA';
    firstPaint = false;
  }
  render();

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }
})();
