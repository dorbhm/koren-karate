/* KOREN KARATE — app.js
   Screens, the player (play, pause, steps, speed, repetitions, kata parts),
   viewing angles, two figures for kumite, the spoken instructions, kiai,
   "my turn" mode and the stars. */
(function () {
  'use strict';

  var Rig = window.KKRig, Moves = window.KKMoves, Render = window.KKRender;
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }

  /* ---------- saved on this device ---------- */
  var KEY = 'korenKarate.v1', saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { saved = {}; }
  if (typeof saved.stars !== 'number') saved.stars = 0;
  if (!saved.done || typeof saved.done !== 'object') saved.done = {};
  function save() { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* private mode */ } }

  var VIEWS = [
    { id: 'front', he: 'חֲזִית', yaw: 0, pitch: 9 },
    { id: 'back', he: 'מֵאָחוֹר', yaw: 180, pitch: 9 },
    { id: 'right', he: 'צַד יָמִין', yaw: -90, pitch: 9 },
    { id: 'left', he: 'צַד שְׂמֹאל', yaw: 90, pitch: 9 },
    { id: 'diagR', he: 'אֲלַכְסוֹן יָמִין', yaw: -45, pitch: 9 },
    { id: 'diagL', he: 'אֲלַכְסוֹן שְׂמֹאל', yaw: 45, pitch: 9 },
    { id: 'top', he: 'מִלְמַעְלָה', yaw: 180, pitch: 90 }
  ];
  var COUNT = ['אַחַת', 'שְׁתַּיִם', 'שָׁלוֹשׁ', 'אַרְבַּע', 'חָמֵשׁ', 'שֵׁשׁ', 'שֶׁבַע', 'שְׁמוֹנֶה', 'תֵּשַׁע', 'עֶשֶׂר'];
  var ROLE_TAG = { att: { text: 'תּוֹקֵף', color: '#B23A3A' }, def: { text: 'מָגֵן', color: '#1F7A4D' } };

  var S = {
    ex: Moves.exercises[0],
    /* reps 0 = play the exercise round and round (the default) */
    mode: 'inplace', side: 'L', first: 'L', reps: 0, role: 'both', set: 'jodan', part: -1,
    speed: saved.speed || 1, prevSpeed: 1,
    /* the movement arrows hide the movement itself, so they start off */
    aids: saved.arrows === true, voice: saved.voice !== false, hands: saved.hands !== false,
    view: 'diagR',
    t: 0, range: [0, 1], playing: false, stopAt: null, onStop: null,
    rep: 0, played: 0, step: -1, turn: null,
    paths: [], prints: []
  };
  var TL = null, PT = null, cam = { yaw: -45, pitch: 9 }, dirty = true, last = 0;
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cv = $('cv'), ctx = cv.getContext('2d'), W = 300, H = 300, dpr = 1;

  function viewOf(id) { for (var i = 0; i < VIEWS.length; i++) if (VIEWS[i].id === id) return VIEWS[i]; return VIEWS[0]; }
  function sides() { return S.side === 'both' ? [S.first, Moves.other(S.first)] : [S.side]; }
  /* links shared before the kumite was split into three */
  var ALIAS = { 'kumite-sanbon': 'kumite-jodan' };
  function exById(id) { id = ALIAS[id] || id; for (var i = 0; i < Moves.exercises.length; i++) if (Moves.exercises[i].id === id) return Moves.exercises[i]; return null; }

  /* ---------- voice ---------- */
  var Voice = (function () {
    var synth = window.speechSynthesis, voice = null;
    function pick() {
      if (!synth) return;
      var vs = synth.getVoices(), i;
      voice = null;
      for (i = 0; i < vs.length; i++) if (/^(he|iw)/i.test(vs[i].lang)) { voice = vs[i]; if (vs[i].localService) break; }
      syncToggles();
    }
    if (synth) {
      pick();
      if (synth.addEventListener) synth.addEventListener('voiceschanged', pick); else synth.onvoiceschanged = pick;
    }
    /* Says the text; `then` always runs afterwards, voice or no voice. */
    function say(text, then) {
      var done = false;
      function fin() { if (!done) { done = true; if (then) then(); } }
      if (!S.voice || !synth || !voice) { if (then) setTimeout(fin, 450); return; }
      try {
        synth.cancel();
        var u = new SpeechSynthesisUtterance(text);
        u.voice = voice; u.lang = voice.lang; u.rate = 0.9; u.pitch = 1.05;
        u.onend = fin; u.onerror = fin;
        synth.speak(u);
        if (then) setTimeout(fin, 3200);
      } catch (e) { fin(); }
    }
    function hush() { try { if (synth) synth.cancel(); } catch (e) { /* ignore */ } }
    return { say: say, hush: hush, has: function () { return !!voice; } };
  })();

  /* ---------- texts ---------- */
  function sideName(sd) { return Moves.SIDE[sd]; }
  function fill(text, st, html) {
    var A = st.lead || 'L', B = Moves.other(A);
    function w(sd) { return html ? '<b class="c' + sd + '">' + sideName(sd) + '</b>' : sideName(sd); }
    return text.replace(/\{A\}/g, w(A)).replace(/\{B\}/g, w(B));
  }
  /* What the screen and the voice say for a step: only the technique's
     name (gedan barai, yoi ...), no sentences. */
  function label(st) { return st ? (st.term || st.en || fill(st.he, st, false)) : ''; }
  function stepText(i) { return label(TL.steps[i]); }
  /* For kumite with both figures: the partner's technique at the same step. */
  function partnerText(i) {
    if (!PT || S.role !== 'both') return '';
    return label(PT.steps[i]);
  }
  function stepNumber(i) {
    var st = TL.steps[i];
    if (S.ex.kata) return st.move >= 1 && st.move <= (TL.moveCount || 21) ? String(st.move) : '•';
    return String(i - firstStep() + 1);
  }

  /* ---------- building the exercise ---------- */
  function firstStep() { var i = 0; while (i < TL.steps.length - 1 && TL.steps[i].t1 <= S.range[0] + 1e-6) i++; return i; }
  function lastStep() { var i = TL.steps.length - 1; while (i > 0 && TL.steps[i].t0 >= S.range[1] - 1e-6) i--; return i; }

  function rebuild() {
    var was = S.playing;
    stopAll(true);
    var ex = S.ex, tl = ex.build({ mode: S.mode, sides: sides(), set: S.set });
    var partner = tl.partner || null;
    if (ex.kumite && S.role === 'att') { TL = partner; PT = tl; } else { TL = tl; PT = partner; }
    S.range = (ex.kata && S.part >= 0 && tl.parts) ? [tl.parts[S.part].t0, tl.parts[S.part].t1] : [0, TL.dur];
    TL.steps.forEach(function (st) {
      st.at = Math.max(st.tPose, st.t0 + 0.01);
      var p = TL.poseAt(st.at);
      st.feet = { L: p.footL, R: p.footR };
    });

    /* movement arrows: where the busy hand or foot travels during each step */
    S.paths = TL.steps.map(function (st) {
      return st.focus.filter(function (f) { return !f.mark; }).map(function (f) {
        var pts = [], n = 18, i, p;
        for (i = 0; i <= n; i++) {
          p = Rig.solve(TL.poseAt(st.t0 + (st.tPose - st.t0) * i / n)).J[f.j];
          pts.push(f.floor ? [p[0], 0.006, p[2]] : p);
        }
        return { pts: pts, side: f.side };
      });
    });

    /* footprints: every place the feet stand (not for the kata: its path has its own map) */
    var seen = {};
    S.prints = [];
    if (!ex.kata) TL.steps.forEach(function (st, i) {
      if (i < firstStep() || i > lastStep()) return;
      ['L', 'R'].forEach(function (sd) {
        var f = st.feet[sd];
        if ((f.lift || 0) > 0.005) return;
        var k = sd + Math.round(f.x * 100) + '_' + Math.round(f.z * 100) + '_' + Math.round(f.yaw);
        if (!seen[k]) { seen[k] = 1; S.prints.push({ x: f.x, z: f.z, yaw: f.yaw, side: sd }); }
      });
    });

    buildStepUI();
    buildEmbusen();
    drawThumbs();
    S.step = -1;
    S.t = S.range[0];
    dirty = true;
    if (was) play();
  }

  function buildStepUI() {
    var list = $('stepList'), ticks = $('ticks'), i0 = firstStep(), i1 = lastStep();
    list.innerHTML = ''; ticks.innerHTML = '';
    for (var i = i0; i <= i1; i++) (function (i) {
      var st = TL.steps[i], li = el('li'), b = el('button');
      var extra = st.kiai ? ' <span class="kiai-tag">קִיאַי!</span>' : '';
      b.innerHTML = '<span class="n">' + stepNumber(i) + '</span><span>' + stepText(i) + extra + '</span>';
      b.addEventListener('click', function () { jumpTo(i); });
      li.appendChild(b); list.appendChild(li);
      var t = el('button', 'tick' + (st.kiai ? ' tk-kiai' : ''), stepNumber(i));
      t.setAttribute('aria-label', stepNumber(i) + ': ' + stepText(i));
      var u = (Math.min(st.at, S.range[1]) - S.range[0]) / (S.range[1] - S.range[0]);
      t.style.insetInlineStart = 'calc(' + u.toFixed(4) + ' * (100% - 30px) + 4px)';
      t.addEventListener('click', function () { jumpTo(i); });
      ticks.appendChild(t);
    })(i);
    $('ticks').classList.toggle('dense', i1 - i0 > 12);
  }

  function showStep(i) {
    S.step = i;
    var st = TL.steps[i];
    $('capN').textContent = stepNumber(i);
    $('capTx').textContent = stepText(i);
    var pt = partnerText(i);
    $('capTerm').textContent = pt ? '⚔️ ' + pt : '';
    $('capEn').textContent = '';
    $('capTerm').parentNode.hidden = !pt && !st.kiai;
    $('capKiai').hidden = !st.kiai;
    cv.setAttribute('aria-label', 'הַדְּמוּת מַדְגִּימָה: ' + stepText(i) + (st.en ? ' (' + st.en + ')' : '') + (pt ? ', ' + pt : ''));
    var lis = $('stepList').children, tk = $('ticks').children, i0 = firstStep(), k;
    for (k = 0; k < lis.length; k++) { lis[k].className = k + i0 === i ? 'on' : ''; tk[k].className = 'tick' + (TL.steps[k + i0].kiai ? ' tk-kiai' : '') + (k + i0 === i ? ' on' : ''); }
    var li = lis[i - i0], box = $('stepList');
    if (li && box.scrollHeight > box.clientHeight) box.scrollTop = Math.max(0, li.offsetTop - box.offsetTop - 60);
    highlightEmbusen(st.move);
  }

  /* ---------- player ---------- */
  function setPlaying(on) {
    S.playing = on;
    $('caption').setAttribute('aria-live', on ? 'off' : 'polite');
    $('btnPlay').classList.toggle('playing', on);
    $('playLbl').textContent = on ? 'הַשְׁהֵה' : 'נַגֵּן';
  }
  function showRep() {
    var e = $('rep');
    e.hidden = S.reps < 2;
    if (S.reps >= 2) e.textContent = Math.min(S.rep + 1, S.reps) + ' / ' + S.reps;
  }
  function stopTurn() {
    if (S.turn) { clearTimeout(S.turn.timer); S.turn = null; }
    $('caption').classList.remove('turn');
    $('btnTurn').setAttribute('aria-pressed', 'false');
  }
  function stopAll(quiet) {
    stopTurn(); if (!quiet) Voice.hush();
    setPlaying(false);
    S.stopAt = null; S.onStop = null; S.t = S.range[0]; S.rep = 0; S.played = 0;
    $('cheer').hidden = true; $('kiai').hidden = true;
    showRep(); dirty = true;
  }
  function announceRep() {
    showRep();
    if (S.reps > 1) Voice.say(COUNT[Math.min(S.rep, COUNT.length - 1)]);
  }
  function play() {
    stopTurn();
    $('cheer').hidden = true;
    if (!TL) return;
    if (S.t >= S.range[1] - 0.001) { S.t = S.range[0]; S.rep = 0; S.played = 0; }
    S.stopAt = null; S.onStop = null;
    if (S.t < S.range[0] + 0.01) announceRep();
    setPlaying(true);
  }
  function pause() { stopTurn(); S.stopAt = null; S.onStop = null; setPlaying(false); }
  function playStep(st, then) {
    S.t = Math.max(S.t, st.t0);
    S.stopAt = st.at; S.onStop = then || null;
    setPlaying(true);
  }
  function nextStep() {
    stopTurn(); $('cheer').hidden = true; S.played = 0;
    var i = TL.stepAt(S.t), st = TL.steps[i];
    if (S.t >= st.at - 0.005 || st.tPose <= st.t0 + 0.011) { if (i >= lastStep()) return; i++; st = TL.steps[i]; }
    Voice.say(stepText(i));
    playStep(st);
  }
  function prevStep() { jumpTo(Math.max(firstStep(), TL.stepAt(S.t) - 1)); }
  function jumpTo(i) {
    stopTurn(); $('cheer').hidden = true;
    setPlaying(false); S.stopAt = null; S.onStop = null; S.played = 0;
    S.t = i === firstStep() ? S.range[0] : TL.steps[i].at;
    Voice.say(stepText(i));
    dirty = true;
  }

  function addStar() {
    saved.stars++;
    saved.done[S.ex.id] = (saved.done[S.ex.id] || 0) + 1;
    save();
    $('exStars').textContent = saved.stars; $('homeStars').textContent = saved.stars;
  }
  function cheer() {
    var e = $('cheer');
    e.hidden = false;
    Voice.say('כָּל הַכָּבוֹד');
    setTimeout(function () { e.hidden = true; }, 2600);
  }
  function kiai() {
    var e = $('kiai');
    e.hidden = false; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop');
    Voice.say('קִיאַי');
    clearTimeout(kiai.t); kiai.t = setTimeout(function () { e.hidden = true; }, 1100);
  }
  function cycleEnded() {
    /* A star for finishing a set of rounds — for sticking with it, never a
       grade. A loop that just keeps playing earns none. */
    var span = S.range[1] - S.range[0], earned = S.reps > 0 && S.played >= span * 0.8;
    if (earned) addStar();
    S.played = 0; S.rep++;
    if (!S.reps) { S.t = S.range[0]; S.step = -1; return; }      // loop: straight round again
    if (S.rep < S.reps) { S.t = S.range[0]; S.step = -1; announceRep(); }
    else { S.t = S.range[1]; S.rep = S.reps - 1; setPlaying(false); showRep(); if (earned) cheer(); S.rep = 0; }
  }

  /* ---------- "my turn": watch one step, then copy it ---------- */
  function startTurn() {
    stopAll();
    S.turn = { i: firstStep(), timer: 0 };
    $('btnTurn').setAttribute('aria-pressed', 'true');
    turnStep();
  }
  function turnStep() {
    var tn = S.turn, st = TL.steps[tn.i];
    S.t = tn.i === firstStep() ? S.range[0] : st.t0 + 0.002; setPlaying(false); dirty = true;
    Voice.say(stepText(tn.i), function () {
      if (S.turn !== tn) return;
      if (st.tPose > st.t0 + 0.01) playStep(st, function () { turnWait(tn, st); });
      else turnWait(tn, st);
    });
  }
  function turnWait(tn, st) {
    if (S.turn !== tn) return;
    var secs = st.key === 'yoi' ? 2.5 : 4, ring = $('turnRing');
    $('caption').classList.add('turn');
    ring.classList.remove('run'); void ring.getBoundingClientRect();
    ring.style.animationDuration = secs + 's'; ring.classList.add('run');
    Voice.say('עַכְשָׁו תּוֹרְךָ');
    tn.timer = setTimeout(function () {
      if (S.turn !== tn) return;
      $('caption').classList.remove('turn');
      tn.i++;
      if (tn.i <= lastStep()) { turnStep(); return; }
      addStar(); S.rep++;
      if (S.rep < (S.reps || 1)) { tn.i = firstStep(); showRep(); turnStep(); }
      else { stopTurn(); S.rep = 0; showRep(); cheer(); }
    }, secs * 1000);
  }

  /* ---------- drawing ---------- */
  function figuresAt(t) {
    var main = { sk: Rig.solve(TL.poseAt(t)) }, list = [main];
    if (PT) {
      var mainIsAtt = S.role === 'att';
      main.style = mainIsAtt ? Render.PARTNER : null;
      main.tag = mainIsAtt ? ROLE_TAG.att : ROLE_TAG.def;
      if (S.role === 'both') list.push({ sk: Rig.solve(PT.poseAt(t)), style: Render.PARTNER, tag: ROLE_TAG.att, aids: false });
    }
    return list;
  }
  function camTarget(figs) {
    if (S.ex.travel || S.mode === 'advance' || S.mode === 'move') {
      var x = 0, z = 0;
      figs.forEach(function (f) { x += f.sk.pelvis[0]; z += f.sk.pelvis[2]; });
      return [x / figs.length, z / figs.length];
    }
    return [0, Moves.D * 0.3];
  }
  function handState(sk) {
    var out = '';
    [['R', 'יָמִין'], ['L', 'שְׂמֹאל']].forEach(function (q) {
      var open = sk.hands[q[0]].grip < 0.5;
      out += '<span class="hchip c' + q[0] + (open ? ' open' : '') + '" title="יָד ' + q[1] + ': ' + (open ? 'פְּתוּחָה' : 'אֶגְרוֹף') + '">' +
             '<i aria-hidden="true">' + (open ? '✋' : '✊') + '</i><span>' + (open ? 'פְּתוּחָה' : 'אֶגְרוֹף') + '</span></span>';
    });
    return out;
  }

  function render() {
    var figs = figuresAt(S.t), sk = figs[0].sk, i = TL.stepAt(S.t), st = TL.steps[i];
    if (i !== S.step) showStep(i);
    var hs = handState(sk);
    if (hs !== render.hs) { $('capHands').innerHTML = hs; render.hs = hs; }
    var prints = S.prints.map(function (p) {
      var f = st.feet[p.side];
      return { x: p.x, z: p.z, yaw: p.yaw, side: p.side,
               active: Math.abs(f.x - p.x) < 0.012 && Math.abs(f.z - p.z) < 0.012 && Math.abs(f.yaw - p.yaw) < 3 };
    });
    var marks = S.aids && st.hold ? st.focus.filter(function (f) { return f.mark; }) : [];
    Render.drawScene(ctx, W, H, dpr, figs, cam, {
      aids: S.aids, insets: S.hands, info: S.ex.info && S.aids, marks: marks, span: figs.length > 1 ? 1.9 : 1,
      target: camTarget(figs), prints: prints, paths: S.paths[i]
    });
    var sc = $('scrub'), span = S.range[1] - S.range[0], u = (S.t - S.range[0]) / span, v = Math.round(u * 1000);
    if (+sc.value !== v) sc.value = v;
    sc.style.setProperty('--p', (u * 100).toFixed(2) + '%');
  }

  function tick(now) {
    requestAnimationFrame(tick);
    var dt = Math.min(0.1, (now - last) / 1000 || 0);
    last = now;
    advance(dt);
  }

  /* One frame: move the camera and the clock forward by dt seconds, redraw. */
  function advance(dt) {
    if ($('ex').hidden || !TL) return;

    /* the camera glides to the chosen angle; the pose does not change */
    var v = viewOf(S.view), dy = ((v.yaw - cam.yaw) % 360 + 540) % 360 - 180, dp = v.pitch - cam.pitch;
    if (Math.abs(dy) > 0.05 || Math.abs(dp) > 0.05) {
      var k = 1 - Math.exp(-dt * 9);
      cam.yaw += dy * k; cam.pitch += dp * k; dirty = true;
    } else if (cam.yaw !== v.yaw || cam.pitch !== v.pitch) { cam.yaw = v.yaw; cam.pitch = v.pitch; dirty = true; }

    if (S.playing) {
      var sp = S.turn ? Math.min(S.speed, 0.5) : S.speed, before = TL.stepAt(S.t), t0 = S.t;
      S.t += dt * sp;
      if (S.stopAt === null && !S.turn) S.played += dt * sp;
      /* kiai at the moment the technique lands */
      TL.steps.forEach(function (st) { if (st.kiai && t0 < st.tPose && S.t >= st.tPose && st.tPose <= S.range[1]) kiai(); });
      if (S.stopAt !== null && S.t >= S.stopAt) {
        S.t = S.stopAt; S.stopAt = null; setPlaying(false);
        var cb = S.onStop; S.onStop = null; if (cb) cb();
      } else if (S.t >= S.range[1]) {
        cycleEnded();
      } else if (S.stopAt === null && !S.turn && S.speed <= 0.5) {
        /* slow enough to read each step aloud */
        var now2 = TL.stepAt(S.t);
        if (now2 !== before && !(now2 === firstStep() && S.reps > 1)) Voice.say(stepText(now2));
      }
      dirty = true;
    }
    if (dirty) { dirty = false; render(); }
  }

  function resize() {
    var r = $('stage').getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return;
    W = Math.round(r.width); H = Math.round(r.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dirty = true;
  }

  /* ---------- the kata's path on the floor ---------- */
  var EMB = null;
  function buildEmbusen() {
    var box = $('embusen'), sec = $('secEmbusen');
    EMB = null;
    if (!TL.embusen) { sec.hidden = true; box.innerHTML = ''; return; }
    sec.hidden = false;
    var pts = [{ move: 0, x: 0, z: 0, heading: 0 }].concat(TL.embusen), x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    pts.forEach(function (p) { x0 = Math.min(x0, -p.x); x1 = Math.max(x1, -p.x); z0 = Math.min(z0, -p.z); z1 = Math.max(z1, -p.z); });
    var pad = 0.3, Wd = 260, sc = Math.min((Wd - 40) / (x1 - x0 + pad * 2), 330 / (z1 - z0 + pad * 2)), Hd = (z1 - z0 + pad * 2) * sc + 20;
    function X(p) { return 20 + (-p.x - x0 + pad) * sc; }
    function Y(p) { return 10 + (-p.z - z0 + pad) * sc; }
    var s = '<svg viewBox="0 0 ' + Wd + ' ' + Hd.toFixed(0) + '" role="img" aria-label="מַסְלוּל הַקָּאטָה עַל הָרִצְפָּה, מִלְמַעְלָה">';
    s += '<polyline class="emb-path" points="' + pts.map(function (p) { return X(p).toFixed(1) + ',' + Y(p).toFixed(1); }).join(' ') + '"/>';
    s += '<rect class="emb-start" x="' + (X(pts[0]) - 7) + '" y="' + (Y(pts[0]) - 7) + '" width="14" height="14" rx="3"/>';
    s += '<text class="emb-start-t" x="' + X(pts[0]) + '" y="' + (Y(pts[0]) + 4) + '">▲</text>';
    TL.embusen.forEach(function (p) {
      var f = Rig.fwd(p.heading), l = Rig.left(p.heading);
      var cx = X(p), cy = Y(p), ax = cx - f[0] * 16, ay = cy - f[2] * 16;
      /* the number sits to the performer's right, so a path walked both ways stays readable */
      var tx = cx + l[0] * 15, ty = cy + l[2] * 15;
      var part = 0;
      (TL.parts || []).forEach(function (pt, k) { if (p.move >= pt.from && p.move <= pt.to) part = k; });
      s += '<g class="emb-m" data-move="' + p.move + '" data-part="' + part + '" tabindex="0" role="button" aria-label="תְּנוּעָה ' + p.move + '">';
      s += '<line class="emb-dir" x1="' + cx.toFixed(1) + '" y1="' + cy.toFixed(1) + '" x2="' + ax.toFixed(1) + '" y2="' + ay.toFixed(1) + '"/>';
      s += '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="7"/>';
      s += '<text x="' + tx.toFixed(1) + '" y="' + (ty + 4).toFixed(1) + '">' + p.move + '</text>';
      if (p.kiai) s += '<text class="emb-kiai" x="' + (cx - l[0] * 16).toFixed(1) + '" y="' + (cy - l[2] * 16 + 5).toFixed(1) + '">★</text>';
      s += '</g>';
    });
    s += '</svg>';
    box.innerHTML = s;
    Array.prototype.forEach.call(box.querySelectorAll('.emb-m'), function (g) {
      function go() {
        var m = +g.getAttribute('data-move');
        for (var i = 0; i < TL.steps.length; i++) if (TL.steps[i].move === m) {
          if (i < firstStep() || i > lastStep()) { S.part = -1; syncAll(); rebuild(); }
          jumpTo(i); return;
        }
      }
      g.addEventListener('click', go);
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
    EMB = box;
  }
  /* The current move is marked; only the moves of its part carry numbers,
     so places walked through twice stay readable. */
  function highlightEmbusen(move) {
    if (!EMB) return;
    var part = -1;
    (TL.parts || []).forEach(function (pt, k) { if (move >= pt.from && move <= pt.to) part = k; });
    if (part < 0) part = move >= 22 ? 4 : 0;
    Array.prototype.forEach.call(EMB.querySelectorAll('.emb-m'), function (g) {
      g.classList.toggle('on', +g.getAttribute('data-move') === move);
      g.classList.toggle('dim', +g.getAttribute('data-part') !== part);
    });
  }

  /* ---------- small pictures ---------- */
  function poseOf(tl, key) {
    for (var i = 0; i < tl.steps.length; i++) if (tl.steps[i].key === key) return Rig.solve(tl.poseAt(Math.max(tl.steps[i].tPose, tl.steps[i].t0 + 0.01)));
    return Rig.solve(tl.poseAt(0));
  }
  function drawThumbs() {
    var key = { kata: 'm18', kumite: 'def2', dachi: 'in' }[S.ex.cat] || 'block';
    var sk = poseOf(TL, key), kids = $('views').children, i;
    for (i = 0; i < kids.length; i++) Render.drawThumb(kids[i].firstChild, 56, 60, sk, VIEWS[i], { aids: S.aids });
  }

  /* ---------- home ---------- */
  var ART = {
    kihon: { ex: 'kihon-01', key: 'block', view: { yaw: -45, pitch: 9 } },
    dachi: { ex: 'dachi-zenkutsu', key: 'knee', view: { yaw: -90, pitch: 9 } },
    kata:  { ex: 'kata-heian-shodan', key: 'm18', view: { yaw: -30, pitch: 9 } },
    kumite: { ex: 'kumite-jodan', key: 'def0', view: { yaw: 35, pitch: 9 } }
  };
  function buildHome() {
    var grid = $('homeGrid');
    grid.innerHTML = '';
    Moves.categories.forEach(function (c, ci) {
      var card = el('article', 'cat' + (ci === 0 ? ' cat-big' : '')), art = el('canvas', 'cat-art');
      art.setAttribute('aria-hidden', 'true'); art.dataset.cat = c.id;
      var name = el('div', 'cat-name', '<h2>' + c.he + '</h2><p>' + c.sub + '</p><span class="lat" lang="ja-Latn" dir="ltr">' + c.en + '</span>');
      card.appendChild(art); card.appendChild(name);
      var list = el('div', 'ex-list');
      Moves.exercises.filter(function (x) { return x.cat === c.id; }).forEach(function (x) {
        var a = el('a', 'ex-go');
        a.href = '#' + x.id;
        var done = saved.done[x.id] ? '<span class="ex-done" title="פְּעָמִים שֶׁתִּרְגַּלְתָּ">⭐ ' + saved.done[x.id] + '</span>' : '';
        a.innerHTML = '<span class="ex-num">' + x.num + '</span><span class="ex-names"><span class="ex-he">' + x.he + '</span>' +
          (x.sub || x.note ? '<span class="ex-sub">' + (x.sub || x.note) + '</span>' : '') +
          '<span class="lat" lang="ja-Latn" dir="ltr">' + x.en + '</span></span>' + done +
          '<svg class="ex-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
        list.appendChild(a);
      });
      card.appendChild(list);
      grid.appendChild(card);
    });
    requestAnimationFrame(drawHomeArt);
  }
  function drawHomeArt() {
    Array.prototype.forEach.call(document.querySelectorAll('.cat-art'), function (c) {
      var a = ART[c.dataset.cat], ex = exById(a.ex), r = c.getBoundingClientRect();
      if (!ex) return;
      var tl = ex.build({ mode: 'inplace', sides: ['L'], set: 'jodan' });
      Render.drawThumb(c, r.width || 110, r.height || 130, poseOf(tl, a.key), a.view);
    });
  }

  /* ---------- controls ---------- */
  function segFill(id, items) {
    var e = $(id);
    e.innerHTML = '';
    items.forEach(function (it) { var b = el('button', '', it.html); b.dataset.v = it.v; e.appendChild(b); });
  }
  function seg(id, get, set) {
    var e = $(id);
    function sync() { for (var i = 0; i < e.children.length; i++) e.children[i].setAttribute('aria-pressed', String(e.children[i].dataset.v === String(get()))); }
    e.addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      set(b.dataset.v); syncAll();
    });
    return sync;
  }
  var syncs = [];
  function syncAll() { syncs.forEach(function (f) { f(); }); syncToggles(); }
  function syncToggles() {
    if (!$('btnVoice')) return;
    var has = Voice && Voice.has ? Voice.has() : false;
    $('btnVoice').setAttribute('aria-pressed', String(S.voice && has));
    $('btnVoice').classList.toggle('na', !has);
    $('btnAids').setAttribute('aria-pressed', String(S.aids));
    $('btnHands').setAttribute('aria-pressed', String(S.hands));
    $('btnSlow').setAttribute('aria-pressed', String(S.speed === 0.25));
    var kids = $('views').children;
    for (var i = 0; i < kids.length; i++) kids[i].setAttribute('aria-checked', String(VIEWS[i].id === S.view));
  }
  function toast(msg) {
    var e = $('toast');
    e.textContent = msg; e.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(function () { e.hidden = true; }, 3200);
  }
  function remember() { saved.speed = S.speed; saved.arrows = S.aids; saved.voice = S.voice; saved.hands = S.hands; save(); }

  /* Options that depend on the exercise. */
  function setupOptions() {
    var ex = S.ex;
    $('secMode').hidden = !(ex.modes && ex.modes.length > 1);
    var mn = ex.modeNames || { inplace: 'בַּמָּקוֹם', advance: 'בְּהִתְקַדְּמוּת' };
    segFill('segMode', (ex.modes || []).map(function (m) { return { v: m, html: mn[m] }; }));
    $('secSide').hidden = !ex.sides;
    var sn = ex.sideNames || { R: 'יָמִין', L: 'שְׂמֹאל' };
    segFill('segSide', [{ v: 'R', html: '<i class="dot cR"></i>' + sn.R }, { v: 'L', html: '<i class="dot cL"></i>' + sn.L },
                        { v: 'both', html: '<i class="dot cR"></i><i class="dot cL"></i>שְׁנֵיהֶם' }]);
    $('secRole').hidden = !ex.kumite; $('secSet').hidden = !(ex.sets && ex.sets.length > 1);
    segFill('segRole', [{ v: 'att', html: '⚔️ תּוֹקֵף' }, { v: 'def', html: '🛡️ מָגֵן' }, { v: 'both', html: 'שְׁנֵיהֶם' }]);
    segFill('segSet', (ex.sets || []).map(function (x) { return { v: x.v, html: x.he }; }));
    $('secPart').hidden = !ex.kata;
    var parts = [{ v: '-1', html: 'הַכֹּל' }];
    if (ex.kata) [0, 1, 2, 3, 4].forEach(function (k) { parts.push({ v: String(k), html: (k + 1) + '' }); });
    segFill('segPart', parts);
    $('stepsTitle').textContent = ex.kata ? 'תְּנוּעוֹת' : 'שְׁלָבִים';
    $('exSub').textContent = ex.note || '';
    $('exSub').hidden = !ex.note;
  }

  function initControls() {
    VIEWS.forEach(function (v) {
      var b = el('button', 'vbtn');
      b.setAttribute('role', 'radio');
      b.appendChild(document.createElement('canvas'));
      b.appendChild(document.createTextNode(v.he));
      b.addEventListener('click', function () { S.view = v.id; syncToggles(); dirty = true; });
      $('views').appendChild(b);
    });

    syncs.push(seg('segSide', function () { return S.side; }, function (v) { S.side = v; if (v !== 'both') S.first = v; rebuild(); }));
    syncs.push(seg('segReps', function () { return S.reps; }, function (v) { S.reps = +v; S.rep = 0; S.played = 0; showRep(); }));
    syncs.push(seg('segMode', function () { return S.mode; }, function (v) { S.mode = v; rebuild(); }));
    syncs.push(seg('segSpeed', function () { return S.speed; }, function (v) { S.speed = +v; remember(); }));
    syncs.push(seg('segRole', function () { return S.role; }, function (v) { S.role = v; rebuild(); }));
    syncs.push(seg('segSet', function () { return S.set; }, function (v) { S.set = v; rebuild(); }));
    syncs.push(seg('segPart', function () { return S.part; }, function (v) { S.part = +v; rebuild(); }));

    $('btnPlay').addEventListener('click', function () { if (S.playing) pause(); else play(); });
    $('btnStop').addEventListener('click', function () { stopAll(); });
    $('btnAgain').addEventListener('click', function () { stopAll(); play(); });
    $('btnNext').addEventListener('click', nextStep);
    $('btnPrev').addEventListener('click', prevStep);
    $('btnSlow').addEventListener('click', function () {
      if (S.speed !== 0.25) { S.prevSpeed = S.speed; S.speed = 0.25; } else S.speed = S.prevSpeed === 0.25 ? 1 : S.prevSpeed;
      remember(); syncAll();
    });
    $('btnMirror').addEventListener('click', function () {
      if (!S.ex.sides) { toast(S.ex.kata ? 'בַּקָּאטָה הַצְּדָדִים קְבוּעִים' : 'בַּתַּרְגִּיל הַזֶּה אֵין צַד שֵׁנִי'); return; }
      if (S.side === 'both') S.first = Moves.other(S.first); else { S.side = Moves.other(S.side); S.first = S.side; }
      syncAll(); rebuild();
    });
    $('btnTurn').addEventListener('click', function () { if (S.turn) stopAll(); else startTurn(); });
    $('btnAids').addEventListener('click', function () { S.aids = !S.aids; remember(); syncToggles(); drawThumbs(); dirty = true; });
    $('btnHands').addEventListener('click', function () { S.hands = !S.hands; remember(); syncToggles(); dirty = true; });
    $('btnVoice').addEventListener('click', function () {
      if (!Voice.has()) { toast('אֵין בַּמַּכְשִׁיר הַזֶּה קוֹל בְּעִבְרִית'); return; }
      S.voice = !S.voice; if (!S.voice) Voice.hush(); remember(); syncToggles();
      if (S.voice) Voice.say('שָׁלוֹם');
    });
    $('btnFull').addEventListener('click', function () {
      try {
        if (document.fullscreenElement) document.exitFullscreen();
        else {
          var p = document.documentElement.requestFullscreen();
          if (p && p.catch) p.catch(function () { toast('מָסָךְ מָלֵא לֹא זָמִין כָּאן'); });
        }
      } catch (e) { toast('מָסָךְ מָלֵא לֹא זָמִין כָּאן'); }
    });

    $('scrub').addEventListener('input', function () {
      stopTurn(); setPlaying(false); S.stopAt = null; S.onStop = null; S.played = 0; $('cheer').hidden = true;
      S.t = S.range[0] + this.value / 1000 * (S.range[1] - S.range[0]); dirty = true;
    });

    document.addEventListener('keydown', function (e) {
      if ($('ex').hidden || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === ' ') { e.preventDefault(); if (S.playing) pause(); else play(); }
      else if (e.key === 'ArrowLeft') nextStep();
      else if (e.key === 'ArrowRight') prevStep();
      else if (e.key === 'Home') stopAll();
      else if (e.key === 'PageDown') { e.preventDefault(); goEx(1); }
      else if (e.key === 'PageUp') { e.preventDefault(); goEx(-1); }
      else if (e.key === 'Escape') location.hash = '#';
    });

    if (window.ResizeObserver) new ResizeObserver(resize).observe($('stage'));
    window.addEventListener('resize', function () { resize(); if (!$('home').hidden) drawHomeArt(); });
  }

  /* ---------- moving between exercises ---------- */
  function setNav(ex) {
    var list = Moves.exercises, i = list.indexOf(ex);
    [['navPrev', 'navPrevNum', list[i - 1], 'תַּרְגִּיל קוֹדֵם'], ['navNext', 'navNextNum', list[i + 1], 'תַּרְגִּיל הַבָּא']].forEach(function (q) {
      var a = $(q[0]), x = q[2];
      a.classList.toggle('off', !x);
      if (x) { a.href = '#' + x.id; a.removeAttribute('aria-disabled'); a.setAttribute('aria-label', q[3] + ': ' + x.num + ', ' + x.he); $(q[1]).textContent = x.num; }
      else { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); a.setAttribute('aria-label', q[3] + ': אֵין'); $(q[1]).textContent = ''; }
    });
    $('navMenu').setAttribute('aria-label', 'כָּל הַתַּרְגִּילִים');
  }
  function goEx(d) {
    var list = Moves.exercises, x = list[list.indexOf(S.ex) + d];
    if (x) location.hash = '#' + x.id;
  }

  /* ---------- screens ---------- */
  function route() {
    var id = (location.hash || '').replace('#', ''), ex = exById(id);
    $('home').hidden = !!ex; $('ex').hidden = !ex;
    if (ex) {
      var changed = S.ex !== ex, fresh = changed || !TL;
      S.ex = ex;
      if (fresh) {
        S.mode = ex.modes[0]; S.part = -1;
        if (!ex.sides) { S.side = 'L'; S.first = 'L'; }
        S.view = ex.view || 'diagR';
      }
      $('exNum').textContent = ex.num; $('exHe').textContent = ex.he; $('exEn').textContent = ex.en;
      setNav(ex);
      var v = viewOf(S.view); cam.yaw = v.yaw; cam.pitch = v.pitch;
      setupOptions();
      resize(); rebuild(); syncAll();
      /* the exercise plays round and round as soon as it opens (unless the
         device asks for less motion) */
      if (fresh && !still) play();
    } else {
      if (TL) stopAll();
      buildHome();
    }
    window.scrollTo(0, 0);
  }

  /* Anatomy audit: every 1/100 s of every version of every exercise,
     each joint against its limits (see KKRig.check). */
  function audit(only) {
    var issues = [], frames = 0;
    Moves.exercises.forEach(function (ex) {
      if (only && ex.id !== only) return;
      var variants = [];
      (ex.modes || ['inplace']).forEach(function (mode) {
        var sideSets = ex.sides ? [['L'], ['R'], ['L', 'R'], ['R', 'L']] : [['L']];
        var sets = ex.sets ? ex.sets.map(function (x) { return x.v; }) : [null];
        sideSets.forEach(function (sides) { sets.forEach(function (set) { variants.push({ mode: mode, sides: sides, set: set }); }); });
      });
      variants.forEach(function (o) {
        var tl = ex.build(o), tls = [tl].concat(tl.partner ? [tl.partner] : []);
        tls.forEach(function (T, who) {
          for (var t = 0; t <= T.dur + 1e-9; t += 0.01) {
            var sk = Rig.solve(T.poseAt(t)), st = T.steps[T.stepAt(t)];
            frames++;
            Rig.check(sk).forEach(function (p) {
              issues.push({ ex: ex.id, mode: o.mode, sides: o.sides.join(''), set: o.set, who: who ? 'partner' : 'main',
                            t: Math.round(t * 100) / 100, step: st.key, rule: p.rule, where: p.where, value: p.value, limit: p.limit });
            });
          }
        });
      });
    });
    return { frames: frames, issues: issues };
  }

  /* a small handle for checking the app from the browser console */
  window.KKApp = { state: S, cam: cam, advance: advance, audit: audit, redraw: function () { dirty = true; },
                   timeline: function () { return TL; }, partner: function () { return PT; } };

  $('exStars').textContent = saved.stars; $('homeStars').textContent = saved.stars;
  initControls();
  window.addEventListener('hashchange', route);
  route();
  requestAnimationFrame(tick);

  /* On the public site, keep a copy on the device so it opens offline too. */
  if ('serviceWorker' in navigator && /\.github\.io$/.test(location.hostname)) {
    try { navigator.serviceWorker.register('sw.js').catch(function () { /* runs without it */ }); } catch (e) { /* runs without it */ }
  }
})();
