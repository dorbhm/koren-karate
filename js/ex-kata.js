/* KOREN KARATE — ex-kata.js
   Category 3, kata: Taikyoku Shodan (20 moves, added at the coach's request) and Heian Shodan (08 on the coach's sheet, 21 moves).

   Sources: reference video 2 (u-iP1nBHR_s), studied frame by frame;
   themartialway.com.au and shotokankarateonline.com step-by-step guides.
   Both guides list 21 moves with kiai at moves 9 and 17.

   Directions (front = where the child faces at yoi; yaw + = left):
    1 left  (turn left)          gedan barai L, zenkutsu
    2 left                        oi zuki R
    3 right (turn 180 clockwise)  gedan barai R
    4 right                       tettsui uchi R; right foot drawn back a little
                                  (video 2 at 16.8-17.0 s; shotokankarateonline)
    5 right                       oi zuki L
    6 front (turn left)           gedan barai L
    7-9 front                     age uke R, L, R; before each one the other hand
                                  OPENS in front of the forehead (video 2 at
                                  20.2-21.4 s; themartialway). Kiai on 9.
   10 right (270 turn over the left shoulder)  gedan barai L
   11 right                       oi zuki R
   12 left (turn 180 clockwise)   gedan barai R
   13 left                        oi zuki L
   14 back (turn left)            gedan barai L
   15-17 back                     oi zuki R, L, R. Kiai on 17.
   18 left (270 turn over the left shoulder)  shuto uke L, kokutsu dachi
   19 forward-left diagonal       shuto uke R
   20 right (turn 135 clockwise)  shuto uke R
   21 forward-right diagonal      shuto uke L
   Yame: back to yoi facing the front.
   The two guides disagree on how the 270 turns are counted (some say 90);
   only the 270 reading ends facing the side that lets moves 6 and 14 both
   turn left onto the centre line, as both guides describe them.

   Hands: fists everywhere except the open hand before each age uke
   (moves 7-9), both hands in the shuto uke (moves 18-21), and the bow
   (rei) before and after the kata, from yoi's heels-together start, with
   open hands on the thighs; at yoi the open hands cross and close.
   Hips: half-turned (hanmi) for blocks and the hammer fist, square
   (shomen) for punches (shotokankarateonline). */
