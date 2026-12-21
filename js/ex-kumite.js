/* KOREN KARATE — ex-kumite.js
   Category 4, sanbon kumite (11 and 12 on the coach's sheet): three-step
   sparring, practised at home WITHOUT CONTACT.
   11 attacker: oi zuki jodan, oi zuki chudan, mae geri chudan
   12 defender: age uke, soto uke, gedan barai, and gyaku zuki straight
      after the last attack.
   The sheet: the test exercises start from yoi and from the attacking
   stance, zenkutsu.

   One set = the attacker steps back into left zenkutsu with gedan barai,
   then attacks three times stepping forward (right, left, right); the
   defender steps back each time and blocks with the arm on the side of
   the front leg, then counters with gyaku zuki (kiai) and both return to
   yoi. The two figures share one timeline, so they always match. The
   distance keeps every attack about a fist short of the partner.

   Koren is the defender; the attacker is a training partner (lighter
   hair, a red tag). Both start and end with the bow (rei): heels
   together, open hands on the thighs; at yoi the open hands cross and
   close into fists. */
(function (global) {
  'use strict';

  var Rig = global.KKRig, M = global.KKMotion, MV = global.KKMoves;
  var D = M.D, other = M.other;
  var GAP = 0.86;                      // yoi to yoi, ankle line to ankle line

  function zk(h, front, anchor, hips) { return M.stance('zenkutsu', h, front, anchor, hips || 'hanmi'); }
  function P(st, L, R, o) { return M.pose(st, L, R, o); }

  /* Two timelines built in step: every step and every segment the same length. */
  function Duo() { this.a = new M.Timeline(); this.d = new M.Timeline(); }
  Duo.prototype.start = function (pa, pd) { this.a.start(pa); this.d.start(pd); };
  Duo.prototype.step = function (att, dfn) { this.a.step(att); this.d.step(dfn); };
  Duo.prototype.to = function (pa, pd, dur, oa, od) { this.a.to(pa, dur, oa); this.d.to(pd, dur, od); };
  Duo.prototype.hold = function (dur) { this.a.hold(dur); this.d.hold(dur); };

  var SETS = {
    jodan: { att: { he: 'צְעַד וְאֶגְרוֹף לָרֹאשׁ', term: 'אוֹי זוּקִי ג\'וֹדַאן', en: 'Oi Zuki Jodan', arm: 'jodan' },
             def: { he: 'צְעַד אֲחוֹרָה וַחֲסֹם לְמַעְלָה', term: 'אָגֶה אוּקֶה', en: 'Age Uke', prep: ['agePrep', 'ageCover'], end: 'ageUke' } },
    chudan: { att: { he: 'צְעַד וְאֶגְרוֹף לַבֶּטֶן', term: 'אוֹי זוּקִי צ\'וּדַאן', en: 'Oi Zuki Chudan', arm: 'punch' },
              def: { he: 'צְעַד אֲחוֹרָה וַחֲסֹם פְּנִימָה', term: 'סוֹטוֹ אוּקֶה', en: 'Soto Uke', prep: ['sotoPrep', 'reach'], end: 'sotoUke' } },
    geri:  { att: { he: 'בְּעִיטָה קָדִימָה לַבֶּטֶן', term: 'מָאֶה גֶּרִי צ\'וּדַאן', en: 'Mae Geri Chudan', kick: true },
             def: { he: 'צְעַד אֲחוֹרָה וַחֲסֹם לְמַטָּה', term: 'גֶּדַאן בָּרַאי', en: 'Gedan Barai', prep: ['gedanPrep', 'guide'], end: 'gedan' } }
  };

  /* Hands for a pair (left, right) where `lead` takes technique `t` and the other `o`. */
  function hands(lead, t, o) { return lead === 'L' ? [t, o] : [o, t]; }

  function build(opt) {
    var set = SETS[opt.set || 'jodan'], duo = new Duo();
    /* the defender (Koren) faces +z from the origin; the attacker faces him */
    var dY = M.stance('hachiji', 0, null, { center: true, x: 0, z: 0 });
    var aY = M.stance('hachiji', 180, null, { center: true, x: 0, z: GAP });
    var dM = M.stance('musubi', 0, null, { center: true, x: 0, z: 0 });
    var aM = M.stance('musubi', 180, null, { center: true, x: 0, z: GAP });
    /* the bow to each other, then yoi */
    duo.start(P(aM, 'side', 'side'), P(dM, 'side', 'side'));
    var rei = { key: 'rei', he: 'קִידָה', term: 'רֵי', en: 'Rei', lead: 'L' };
    duo.step(rei, rei);
    duo.hold(0.4);
    duo.to(M.bow(aM), M.bow(dM), 0.7);
    duo.hold(0.35);
    duo.to(P(aM, 'side', 'side'), P(dM, 'side', 'side'), 0.6);
    duo.hold(0.25);
    duo.step({ key: 'yoi', he: 'עֲמֹד מוּכָן', term: 'יוֹאִי', en: 'Yoi', lead: 'L' },
             { key: 'yoi', he: 'עֲמֹד מוּכָן', term: 'יוֹאִי', en: 'Yoi', lead: 'L' });
    duo.to(P(M.halfOpen(aM, aY), 'cross', 'cross'), P(M.halfOpen(dM, dY), 'cross', 'cross'), 0.55, { win: { footL: [0, 0.8] } }, { win: { footL: [0, 0.8] } });
    duo.to(P(aY, 'yoi', 'yoi'), P(dY, 'yoi', 'yoi'), 0.5, { win: { footR: [0, 0.8] } }, { win: { footR: [0, 0.8] } });
    duo.hold(0.8);

    /* the attacker steps back with the right foot: left zenkutsu, gedan barai */
    var aSt = zk(180, 'L', M.foot(aY, 'L')), dSt = dY;
    duo.step({ key: 'kamae', he: 'רֶגֶל יָמִין אֲחוֹרָה, חֲסֹם לְמַטָּה', term: 'גֶּדַאן בָּרַאי', en: 'Gedan Barai Kamae', lead: 'L',
               focus: [{ j: 'fistL', side: 'L' }] },
             { key: 'kamae', he: 'הַשֻּׁתָּף מִתְכּוֹנֵן, אַתָּה עוֹמֵד מוּכָן', term: 'יוֹאִי', en: 'Yoi', lead: 'L' });
    var prepA = P(M.passing(aY, aSt, 'R', 0.5), 'gedanPrep', 'guide');
    duo.to(prepA, P(dSt, 'yoi', 'yoi'), 0.45);
    duo.to(P(aSt, 'gedan', 'hikite'), P(dSt, 'yoi', 'yoi'), 0.25, { ease: 'snap' });
    duo.hold(0.7);

    var aSide = 'R', dBack = 'R';
    for (var k = 0; k < 3; k++) {
      var aNext = zk(180, aSide, M.foot(aSt, other(aSide)), 'shomen');
      var dFront = other(dBack);                              // the foot that stays becomes the front foot
      var dNext = zk(0, dFront, M.foot(dSt, dFront));
      var stepA = { key: 'att' + k, he: set.att.he, term: set.att.term, en: set.att.en, lead: aSide,
                    focus: set.att.kick ? [{ j: 'toe' + aSide, side: aSide }] : [{ j: 'fist' + aSide, side: aSide }] };
      var stepD = { key: 'def' + k, he: set.def.he, term: set.def.term, en: set.def.en, lead: dFront,
                    focus: [{ j: 'fist' + dFront, side: dFront }, { j: 'ankle' + dBack, side: dBack, floor: true }] };
      duo.step(stepA, stepD);
      var dPassing = M.passing(dSt, dNext, dBack, 0.5);
      var dPrep = hands(dFront, set.def.prep[0], set.def.prep[1]);
      var dEnd = hands(dFront, set.def.end, 'hikite');
      if (!set.att.kick) {
        var aPrep = hands(aSide, 'hikite', 'reach'), aEnd = hands(aSide, set.att.arm, 'hikite');
        var wa = { pelvis: [0.15, 1], hips: [0.15, 1] }; wa['foot' + aSide] = [0, 0.8];
        var wd = { pelvis: [0, 0.8] }; wd['foot' + dBack] = [0, 0.7];
        duo.to(P(M.passing(aSt, aNext, aSide, 0.5), aPrep[0], aPrep[1]), P(dPassing, dPrep[0], dPrep[1]), 0.36, { win: wa }, { win: wd });
        var wa2 = {}; wa2['foot' + other(aSide)] = [0, 0.5];
        duo.to(P(aNext, aEnd[0], aEnd[1]), P(dNext, dEnd[0], dEnd[1]), 0.24, { ease: 'snap', win: wa2 }, { ease: 'snap' });
        duo.hold(0.6);
      } else {
        /* mae geri with the back leg, guard up, landing forward */
        var stand = other(aSide), sf = aSt.feet[stand], f = Rig.fwd(180), l = Rig.left(180), sg = M.sgnOf(aSide);
        var guard = hands(stand, 'guardFront', 'guardRear');
        function kick(phase) {
          var out = phase === 'kick';
          var p = P(aSt, guard[0], guard[1], { hips: 180, chest: 180 });
          p.pelvis = { x: sf.x - l[0] * 0.06 * M.sgnOf(stand), y: out ? 0.54 : 0.53, z: sf.z - f[2] * (out ? 0.04 : 0.06), yaw: 180 };
          p.chest.lean = [0, 0];
          var kx = sf.x - l[0] * 0.145 * M.sgnOf(stand), kz = sf.z + f[2] * (out ? 0.46 : 0.16);
          p['foot' + aSide] = out ? { x: kx, z: kz, yaw: 180, lift: 0.45, pitch: -25, toes: 55, roll: 0 }
                                  : { x: kx, z: kz, yaw: 180, lift: 0.2, pitch: 45, toes: 40, roll: 0 };
          p['foot' + stand].yaw = 180;
          return p;
        }
        var wd2 = { pelvis: [0, 0.8] }; wd2['foot' + dBack] = [0, 0.7];
        var wk = {}; wk['foot' + aSide] = [0.15, 1];
        duo.to(kick('chamber'), P(dPassing, dPrep[0], dPrep[1]), 0.4, { win: wk }, { win: wd2 });
        duo.to(kick('kick'), P(dNext, dEnd[0], dEnd[1]), 0.2, { ease: 'snap' }, { ease: 'snap' });
        duo.hold(0.3);
        duo.to(kick('chamber'), P(dNext, dEnd[0], dEnd[1]), 0.22);
        var land = hands(aSide, 'guardFront', 'guardRear');
        var wl = {}; wl['foot' + stand] = [0, 0.5]; wl['foot' + aSide] = [0, 0.7];
        duo.to(P(aNext, land[0], land[1]), P(dNext, dEnd[0], dEnd[1]), 0.3, { win: wl });
        duo.hold(0.3);
      }
      aSt = aNext; dSt = dNext;
      aSide = other(aSide); dBack = other(dBack);
    }

    /* the counter: gyaku zuki with the back hand, kiai */
    var dc = dSt.front, dPunch = other(dc), dFin = zk(0, dc, M.foot(dSt, dc), 'shomen');
    var aHold = P(aSt, hands(aSt.front, set.att.kick ? 'guardFront' : set.att.arm, set.att.kick ? 'guardRear' : 'hikite')[0],
                       hands(aSt.front, set.att.kick ? 'guardFront' : set.att.arm, set.att.kick ? 'guardRear' : 'hikite')[1]);
    duo.step({ key: 'stay', he: 'עֲמֹד בְּלִי לָזוּז', term: 'זַנְשִׁין', en: 'Zanshin', lead: aSt.front },
             { key: 'counter', he: 'אֶגְרוֹף נֶגֶד!', term: 'גְּיַאקוּ זוּקִי', en: 'Gyaku Zuki', lead: dPunch, kiai: true,
               focus: [{ j: 'fist' + dPunch, side: dPunch }] });
    var dh = hands(dPunch, 'punch', 'hikite');
    duo.to(aHold, P(dFin, dh[0], dh[1]), 0.22, null, { ease: 'snap',
      win: { hips: [0, 0.75], pelvis: [0, 0.75], chest: [0, 0.85], handL: [0.12, 1], handR: [0.12, 1] } });
    duo.hold(0.9);

    /* both back to yoi: each front foot comes back beside the other */
    duo.step({ key: 'yame', he: 'חֲזֹר לָעֲמִידָה', term: 'יָאמֶה', en: 'Yame', lead: 'L' },
             { key: 'yame', he: 'חֲזֹר לָעֲמִידָה', term: 'יָאמֶה', en: 'Yame', lead: 'L' });
    var aEndY = M.stance('hachiji', 180, null, M.foot(aSt, other(aSt.front)));
    var dEndY = M.stance('hachiji', 0, null, M.foot(dSt, other(dSt.front)));
    duo.to(P(aEndY, 'yoi', 'yoi'), P(dEndY, 'yoi', 'yoi'), 0.8);
    duo.hold(0.6);
    /* heels together, open hands, and the bow */
    var rei2 = { key: 'rei2', he: 'קִידָה', term: 'רֵי', en: 'Rei', lead: 'L' };
    duo.step(rei2, rei2);
    var aEndM = M.stance('musubi', 180, null, { center: true, x: aEndY.pelvis.x, z: aEndY.pelvis.z });
    var dEndM = M.stance('musubi', 0, null, { center: true, x: dEndY.pelvis.x, z: dEndY.pelvis.z });
    var w1 = { win: { footL: [0, 0.8] } }, w2 = { win: { footR: [0, 0.8] } };
    duo.to(P(aEndM, 'sideOut', 'sideOut'), P(dEndM, 'sideOut', 'sideOut'), 0.4, w1, w1);
    duo.to(P(aEndM, 'side', 'side'), P(dEndM, 'side', 'side'), 0.35, w2, w2);
    duo.hold(0.25);
    duo.to(M.bow(aEndM), M.bow(dEndM), 0.7);
    duo.hold(0.35);
    duo.to(P(aEndM, 'side', 'side'), P(dEndM, 'side', 'side'), 0.6);
    duo.hold(0.5);

    duo.a.finish(); duo.d.finish();
    /* the defender's timeline leads; the attacker rides along */
    var tl = duo.d;
    tl.partner = duo.a;
    return tl;
  }

  /* Each attack with its block is its own exercise (the coach: every
     defence gets the full three-step drill, not only age uke). */
  MV.categories.push({ id: 'kumite', he: 'סַנְבּוֹן קוּמִיטֶה', sub: 'ג\'וֹדַאן, צ\'וּדַאן, מָאֶה גֶּרִי', en: 'Sanbon Kumite' });
  [['jodan', 'א', 'ג\'וֹדַאן', 'Jodan'], ['chudan', 'ב', 'צ\'וּדַאן', 'Chudan'], ['geri', 'ג', 'מָאֶה גֶּרִי', 'Mae Geri']].forEach(function (q) {
    var set = SETS[q[0]];
    MV.exercises.push({
      id: 'kumite-' + q[0], cat: 'kumite', num: '11-12' + q[1], he: 'סַנְבּוֹן ' + q[2], en: 'Sanbon Kumite ' + q[3],
      sub: 'הַתְקָפָה: ' + set.att.term + ' · הֲגַנָּה: ' + set.def.term,
      modes: ['inplace'], sides: false, kumite: true, travel: true, view: 'right',
      build: function (opt) { return build({ mode: opt.mode, sides: opt.sides, set: q[0] }); }
    });
  });
})(window);
