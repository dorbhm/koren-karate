/* KOREN KARATE — ex-kihon.js
   Category 1, kihon (basics), exercises 01-06 from the coach's sheet:
   01 gedan barai + gyaku zuki        (in place and advancing)
   02 age uke + gyaku zuki            (in place and advancing)
   03 soto uke + gyaku zuki           (in place and advancing)
   04 shuto uke + gyaku zuki          (free stance, then into front stance)
   05 gedan barai + gyaku zuki + mae geri + gyaku zuki + mawatte
   06 yoko geri kekomi from kiba dachi

   Poses are written for the LEFT side, facing +z, in a local frame whose
   yoi stands at the origin; the right side is the mirror image, and
   place() turns and moves a local pose to where the sequence has got to.
   Hands, open or closed, follow motion.js (see the note there). */
(function (global) {
  'use strict';

  var Rig = global.KKRig, M = global.KKMotion, MV = global.KKMoves;
  var D = M.D, HW = M.HW, other = M.other;
  var Y_STAND = M.Y_STAND, Y_STEP = M.Y_STEP;
  var Y_LOW = 0.46;          // asked-for hip height in zenkutsu; the solver lowers the hips until the back leg is straight
  var BACK = -35;            // the back foot turns out
  var Z_HANMI = 0.68, Z_SHOMEN = 0.665;
  var HEAD = { yaw: 0, pitch: 0 };
  function A(kind, s, rel) { return M.arm(kind, s, rel); }

  /* ---------- key poses, left side, local frame ---------- */

  function yoi(z0) {
    return { pelvis: { x: 0, y: Y_STAND, z: z0, yaw: 0 }, chest: { yaw: 0, lean: [0, 0] }, head: HEAD,
      footL: { x: HW, z: z0, yaw: 12, lift: 0 }, footR: { x: -HW, z: z0, yaw: -12, lift: 0 },
      handL: A('yoi', 1), handR: A('yoi', -1) };
  }
  /* The first move out of yoi: the front foot starts forward, both arms prepare. */
  function chamberFromYoi(z0, lead, oth) {
    return { pelvis: { x: -0.022, y: 0.52, z: z0 + 0.055, yaw: -4 }, chest: { yaw: -12, lean: [0, 0.005] }, head: HEAD,
      footL: { x: HW * 0.85, z: z0 + 0.11, yaw: 0, lift: 0.012 }, footR: { x: -HW, z: z0, yaw: -12, lift: 0 },
      handL: A(lead, 1, -12), handR: A(oth, -1, -12) };
  }
  /* Stepping on: the back foot draws in beside the front foot (crescent step). */
  function chamberAdvance(z0, lead, oth) {
    return { pelvis: { x: -0.018, y: Y_STEP, z: z0 - 0.035, yaw: 0 }, chest: { yaw: -8, lean: [0, 0.005] }, head: HEAD,
      footL: { x: 0.04, z: z0 - 0.02, yaw: 0, lift: 0.014 }, footR: { x: -HW, z: z0, yaw: -10, lift: 0 },
      handL: A(lead, 1, -8), handR: A(oth, -1, -8) };
  }
  function stepLand(z0, lead, oth) {
    return { pelvis: { x: 0, y: Y_LOW, z: z0 + 0.6 * D, yaw: -14 }, chest: { yaw: -20, lean: [0, 0] }, head: HEAD,
      footL: { x: HW, z: z0 + D, yaw: 0, lift: 0 }, footR: { x: -HW, z: z0, yaw: BACK, lift: 0 },
      handL: A(lead, 1, -20), handR: A(oth, -1, -20) };
  }
  /* Left zenkutsu dachi; hips half-turned (hanmi) for blocks, square (shomen) for punches. */
  function zenkutsu(z0, hips, left, right) {
    var hanmi = hips === 'hanmi', ch = hanmi ? -45 : 0;
    return { pelvis: { x: 0, y: Y_LOW, z: z0 + (hanmi ? Z_HANMI : Z_SHOMEN) * D, yaw: hanmi ? -35 : 0 },
      chest: { yaw: ch, lean: [0, 0] }, head: HEAD,
      footL: { x: HW, z: z0 + D, yaw: 0, lift: 0 }, footR: { x: -HW, z: z0, yaw: BACK, lift: 0 },
      handL: typeof left === 'string' ? A(left, 1, ch) : left, handR: typeof right === 'string' ? A(right, -1, ch) : right };
  }
  /* Left free stance (jiyu dachi): shorter, back foot turned well out, weight in the middle. */
  function jiyu(z0, left, right) {
    var st = M.stance('jiyu', 0, 'L', { side: 'R', x: -HW, z: z0 });
    return M.pose(st, left, right);
  }

  /* Turn a local pose to world heading yaw and move it to (x, z). */
  function place(p, fr) { return fr && (fr.yaw || fr.x || fr.z) ? Rig.turnPose(p, fr.yaw || 0, fr.x || 0, fr.z || 0) : p; }
  function sideOf(p, side) { return side === 'L' ? p : Rig.mirrorPose(p); }

  /* ---------- shared step texts ---------- */

  var T = {
    yoi:   { key: 'yoi', he: 'עֲמֹד מוּכָן', term: 'יוֹאִי', en: 'Yoi' },
    back:  { key: 'back', he: 'חֲזֹר לָעֲמִידָה', term: 'יָאמֶה', en: 'Yame' },
    step:  { key: 'step', he: 'רֶגֶל {A} קָדִימָה', term: 'זֶנְקוּצוּ דָּאצִ\'י', en: 'Zenkutsu Dachi' },
    punch: { key: 'punch', he: 'אֶגְרוֹף {B} קָדִימָה!', term: 'גְּיַאקוּ זוּקִי', en: 'Gyaku Zuki' }
  };
  function def(base, extra) { var o = {}, k; for (k in base) o[k] = base[k]; for (k in extra) o[k] = extra[k]; return o; }

  /* The blocks: preparation and finish for the leading arm and the other arm. */
  var BLOCKS = {
    gedan: { prep: ['gedanPrep', 'guide'], end: ['gedan', 'hikite'],
             ready: { he: 'אֶגְרוֹף {A} לָאֹזֶן', term: 'הֲכָנָה', en: '' },
             block: { he: 'חֲסֹם לְמַטָּה!', term: 'גֶּדַאן בָּרַאי', en: 'Gedan Barai' } },
    age:   { prep: ['agePrep', 'ageCover'], end: ['ageUke', 'hikite'],
             ready: { he: 'יָדַיִם מִצְטַלְּבוֹת', term: 'הֲכָנָה', en: '' },
             block: { he: 'חֲסֹם לְמַעְלָה!', term: 'אָגֶה אוּקֶה', en: 'Age Uke' } },
    soto:  { prep: ['sotoPrep', 'reach'], end: ['sotoUke', 'hikite'],
             ready: { he: 'אֶגְרוֹף {A} לְיַד הָרֹאשׁ', term: 'הֲכָנָה', en: '' },
             block: { he: 'חֲסֹם פְּנִימָה!', term: 'סוֹטוֹ אוּקֶה', en: 'Soto Uke' } }
  };

  /* One block and gyaku zuki, stepping forward. z0 = where the back foot starts. */
  function blockAndPunch(tl, B, side, z0, fromYoi, fr) {
    var o = other(side);
    function P(p) { return place(sideOf(p, side), fr); }
    var win = {};
    tl.step(def(B.ready, { key: 'ready', lead: side, focus: [{ j: 'fist' + side, side: side }] }));
    if (fromYoi) tl.to(P(chamberFromYoi(z0, B.prep[0], B.prep[1])), 0.42);
    else {
      /* The back foot comes in under the hips before the hips travel. */
      win['foot' + side] = [0, 0.75]; win.pelvis = [0.15, 1]; win.hips = [0.15, 1];
      tl.to(P(chamberAdvance(z0, B.prep[0], B.prep[1])), 0.5, { win: win });
    }
    tl.step(def(T.step, { lead: side, focus: [{ j: 'ankle' + side, side: side, floor: true }] }));
    win = {}; win['foot' + o] = [0, 0.5];          // the standing foot turns out early
    tl.to(P(stepLand(z0, B.prep[0], B.prep[1])), 0.45, { win: win });
    tl.step(def(B.block, { key: 'block', lead: side, focus: [{ j: 'fist' + side, side: side }, { j: 'fist' + o, side: o }] }));
    tl.to(P(zenkutsu(z0, 'hanmi', B.end[0], B.end[1])), 0.2, { ease: 'snap' });
    tl.hold(0.55);
    tl.step(def(T.punch, { lead: side, focus: [{ j: 'fist' + o, side: o }, { j: 'fist' + side, side: side }] }));
    /* The hips lead; the fist arrives as they finish turning. */
    tl.to(P(zenkutsu(z0, 'shomen', 'hikite', 'punch')), 0.2, { ease: 'snap',
      win: { hips: [0, 0.75], pelvis: [0, 0.75], chest: [0, 0.85], handL: [0.12, 1], handR: [0.12, 1] } });
    tl.hold(0.65);
  }

  function buildBlockDrill(B) {
    return function (opt) {
      var tl = new M.Timeline(), z = 0;
      tl.start(yoi(0));
      opt.sides.forEach(function (side) {
        tl.step(def(T.yoi, { lead: side }));
        tl.hold(0.7);
        if (opt.mode === 'advance') {
          var s = side, k;
          for (k = 0; k < 3; k++) { blockAndPunch(tl, B, s, z + k * D, k === 0); s = other(s); }
          z += 2 * D;
        } else blockAndPunch(tl, B, side, z, true);
        tl.step(def(T.back, { lead: side, focus: [{ j: 'ankle' + side, side: side, floor: true }] }));
        tl.to(yoi(z), 0.8);
        tl.hold(0.5);
      });
      return tl.finish();
    };
  }

  /* ---------- 04: shuto uke in free stance, then into zenkutsu with gyaku zuki ---------- */

  function build04(opt) {
    var tl = new M.Timeline();
    tl.start(yoi(0));
    opt.sides.forEach(function (side) {
      var o = other(side), S = function (p) { return sideOf(p, side); };
      tl.step(def(T.yoi, { lead: side }));
      tl.hold(0.7);
      tl.step({ key: 'ready', he: 'יָד {A} פְּתוּחָה לָאֹזֶן', term: 'יָדַיִם פְּתוּחוֹת', en: 'Shuto', lead: side,
                focus: [{ j: 'fist' + side, side: side }, { j: 'fist' + o, side: o }] });
      tl.to(S(chamberFromYoi(0, 'shutoPrep', 'shutoGuide')), 0.45);
      tl.step({ key: 'step', he: 'רֶגֶל {A} קָדִימָה', term: 'עֲמִידָה חָפְשִׁית', en: 'Jiyu Dachi', lead: side,
                focus: [{ j: 'ankle' + side, side: side, floor: true }] });
      var land = jiyu(0, 'shutoPrep', 'shutoGuide');
      land.pelvis.yaw = -14; land.chest.yaw = -22;
      land.handL = A('shutoPrep', 1, -22); land.handR = A('shutoGuide', -1, -22);
      tl.to(S(land), 0.42, { win: { footR: [0, 0.5] } });
      tl.step({ key: 'block', he: 'חֲסֹם בְּיָד פְּתוּחָה!', term: 'שׁוּטוֹ אוּקֶה', en: 'Shuto Uke', lead: side,
                focus: [{ j: 'fist' + side, side: side }, { j: 'fist' + o, side: o }] });
      tl.to(S(jiyu(0, 'shuto', 'shutoRear')), 0.22, { ease: 'snap' });
      tl.hold(0.6);
      /* The front foot slides forward into zenkutsu as the hips drive the
         punch; both hands close into fists on the way. */
      tl.step({ key: 'punch', he: 'רֶגֶל קָדִימָה וְאֶגְרוֹף {B}!', term: 'גְּיַאקוּ זוּקִי', en: 'Zenkutsu Dachi + Gyaku Zuki', lead: side,
                focus: [{ j: 'ankle' + side, side: side, floor: true }, { j: 'fist' + o, side: o }] });
      var w = { hips: [0.2, 0.85], pelvis: [0, 0.8], chest: [0.2, 0.9], handL: [0.25, 1], handR: [0.25, 1] };
      w['foot' + side] = [0, 0.7];
      tl.to(S(zenkutsu(0, 'shomen', 'hikite', 'punch')), 0.3, { ease: 'snap', win: w });
      tl.hold(0.65);
      tl.step(def(T.back, { lead: side, focus: [{ j: 'ankle' + side, side: side, floor: true }] }));
      tl.to(yoi(0), 0.8);
      tl.hold(0.5);
    });
    return tl.finish();
  }

  /* ---------- 05: gedan barai, gyaku zuki, mae geri, gyaku zuki, mawatte ---------- */

  /* Left stance (left foot in front at z0 + D); the right (back) leg kicks.
     Hands stay in a guard while kicking (reference video 1). */
  function kickPose(z0, phase) {
    var zs = z0 + D, out = phase === 'kick';
    return { pelvis: { x: 0.035, y: out ? 0.54 : 0.53, z: zs - (out ? 0.04 : 0.06), yaw: 0 },
      chest: { yaw: 0, lean: [0, out ? -0.03 : -0.01] }, head: HEAD,
      footL: { x: HW, z: zs, yaw: 0, lift: 0 },
      footR: out ? { x: -0.05, z: zs + 0.46, yaw: 0, lift: 0.45, pitch: -25, toes: 55 }     // ball of the foot leads, toes pulled back
                 : { x: -0.05, z: zs + 0.16, yaw: 0, lift: 0.2, pitch: 45, toes: 40 },     // knee high, foot under it, pointed
      handL: A('guardFront', 1), handR: A('guardRear', -1) };
  }
  /* The guard comes up before the kick; the weight moves onto the front
     leg as the kicking foot leaves the floor. */
  function kickReady(z0) {
    return zenkutsu(z0, 'shomen', 'guardFront', 'guardRear');
  }

  function combo05(tl, side, fr, first) {
    var o = other(side);
    function P(p) { return place(sideOf(p, side), fr); }
    /* gedan barai and gyaku zuki (left stance: left foot in front at D) */
    var B = BLOCKS.gedan, win;
    if (first) {
      tl.step(def(B.ready, { key: 'ready', lead: side, focus: [{ j: 'fist' + side, side: side }] }));
      tl.to(P(chamberFromYoi(0, B.prep[0], B.prep[1])), 0.42);
      tl.step(def(T.step, { lead: side, focus: [{ j: 'ankle' + side, side: side, floor: true }] }));
      win = {}; win['foot' + o] = [0, 0.5];
      tl.to(P(stepLand(0, B.prep[0], B.prep[1])), 0.45, { win: win });
      tl.step(def(B.block, { key: 'block', lead: side, focus: [{ j: 'fist' + side, side: side }, { j: 'fist' + o, side: o }] }));
      tl.to(P(zenkutsu(0, 'hanmi', B.end[0], B.end[1])), 0.2, { ease: 'snap' });
      tl.hold(0.5);
    }
    tl.step(def(T.punch, { lead: side, focus: [{ j: 'fist' + o, side: o }, { j: 'fist' + side, side: side }] }));
    tl.to(P(zenkutsu(0, 'shomen', 'hikite', 'punch')), 0.2, { ease: 'snap',
      win: { hips: [0, 0.75], pelvis: [0, 0.75], chest: [0, 0.85], handL: [0.12, 1], handR: [0.12, 1] } });
    tl.hold(0.5);
    /* mae geri with the back leg */
    tl.step({ key: 'knee', he: 'הָרֵם בֶּרֶךְ {B}', term: 'הֲכָנָה לִבְעִיטָה', en: '', lead: side,
              focus: [{ j: 'knee' + o, side: o }] });
    tl.to(P(kickReady(0)), 0.25);
    win = {}; win['foot' + o] = [0.1, 1];
    tl.to(P(kickPose(0, 'chamber')), 0.35, { win: win });
    tl.step({ key: 'kick', he: 'בְּעַט קָדִימָה!', term: 'מָאֶה גֶּרִי', en: 'Mae Geri', lead: side,
              focus: [{ j: 'toe' + o, side: o }] });
    tl.to(P(kickPose(0, 'kick')), 0.2, { ease: 'snap' });
    tl.hold(0.35);
    tl.step({ key: 'fold', he: 'קַפֵּל אֶת הָרֶגֶל', term: 'מָאֶה גֶּרִי', en: '', lead: side, focus: [{ j: 'ankle' + o, side: o }] });
    tl.to(P(kickPose(0, 'chamber')), 0.25);
    /* land forward: the kicking foot becomes the front foot (right stance at z = D) */
    tl.step({ key: 'land', he: 'רֶגֶל {B} לְמַטָּה קָדִימָה', term: 'זֶנְקוּצוּ דָּאצִ\'י', en: 'Zenkutsu Dachi', lead: side,
              focus: [{ j: 'ankle' + o, side: o, floor: true }] });
    var landP = Rig.mirrorPose(zenkutsu(D, 'shomen', 'guardFront', 'guardRear'));
    win = {}; win['foot' + side] = [0, 0.6];
    tl.to(P(landP), 0.35, { win: win });
    tl.step({ key: 'punch2', he: 'אֶגְרוֹף {A} קָדִימָה!', term: 'גְּיַאקוּ זוּקִי', en: 'Gyaku Zuki', lead: side,
              focus: [{ j: 'fist' + side, side: side }, { j: 'fist' + o, side: o }] });
    tl.to(P(Rig.mirrorPose(zenkutsu(D, 'shomen', 'hikite', 'punch'))), 0.2, { ease: 'snap',
      win: { handL: [0.12, 1], handR: [0.12, 1] } });
    tl.hold(0.5);
    /* mawatte: the back foot slides across behind, turn around over the
       leading side's shoulder, finishing with gedan barai the other way.
       In the local frame the right stance stands with its front foot at
       (-HW, 2D); turning 180 degrees about that foot gives the new frame. */
    tl.step({ key: 'turn', he: 'הִסְתּוֹבֵב וַחֲסֹם לְמַטָּה!', term: 'מָוָאטֶה', en: 'Mawatte', lead: side,
              focus: [{ j: 'ankle' + side, side: side, floor: true }, { j: 'fist' + side, side: side }] });
    var nf = { yaw: 180, x: -2 * HW, z: 2 * D };                       // the new local frame, inside this one
    var mid = Rig.turnPose(chamberAdvance(0, 'gedanPrep', 'guide'), 90, -HW + 0.02, 2 * D - 0.2);
    mid.footR = { x: -HW, z: 2 * D, yaw: 90, lift: 0 };
    mid.footL = { x: -HW + 0.06, z: 2 * D - D * 0.55, yaw: 90, lift: 0.016 };
    mid.head = { yaw: 140, pitch: 0 };
    tl.to(P(mid), 0.4, { win: { head: [0, 0.6] } });
    tl.to(P(place(zenkutsu(0, 'hanmi', 'gedan', 'hikite'), nf)), 0.3, { ease: 'snap' });
    tl.hold(0.6);
    return nf;
  }
  /* Compose two frames: g given inside f. */
  function inFrame(f, g) {
    var c = Math.cos((f.yaw || 0) * Rig.DEG), s = Math.sin((f.yaw || 0) * Rig.DEG);
    return { yaw: (f.yaw || 0) + g.yaw, x: g.x * c + g.z * s + (f.x || 0), z: -g.x * s + g.z * c + (f.z || 0) };
  }

  function build05(opt) {
    var tl = new M.Timeline(), fr = { yaw: 0, x: 0, z: 0 };
    tl.start(yoi(0));
    opt.sides.forEach(function (side) {
      tl.step(def(T.yoi, { lead: side }));
      tl.hold(0.7);
      var nf = combo05(tl, side, fr, true);
      /* yame where the turn ended: the front foot comes back beside the
         back foot, which is yoi in the turned frame. The mirror image of a
         frame turns the other way round. */
      var yf = inFrame(fr, side === 'L' ? nf : { yaw: -nf.yaw, x: -nf.x, z: nf.z });
      tl.step(def(T.back, { lead: side, focus: [{ j: 'ankle' + side, side: side, floor: true }] }));
      tl.to(place(yoi(0), yf), 0.8);
      tl.hold(0.5);
      fr = yf;
    });
    return tl.finish();
  }

  /* ---------- 06: yoko geri kekomi from kiba dachi ---------- */

  /* Facing +z, kicking to the right (-x) with the right leg; the mirror
     image kicks to the left. cx = where the middle of kiba dachi is. */
  var KW = M.ST.kiba.wid;
  function kiba(cx, arms) {
    var st = M.stance('kiba', 0, null, { center: true, x: cx, z: 0 });
    var a = arms || ['sideGuard2', 'sideGuard'];
    var p = M.pose(st, a[0], a[1]);
    p.head = { yaw: arms ? 0 : -70, pitch: 0 };
    return p;
  }
  /* Weight on the left leg, right leg up and in, or out in the kick. */
  function sideKick(standX, phase) {
    var out = phase === 'kick', p = {
      pelvis: { x: standX - 0.055 + (out ? 0.03 : 0), y: out ? 0.52 : 0.5, z: -0.01, yaw: out ? 25 : 10 },
      chest: { yaw: out ? 15 : 5, lean: [out ? 0.07 : 0.02, 0] },
      head: { yaw: -80, pitch: 0 },
      footL: { x: standX, z: 0, yaw: out ? 20 : 8, lift: 0 },
      footR: out ? { x: standX - 0.56, z: 0.02, yaw: 0, lift: 0.43, pitch: 8, toes: 25, neutral: 1 }   // edge of the foot leads, toes pulled back
                 : { x: standX - 0.07, z: 0.05, yaw: 0, lift: 0.24, pitch: 35, toes: 20, neutral: 1 },  // foot beside the standing knee
      handL: A('sideGuard2', 1), handR: A('sideGuard', -1) };
    return p;
  }

  function build06(opt) {
    var tl = new M.Timeline(), cx = 0, first = true;
    tl.start(yoi(0));
    tl.step(def(T.yoi, { lead: opt.sides[0] }));
    tl.hold(0.7);
    tl.step({ key: 'kiba', he: 'רַגְלַיִם רְחָבוֹת', term: 'קִיבָּה דָּאצִ\'י', en: 'Kiba Dachi', lead: opt.sides[0],
              focus: [{ j: 'ankleL', side: 'L', floor: true }, { j: 'ankleR', side: 'R', floor: true }] });
    tl.to(kiba(0, ['sideGuard2', 'sideGuard']), 0.6);
    tl.hold(0.4);
    opt.sides.forEach(function (side) {
      /* the local poses kick to the RIGHT; a left kick is their mirror image */
      var M2 = function (p) { return side === 'R' ? p : Rig.mirrorPose(p); }, lx = side === 'R' ? cx : -cx, standX;
      /* in the local (kicking-right) frame the kiba centre is lx */
      if (opt.mode === 'advance') {
        /* cross step: the far foot steps in beside the kicking foot */
        tl.step({ key: 'cross', he: 'רֶגֶל {B} לְיַד רֶגֶל {A}', term: 'צַעַד צַד', en: 'Yori Ashi', lead: side,
                  focus: [{ j: 'ankle' + other(side), side: other(side), floor: true }] });
        standX = lx - KW / 2 + 0.13;
        var cross = kiba(lx);
        cross.footL = { x: standX, z: 0, yaw: 8, lift: 0 };
        cross.pelvis.x = standX - 0.085; cross.pelvis.y = 0.48;
        tl.to(M2(cross), 0.45, { win: { footL: [0, 0.8] } });
      } else {
        standX = lx + KW / 2;
        var shift = kiba(lx);
        shift.pelvis.x = lx + 0.03; shift.pelvis.y = 0.46;
        tl.to(M2(shift), 0.25);
      }
      tl.step({ key: 'knee', he: 'הָרֵם בֶּרֶךְ {A}', term: 'הֲכָנָה לִבְעִיטָה', en: '', lead: side, focus: [{ j: 'knee' + side, side: side }] });
      tl.to(M2(sideKick(standX, 'chamber')), 0.35);
      tl.step({ key: 'kick', he: 'בְּעַט לַצַּד!', term: 'יוֹקוֹ גֶּרִי קֶקוֹמִי', en: 'Yoko Geri Kekomi', lead: side,
                focus: [{ j: 'heel' + side, side: side }] });
      tl.to(M2(sideKick(standX, 'kick')), 0.22, { ease: 'snap' });
      tl.hold(0.4);
      tl.step({ key: 'fold', he: 'קַפֵּל אֶת הָרֶגֶל', term: 'יוֹקוֹ גֶּרִי קֶקוֹמִי', en: '', lead: side, focus: [{ j: 'ankle' + side, side: side }] });
      tl.to(M2(sideKick(standX, 'chamber')), 0.25);
      tl.step({ key: 'land', he: 'חֲזֹר לַעֲמִידַת פָּרָשׁ', term: 'קִיבָּה דָּאצִ\'י', en: 'Kiba Dachi', lead: side,
                focus: [{ j: 'ankle' + side, side: side, floor: true }] });
      var nc = standX - KW / 2;                     // new kiba centre, local
      tl.to(M2(kiba(nc)), 0.35);
      tl.hold(0.45);
      cx = side === 'R' ? nc : -nc;
      first = false;
    });
    tl.step(def(T.back, { lead: opt.sides[opt.sides.length - 1] }));
    var end = yoi(0); end = Rig.turnPose(end, 0, cx, 0);
    tl.to(end, 0.7);
    tl.hold(0.5);
    return tl.finish();
  }

  /* ---------- register ---------- */

  MV.categories.push({ id: 'kihon', he: 'קִיהוֹן', sub: 'תַּרְגִּילֵי יְסוֹד', en: 'Kihon' });
  MV.exercises.push(
    { id: 'kihon-01', cat: 'kihon', num: '01', he: 'גֶּדַאן בָּרַאי + גְּיַאקוּ זוּקִי', en: 'Gedan Barai + Gyaku Zuki',
      modes: ['inplace', 'advance'], sides: true, build: buildBlockDrill(BLOCKS.gedan) },
    { id: 'kihon-02', cat: 'kihon', num: '02', he: 'אָגֶה אוּקֶה + גְּיַאקוּ זוּקִי', en: 'Age Uke + Gyaku Zuki',
      modes: ['inplace', 'advance'], sides: true, build: buildBlockDrill(BLOCKS.age) },
    { id: 'kihon-03', cat: 'kihon', num: '03', he: 'סוֹטוֹ אוּקֶה + גְּיַאקוּ זוּקִי', en: 'Soto Uke + Gyaku Zuki',
      modes: ['inplace', 'advance'], sides: true, build: buildBlockDrill(BLOCKS.soto) },
    { id: 'kihon-04', cat: 'kihon', num: '04', he: 'שׁוּטוֹ אוּקֶה + גְּיַאקוּ זוּקִי', en: 'Shuto Uke + Gyaku Zuki',
      note: 'מֵעֲמִידָה חָפְשִׁית לַעֲמִידָה קִדְמִית', modes: ['inplace'], sides: true, build: build04 },
    { id: 'kihon-05', cat: 'kihon', num: '05', he: 'גֶּדַאן בָּרַאי, גְּיַאקוּ זוּקִי, מָאֶה גֶּרִי, גְּיַאקוּ זוּקִי, מָוָאטֶה',
      en: 'Gedan Barai + Gyaku Zuki + Mae Geri + Gyaku Zuki + Mawatte', modes: ['inplace'], sides: true, travel: true, build: build05 },
    { id: 'kihon-06', cat: 'kihon', num: '06', he: 'יוֹקוֹ גֶּרִי קֶקוֹמִי', en: 'Yoko Geri Kekomi', note: 'מֵעֲמִידַת פָּרָשׁ',
      modes: ['inplace', 'advance'], modeNames: { inplace: 'בַּמָּקוֹם', advance: 'עִם צַעַד' }, sides: true, sideNames: { L: 'לִשְׂמֹאל', R: 'לְיָמִין' },
      travel: true, view: 'front', build: build06 }
  );
})(window);