(function (global) {
  'use strict';

  var Rig = global.KKRig, M = global.KKMotion, MV = global.KKMoves;

  function zk(h, front, anchor, hips) { return M.stance('zenkutsu', h, front, anchor, hips || 'hanmi'); }
  function kk(h, front, anchor) { return M.stance('kokutsu', h, front, anchor); }
  function P(st, L, R, o) { return M.pose(st, L, R, o); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* The front foot drawn back a little (move 4). */
  function shorten(st, side, amt) {
    var s = clone(st), f = Rig.fwd(st.heading);
    s.feet[side].x -= f[0] * amt; s.feet[side].z -= f[2] * amt;
    s.pelvis.x -= f[0] * amt * 0.55; s.pelvis.z -= f[2] * amt * 0.55;
    return s;
  }

  var MOVES = [
    null,
    { he: 'פְּנֵה שְׂמֹאלָה וַחֲסֹם לְמַטָּה', term: 'גֶּדַאן בָּרַאי', en: 'Gedan Barai', lead: 'L' },
    { he: 'צְעַד וְאֶגְרוֹף יָמִין', term: 'אוֹי זוּקִי', en: 'Oi Zuki', lead: 'R' },
    { he: 'הִסְתּוֹבֵב יָמִינָה וַחֲסֹם לְמַטָּה', term: 'גֶּדַאן בָּרַאי', en: 'Gedan Barai', lead: 'R' },
    { he: 'מַכַּת פַּטִּישׁ בָּאֶגְרוֹף', term: 'טֶטְסוּי אוּצִ\'י', en: 'Tettsui Uchi', lead: 'R' },
    { he: 'צְעַד וְאֶגְרוֹף שְׂמֹאל', term: 'אוֹי זוּקִי', en: 'Oi Zuki', lead: 'L' },
    { he: 'פְּנֵה שְׂמֹאלָה וַחֲסֹם לְמַטָּה', term: 'גֶּדַאן בָּרַאי', en: 'Gedan Barai', lead: 'L' },
    { he: 'יָד פְּתוּחָה לַמֵּצַח, צְעַד וַחֲסֹם לְמַעְלָה', term: 'אָגֶה אוּקֶה', en: 'Age Uke', lead: 'R' },
    { he: 'יָד פְּתוּחָה לַמֵּצַח, צְעַד וַחֲסֹם לְמַעְלָה', term: 'אָגֶה אוּקֶה', en: 'Age Uke', lead: 'L' },
    { he: 'יָד פְּתוּחָה לַמֵּצַח, צְעַד וַחֲסֹם לְמַעְלָה', term: 'אָגֶה אוּקֶה', en: 'Age Uke', lead: 'R', kiai: true },
    { he: 'סִבּוּב גָּדוֹל שְׂמֹאלָה וַחֲסֹם לְמַטָּה', term: 'גֶּדַאן בָּרַאי', en: 'Gedan Barai', lead: 'L' },
    { he: 'צְעַד וְאֶגְרוֹף יָמִין', term: 'אוֹי זוּקִי', en: 'Oi Zuki', lead: 'R' },
    { he: 'הִסְתּוֹבֵב יָמִינָה וַחֲסֹם לְמַטָּה', term: 'גֶּדַאן בָּרַאי', en: 'Gedan Barai', lead: 'R' },
    { he: 'צְעַד וְאֶגְרוֹף שְׂמֹאל', term: 'אוֹי זוּקִי', en: 'Oi Zuki', lead: 'L' },
    { he: 'פְּנֵה שְׂמֹאלָה וַחֲסֹם לְמַטָּה', term: 'גֶּדַאן בָּרַאי', en: 'Gedan Barai', lead: 'L' },
    { he: 'צְעַד וְאֶגְרוֹף יָמִין', term: 'אוֹי זוּקִי', en: 'Oi Zuki', lead: 'R' },
    { he: 'צְעַד וְאֶגְרוֹף שְׂמֹאל', term: 'אוֹי זוּקִי', en: 'Oi Zuki', lead: 'L' },
    { he: 'צְעַד וְאֶגְרוֹף יָמִין', term: 'אוֹי זוּקִי', en: 'Oi Zuki', lead: 'R', kiai: true },
    { he: 'סִבּוּב גָּדוֹל שְׂמֹאלָה, יָד פְּתוּחָה חוֹסֶמֶת', term: 'שׁוּטוֹ אוּקֶה', en: 'Shuto Uke', lead: 'L' },
    { he: 'צְעַד בַּאֲלַכְסוֹן, יָד פְּתוּחָה חוֹסֶמֶת', term: 'שׁוּטוֹ אוּקֶה', en: 'Shuto Uke', lead: 'R' },
    { he: 'הִסְתּוֹבֵב יָמִינָה, יָד פְּתוּחָה חוֹסֶמֶת', term: 'שׁוּטוֹ אוּקֶה', en: 'Shuto Uke', lead: 'R' },
    { he: 'צְעַד בַּאֲלַכְסוֹן, יָד פְּתוּחָה חוֹסֶמֶת', term: 'שׁוּטוֹ אוּקֶה', en: 'Shuto Uke', lead: 'L' }
  ];
  var PARTS = [
    { he: 'חֵלֶק 1', from: 1, to: 5 }, { he: 'חֵלֶק 2', from: 6, to: 9 }, { he: 'חֵלֶק 3', from: 10, to: 13 },
    { he: 'חֵלֶק 4', from: 14, to: 17 }, { he: 'חֵלֶק 5', from: 18, to: 21 }
  ];

  /* Taikyoku Shodan (the coach: a beginner kata that belongs in the
     yellow-belt programme). 20 moves on the same H-shaped path as Heian
     Shodan, only two techniques: gedan barai in zenkutsu dachi on every
     turn, oi zuki chudan on every step. Kiai on 8 and 16.
     1 left gedan barai L; 2 oi zuki R; 3 turn 180 right, gedan barai R;
     4 oi zuki L; 5 turn left to the front, gedan barai L; 6-8 oi zuki
     R, L, R; 9 270 turn over the left shoulder, gedan barai L; 10 oi zuki R;
     11 turn 180, gedan barai R; 12 oi zuki L; 13 turn left to the back,
     gedan barai L; 14-16 oi zuki R, L, R; 17 270 turn, gedan barai L;
     18 oi zuki R; 19 turn 180, gedan barai R; 20 oi zuki L; yame. */
  var GB = 'גֶּדַאן בָּרַאי', OZ = 'אוֹי זוּקִי צ\'וּדַאן';
  var TAI = [null].concat([
    ['GB', 'L'], ['OZ', 'R'], ['GB', 'R'], ['OZ', 'L'], ['GB', 'L'], ['OZ', 'R'], ['OZ', 'L'], ['OZ', 'R', 1],
    ['GB', 'L'], ['OZ', 'R'], ['GB', 'R'], ['OZ', 'L'], ['GB', 'L'], ['OZ', 'R'], ['OZ', 'L'], ['OZ', 'R', 1],
    ['GB', 'L'], ['OZ', 'R'], ['GB', 'R'], ['OZ', 'L']
  ].map(function (q) {
    return { he: q[0] === 'GB' ? 'חֲסֹם לְמַטָּה' : 'צְעַד וְאֶגְרוֹף', term: q[0] === 'GB' ? GB : OZ,
             en: q[0] === 'GB' ? 'Gedan Barai' : 'Oi Zuki Chudan', lead: q[1], kiai: !!q[2] };
  }));
  var TAI_PARTS = [
    { he: 'חֵלֶק 1', from: 1, to: 4 }, { he: 'חֵלֶק 2', from: 5, to: 8 }, { he: 'חֵלֶק 3', from: 9, to: 12 },
    { he: 'חֵלֶק 4', from: 13, to: 16 }, { he: 'חֵלֶק 5', from: 17, to: 20 }
  ];

  function buildTaikyoku() {
    var K = kit(TAI, TAI_PARTS), zkR = ['reach', 'hikite'], pR = ['hikite', 'punch'], zkL = ['hikite', 'reach'], pL = ['punch', 'hikite'];
    var gL = [['gedanPrep', 'guide'], ['gedan', 'hikite']], gR = [['guide', 'gedanPrep'], ['hikite', 'gedan']];
    function punch(n, h, side, hold) {
      var o = M.other(side);
      K.step(n, zk(h, side, M.foot(K.cur, o), 'shomen'), side, side === 'R' ? zkR : zkL, side === 'R' ? pR : pL, hold);
    }
    K.first();
    punch(2, 90, 'R');
    K.turn(3, zk(-90, 'R', M.foot(K.cur, 'L')), 'R', gR[0], gR[1]);
    punch(4, -90, 'L');
    K.turn(5, zk(0, 'L', M.foot(K.cur, 'R')), 'L', gL[0], gL[1]);
    punch(6, 0, 'R'); punch(7, 0, 'L', 0.3); punch(8, 0, 'R', 0.85);
    K.turn(9, zk(270, 'L', M.foot(K.cur, 'R')), 'L', gL[0], gL[1], { dur: 0.7 });
    punch(10, 270, 'R');
    K.turn(11, zk(90, 'R', M.foot(K.cur, 'L')), 'R', gR[0], gR[1]);
    punch(12, 90, 'L');
    K.turn(13, zk(180, 'L', M.foot(K.cur, 'R')), 'L', gL[0], gL[1]);
    punch(14, 180, 'R'); punch(15, 180, 'L', 0.3); punch(16, 180, 'R', 0.85);
    K.turn(17, zk(450, 'L', M.foot(K.cur, 'R')), 'L', gL[0], gL[1], { dur: 0.75 });
    punch(18, 450, 'R');
    K.turn(19, zk(270, 'R', M.foot(K.cur, 'L')), 'R', gR[0], gR[1]);
    punch(20, 270, 'L', 0.6);
    /* yame: the left foot steps back past the right one as the body turns to the front */
    return K.close(true);
  }

  /* What both kata share: the bow and yoi, the way a turn and a step are
     made, yame and the closing bow. */
  function kit(MOVES, PARTS) {
    var tl = new M.Timeline(), sts = [], embusen = [], K = { tl: tl };
    var y0 = M.stance('hachiji', 0, null, { center: true, x: 0, z: 0 });
    var mu = M.stance('musubi', 0, null, { center: true, x: 0, z: 0 });
    var cur = y0;
    /* the bow, heels together, open hands on the thighs */
    tl.start(P(mu, 'side', 'side'));
    tl.step({ key: 'rei', move: 0, he: 'קִידָה', term: 'רֵי', en: 'Rei', lead: 'L',
              focus: [{ j: 'fistL', side: 'L', mark: true }, { j: 'fistR', side: 'R', mark: true }] });
    tl.hold(0.4);
    tl.to(M.bow(mu), 0.7);
    tl.hold(0.35);
    tl.to(P(mu, 'side', 'side'), 0.6);
    tl.hold(0.25);
    /* yoi: the feet step out, left then right; the open hands cross, then close into fists */
    tl.step({ key: 'yoi', move: 0, he: 'עֲמֹד מוּכָן', term: 'יוֹאִי', en: 'Yoi', lead: 'L',
              focus: [{ j: 'fistL', side: 'L' }, { j: 'fistR', side: 'R' }] });
    tl.to(P(M.halfOpen(mu, y0), 'cross', 'cross'), 0.55, { win: { footL: [0, 0.8] } });
    tl.to(P(y0, 'yoi', 'yoi'), 0.5, { win: { footR: [0, 0.8] } });
    tl.hold(0.8);

    function mv(n) {
      var d = MOVES[n], o = {}, k;
      for (k in d) o[k] = d[k];
      o.key = 'm' + n; o.move = n;
      for (k = 0; k < PARTS.length; k++) if (n >= PARTS[k].from && n <= PARTS[k].to) o.part = k;
      return o;
    }
    function focusArm(side) { return [{ j: 'fist' + side, side: side }]; }
    function focusFoot(side) { return [{ j: 'ankle' + side, side: side, floor: true }]; }
    function done(n, st) { sts[n] = st; embusen.push({ move: n, x: st.pelvis.x, z: st.pelvis.z, heading: st.heading, kiai: !!MOVES[n].kiai }); cur = st; K.cur = st; }
    K.cur = cur;

    /* A turn: the head leads, the moving foot passes the standing foot, then the technique snaps. */
    function turn(n, next, moving, prep, end, o) {
      var d = mv(n); d.focus = focusFoot(moving).concat(focusArm(d.lead));
      tl.step(d);
      var mid = M.passing(cur, next, moving, 0.5), stand = M.other(moving);
      var hdg = Rig.mix(cur.heading, next.heading, 0.75);
      /* the standing foot pivots on its ball, heel just off the floor; the
         swinging foot points where the hips point */
      mid.feet[stand].lift = 0.02;
      mid.feet[moving].yaw = mid.pelvis.yaw;
      mid.feet[moving].neutral = 0.6;              // a foot in the air relaxes with the leg
      /* the head leads, the hips settle over the standing foot as it pivots */
      var w = { head: [0, 0.5], pelvis: [0, 0.6], hips: [0, 0.85] };
      w['foot' + stand] = [0, 0.9]; w['foot' + moving] = [0, 0.9];
      tl.to(P(mid, prep[0], prep[1], { head: hdg }), (o && o.dur) || 0.5, { win: w });
      tl.to(P(next, end[0], end[1]), 0.22, { ease: 'snap' });
      tl.hold(0.45);
      done(n, next);
    }
    /* A step forward (the back foot passes the front foot), technique as the foot lands. */
    function step(n, next, moving, prep, end, hold) {
      var d = mv(n); d.focus = focusFoot(moving).concat(focusArm(d.lead));
      tl.step(d);
      /* the back foot comes in under the hips before the hips travel */
      var w = { pelvis: [0.15, 1], hips: [0.15, 1] }; w['foot' + moving] = [0, 0.8];
      tl.to(P(M.passing(cur, next, moving, 0.5), prep[0], prep[1]), 0.34, { win: w });
      /* the standing foot turns out early as it becomes the back foot */
      w = {}; w.handL = [0.1, 1]; w.handR = [0.1, 1]; w['foot' + M.other(moving)] = [0, 0.5];
      tl.to(P(next, end[0], end[1]), 0.24, { ease: 'snap', win: w });
      tl.hold(hold || 0.42);
      done(n, next);
    }
    /* Age uke with the open hand first (moves 7-9). */
    function ageStep(n, next, moving, open) {
      var d = mv(n), blk = M.other(open);
      d.focus = focusArm(open).concat(focusArm(blk));
      tl.step(d);
      var hands = {}; hands[open] = 'ageOpen'; hands[blk] = 'hikite';
      /* the other hand opens and rises in front of the forehead, on the spot */
      tl.to(P(cur, hands.L, hands.R), 0.38);
      /* the step, open hand still up */
      tl.to(P(M.passing(cur, next, moving, 0.5), hands.L, hands.R), 0.34, { win: (function () { var w = { pelvis: [0.15, 1], hips: [0.15, 1] }; w['foot' + moving] = [0, 0.8]; return w; })() });
      /* the block rises past the open hand, which closes and pulls back to the hip */
      var fin = {}; fin[blk] = 'ageUke'; fin[open] = 'hikite';
      var ws = {}; ws['foot' + M.other(moving)] = [0, 0.5];
      tl.to(P(next, fin.L, fin.R), 0.26, { ease: 'snap', win: ws });
      tl.hold(MOVES[n].kiai ? 0.85 : 0.42);
      done(n, next);
    }

    /* 1: turn left; the right foot stays, the left steps out to the left */
    function first() {
      var a = zk(90, 'L', M.foot(y0, 'R'));
      var d = mv(1); d.focus = focusFoot('L').concat(focusArm('L'));
      tl.step(d);
      var prep = P(y0, 'gedanPrep', 'guide', { head: 90, hips: 18, chest: 25 });
      prep.footL.lift = 0.015; prep.footL.yaw = 40; prep.pelvis.y = 0.52;
      tl.to(prep, 0.45, { win: { head: [0, 0.5] } });
      tl.to(P(a, 'gedan', 'hikite'), 0.25, { ease: 'snap' });
      tl.hold(0.45);
      done(1, a);
    }

    /* yame: the left foot comes back beside the right, facing the front;
       via = the left foot steps back past the right one on the way */
    function close(via) {
      var n = MOVES.length - 1;
      tl.step({ key: 'yame', move: n + 1, he: 'חֲזֹר לְיוֹאִי', term: 'יָאמֶה', en: 'Yame', lead: 'L', focus: focusFoot('L') });
      var yEnd = M.stance('hachiji', 360, null, M.foot(cur, 'R'));
      if (via) {
        var mid = M.passing(cur, yEnd, 'L', 0.5);
        tl.to(P(mid, 'hikite', 'hikite', { head: Rig.mix(cur.heading, 360, 0.7) }), 0.45, { win: { head: [0, 0.6], footL: [0, 0.9] } });
        tl.to(P(yEnd, 'yoi', 'yoi'), 0.5);
      } else tl.to(P(yEnd, 'yoi', 'yoi'), 0.9, { win: { head: [0, 0.5] } });
      tl.hold(0.6);
      /* heels together, open hands, the bow */
      tl.step({ key: 'rei2', move: n + 2, he: 'קִידָה', term: 'רֵי', en: 'Rei', lead: 'L',
                focus: [{ j: 'fistL', side: 'L', mark: true }, { j: 'fistR', side: 'R', mark: true }] });
      var muEnd = M.stance('musubi', 360, null, { center: true, x: yEnd.pelvis.x, z: yEnd.pelvis.z });
      tl.to(P(muEnd, 'sideOut', 'sideOut'), 0.4, { win: { footL: [0, 0.8] } });
      tl.to(P(muEnd, 'side', 'side'), 0.35, { win: { footR: [0, 0.8] } });
      tl.hold(0.25);
      tl.to(M.bow(muEnd), 0.7);
      tl.hold(0.35);
      tl.to(P(muEnd, 'side', 'side'), 0.6);
      tl.hold(0.5);

      tl.finish();
      tl.embusen = embusen;
      tl.moveCount = n;
      tl.parts = PARTS.map(function (pt) {
        var s0 = null, s1 = null;
        tl.steps.forEach(function (st) {
          if (st.move === pt.from) s0 = st;
          if (st.move === pt.to) s1 = st;
        });
        return { he: pt.he, from: pt.from, to: pt.to, t0: s0.t0, t1: s1.t1 };
      });
      return tl;
    }

    K.first = first; K.turn = turn; K.step = step; K.ageStep = ageStep; K.close = close;
    K.mv = mv; K.done = done; K.focusArm = focusArm; K.focusFoot = focusFoot;
    return K;
  }

  function buildHeian() {
    var K = kit(MOVES, PARTS), tl = K.tl, turn = K.turn, step = K.step, ageStep = K.ageStep;
    K.first();
    /* 2 */ step(2, zk(90, 'R', M.foot(K.cur, 'L'), 'shomen'), 'R', ['reach', 'hikite'], ['hikite', 'punch']);
    /* 3: turn 180 clockwise on the left foot */ turn(3, zk(-90, 'R', M.foot(K.cur, 'L')), 'R', ['guide', 'gedanPrep'], ['hikite', 'gedan']);
    /* 4: hammer fist, right foot drawn back a little */
    (function () {
      var d = K.mv(4); d.focus = K.focusArm('R').concat(K.focusFoot('R'));
      tl.step(d);
      var s4 = shorten(K.cur, 'R', 0.07);
      tl.to(P(s4, 'hikite', 'tettsuiPrep'), 0.3);
      tl.to(P(s4, 'hikite', 'tettsui'), 0.2, { ease: 'snap' });
      tl.hold(0.45);
      K.done(4, s4);
    })();
    /* 5 */ step(5, zk(-90, 'L', M.foot(K.cur, 'R'), 'shomen'), 'L', ['hikite', 'reach'], ['punch', 'hikite']);
    /* 6: turn left onto the centre line */ turn(6, zk(0, 'L', M.foot(K.cur, 'R')), 'L', ['gedanPrep', 'guide'], ['gedan', 'hikite']);
    /* 7-9 */
    ageStep(7, zk(0, 'R', M.foot(K.cur, 'L')), 'R', 'L');
    ageStep(8, zk(0, 'L', M.foot(K.cur, 'R')), 'L', 'R');
    ageStep(9, zk(0, 'R', M.foot(K.cur, 'L')), 'R', 'L');
    /* 10: 270 turn over the left shoulder */ turn(10, zk(270, 'L', M.foot(K.cur, 'R')), 'L', ['gedanPrep', 'guide'], ['gedan', 'hikite'], { dur: 0.7 });
    /* 11 */ step(11, zk(270, 'R', M.foot(K.cur, 'L'), 'shomen'), 'R', ['reach', 'hikite'], ['hikite', 'punch']);
    /* 12 */ turn(12, zk(90, 'R', M.foot(K.cur, 'L')), 'R', ['guide', 'gedanPrep'], ['hikite', 'gedan']);
    /* 13 */ step(13, zk(90, 'L', M.foot(K.cur, 'R'), 'shomen'), 'L', ['hikite', 'reach'], ['punch', 'hikite']);
    /* 14: turn left back onto the centre line */ turn(14, zk(180, 'L', M.foot(K.cur, 'R')), 'L', ['gedanPrep', 'guide'], ['gedan', 'hikite']);
    /* 15-17 */
    step(15, zk(180, 'R', M.foot(K.cur, 'L'), 'shomen'), 'R', ['reach', 'hikite'], ['hikite', 'punch']);
    step(16, zk(180, 'L', M.foot(K.cur, 'R'), 'shomen'), 'L', ['hikite', 'reach'], ['punch', 'hikite'], 0.3);
    step(17, zk(180, 'R', M.foot(K.cur, 'L'), 'shomen'), 'R', ['reach', 'hikite'], ['hikite', 'punch'], 0.85);
    /* 18: 270 turn over the left shoulder into kokutsu dachi; hands open */
    turn(18, kk(450, 'L', M.foot(K.cur, 'R')), 'L', ['shutoPrep', 'shutoGuide'], ['shuto', 'shutoRear'], { dur: 0.75 });
    /* 19: step 45 degrees to the right */ step(19, kk(405, 'R', M.foot(K.cur, 'L')), 'R', ['shutoGuide', 'shutoPrep'], ['shutoRear', 'shuto']);
    /* 20: turn 135 clockwise on the left foot */ turn(20, kk(270, 'R', M.foot(K.cur, 'L')), 'R', ['shutoGuide', 'shutoPrep'], ['shutoRear', 'shuto'], { dur: 0.6 });
    /* 21: step 45 degrees to the left */ step(21, kk(315, 'L', M.foot(K.cur, 'R')), 'L', ['shutoPrep', 'shutoGuide'], ['shuto', 'shutoRear'], 0.6);
    return K.close(false);
  }

  MV.categories.push({ id: 'kata', he: 'קָאטָה', sub: 'טַאיְקְיוֹקוּ שׁוֹדָאן, הֵיאָן שׁוֹדָאן', en: 'Kata' });
  MV.exercises.push(
    { id: 'kata-taikyoku-shodan', cat: 'kata', num: '8א', he: 'טַאיְקְיוֹקוּ שׁוֹדָאן', en: 'Taikyoku Shodan', sub: '20 תְּנוּעוֹת',
      modes: ['inplace'], sides: false, kata: true, travel: true, view: 'diagR', build: buildTaikyoku },
    { id: 'kata-heian-shodan', cat: 'kata', num: '8ב', he: 'הֵיאָן שׁוֹדָאן', en: 'Heian Shodan', sub: '21 תְּנוּעוֹת',
      modes: ['inplace'], sides: false, kata: true, travel: true, view: 'diagR', build: buildHeian }
  );
})(window);
