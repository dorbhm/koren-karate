/* KOREN KARATE — ex-stances.js
   Category 2, stances (07 on the coach's sheet): zenkutsu dachi,
   kokutsu dachi and kiba dachi, each on its own. The coach's note:
   "emphasis on pressing the knees outwards".

   Fists rest on the hips (hikite) so the legs and hips can be seen.
   After stepping in, the child holds the stance while each short step
   points at one thing: the knees, the feet, the weight. The app draws
   those aids: weight on each foot, which way each foot and knee points,
   and where the hips are over the floor.

   Stance measurements (motion.js, for a six-year-old):
   - zenkutsu: front ankle 52 cm ahead, hip width apart; front foot straight,
     back foot turned out 35 degrees, heel down; back leg straight, front
     knee over the ball of the foot; about two thirds of the weight in front.
   - kokutsu: 44 cm long, heels on one line, front foot straight, back foot
     at a right angle; back knee bent well out over the back toes, front
     knee a little bent; about 70% of the weight on the back leg
     (themartialway.com.au: 66-70%); hips turned well to the side.
   - kiba: feet about two shoulder widths apart, parallel, toes forward;
     knees bent towards the big toes and pushed out (shotokai.jp); weight
     in the middle.

   Two ways to practise each stance:
   - walking (the default): zenkutsu and kokutsu two steps forward and two
     steps back, the back foot passing close beside the front foot;
     kiba dachi two steps to the side and two back, the trailing foot first
     closing in beside the leading foot, then the leading foot stepping out.
   - in place: step in, hold, and look at one thing at a time. */
(function (global) {
  'use strict';

  var Rig = global.KKRig, M = global.KKMotion, MV = global.KKMoves;
  var HW = M.HW, other = M.other;

  function yoiStance() { return M.stance('hachiji', 0, null, { center: true, x: 0, z: 0 }); }

  /* the stance itself, for the left side (left foot leads); the right side is the mirror image */
  function stanceFor(type) {
    var y = yoiStance();
    if (type === 'kiba') return M.stance('kiba', 0, null, { side: 'R', x: -HW, z: 0 });
    if (type === 'kokutsu') return M.stance('kokutsu', 0, 'L', M.foot(y, 'R'));
    return M.stance('zenkutsu', 0, 'L', M.foot(y, 'R'), 'shomen');
  }

  var TIPS = {
    zenkutsu: [
      { key: 'knee', he: 'בֶּרֶךְ קִדְמִית מֵעַל הָאֶצְבָּעוֹת', term: 'בֶּרֶךְ כְּפוּפָה', focus: function (a, b) { return [{ j: 'knee' + a, side: a, mark: true }]; } },
      { key: 'backleg', he: 'רֶגֶל אֲחוֹרִית יְשָׁרָה, עָקֵב לְמַטָּה', term: 'רֶגֶל יְשָׁרָה', focus: function (a, b) { return [{ j: 'knee' + b, side: b, mark: true }, { j: 'heel' + b, side: b, mark: true }]; } },
      { key: 'weight', he: 'רֹב הַמִּשְׁקָל קָדִימָה', term: 'מִשְׁקָל', weight: true, focus: function () { return []; } }
    ],
    kokutsu: [
      { key: 'knee', he: 'בֶּרֶךְ אֲחוֹרִית כְּפוּפָה הַחוּצָה', term: 'בֶּרֶךְ כְּפוּפָה', focus: function (a, b) { return [{ j: 'knee' + b, side: b, mark: true }]; } },
      { key: 'feet', he: 'כַּפּוֹת רַגְלַיִם כְּמוֹ הָאוֹת L', term: 'כַּפּוֹת רַגְלַיִם', focus: function (a, b) { return [{ j: 'ankle' + a, side: a, mark: true }, { j: 'ankle' + b, side: b, mark: true }]; } },
      { key: 'weight', he: 'רֹב הַמִּשְׁקָל אֲחוֹרָה', term: 'מִשְׁקָל', weight: true, focus: function () { return []; } }
    ],
    kiba: [
      { key: 'knee', he: 'בִּרְכַּיִם הַחוּצָה!', term: 'בִּרְכַּיִם', focus: function () { return [{ j: 'kneeL', side: 'L', mark: true }, { j: 'kneeR', side: 'R', mark: true }]; } },
      { key: 'feet', he: 'כַּפּוֹת רַגְלַיִם יְשָׁרוֹת קָדִימָה', term: 'כַּפּוֹת רַגְלַיִם', focus: function () { return [{ j: 'ankleL', side: 'L', mark: true }, { j: 'ankleR', side: 'R', mark: true }]; } },
      { key: 'weight', he: 'מִשְׁקָל בָּאֶמְצַע', term: 'מִשְׁקָל', weight: true, focus: function () { return []; } }
    ]
  };
  var NAMES = {
    zenkutsu: { term: 'זֶנְקוּצוּ דָּאצִ\'י', en: 'Zenkutsu Dachi', step: 'רֶגֶל {A} קָדִימָה' },
    kokutsu:  { term: 'קוֹקוּצוּ דָּאצִ\'י', en: 'Kokutsu Dachi', step: 'רֶגֶל {A} קָדִימָה, מִשְׁקָל אֲחוֹרָה' },
    kiba:     { term: 'קִיבָּה דָּאצִ\'י', en: 'Kiba Dachi', step: 'רֶגֶל {A} לַצַּד' }
  };

  /* Walking in the stance. The poses are built for the left side (left
     foot first, or to the left first for kiba) and mirrored for the right. */
  function buildMove(type, opt) {
    var tl = new M.Timeline(), y0 = M.pose(yoiStance(), 'yoi', 'yoi'), N = NAMES[type];
    tl.start(y0);
    opt.sides.forEach(function (side) {
      var S = function (p) { return side === 'L' ? p : Rig.mirrorPose(p); };
      var real = function (sd) { return side === 'L' ? sd : other(sd); };   // local side -> the child's side
      function hk(st) { return M.pose(st, 'hikite', 'hikite'); }
      tl.step({ key: 'yoi', he: 'עֲמֹד מוּכָן', term: 'יוֹאִי', en: 'Yoi', lead: side });
      tl.hold(0.5);
      tl.step({ key: 'in', he: N.step, term: N.term, en: N.en, lead: side, focus: [{ j: 'ankle' + side, side: side, floor: true }] });
      var win = {}; win['foot' + side] = [0.05, 1]; win['foot' + other(side)] = [0, 0.6];
      var cur = stanceFor(type);
      tl.to(S(hk(cur)), 0.9, { win: win });
      tl.hold(0.5);
      var w;
      if (type === 'kiba') {
        var KW = M.ST.kiba.wid, cx = cur.pelvis.x;
        var kibaAt = function (x) { return hk(M.stance('kiba', 0, null, { center: true, x: x, z: 0 })); };
        /* local frame: +x is the child's left; two steps that way, two back */
        [1, 1, -1, -1].forEach(function (dir) {
          var lead = dir > 0 ? 'L' : 'R', trail = other(lead);
          var xLead = cx + dir * KW / 2, xTrail = xLead - dir * 0.13;
          tl.step({ key: 'close' + lead, he: 'רֶגֶל {A} לְיַד רֶגֶל {B}', term: N.term, en: N.en, lead: real(trail),
                    focus: [{ j: 'ankle' + real(trail), side: real(trail), floor: true }] });
          var g = kibaAt(cx);
          g['foot' + trail] = { x: xTrail, z: 0, yaw: 0, lift: 0, pitch: 0, toes: 0, roll: 0, neutral: 0 };
          g.pelvis.x = (xLead + xTrail) / 2; g.pelvis.y = 0.48;
          w = { pelvis: [0, 0.75], hips: [0, 0.75] }; w['foot' + real(trail)] = [0.15, 1];
          tl.to(S(g), 0.5, { win: w });
          tl.hold(0.15);
          tl.step({ key: 'out' + lead, he: 'רֶגֶל {A} לַצַּד', term: N.term, en: N.en, lead: real(lead),
                    focus: [{ j: 'ankle' + real(lead), side: real(lead), floor: true }] });
          cx = xTrail + dir * KW / 2;
          w = { pelvis: [0.15, 1], hips: [0.15, 1] }; w['foot' + real(lead)] = [0, 0.85];
          tl.to(S(kibaAt(cx)), 0.5, { win: w });
          tl.hold(0.45);
        });
      } else {
        /* forward with the back foot, forward again, then back twice */
        [['fwd', 'R'], ['fwd', 'L'], ['back', 'L'], ['back', 'R']].forEach(function (q) {
          var fwd = q[0] === 'fwd', moving = q[1], standing = other(moving);
          var next = M.stance(type, 0, fwd ? moving : standing, M.foot(cur, standing), 'shomen');
          tl.step({ key: q[0] + moving, he: fwd ? 'רֶגֶל {A} קָדִימָה' : 'רֶגֶל {A} אֲחוֹרָה', term: N.term, en: N.en, lead: real(moving),
                    focus: [{ j: 'ankle' + real(moving), side: real(moving), floor: true }] });
          w = { pelvis: [0.15, 1], hips: [0.15, 1] }; w['foot' + real(moving)] = [0, 0.85];
          tl.to(S(hk(M.passing(cur, next, moving, 0.5))), 0.45, { win: w });
          w = {}; w['foot' + real(standing)] = [0, 0.6];
          tl.to(S(hk(next)), 0.45, { win: w });
          tl.hold(0.5);
          cur = next;
        });
      }
      tl.step({ key: 'back', he: 'חֲזֹר לָעֲמִידָה', term: 'יָאמֶה', en: 'Yame', lead: side, focus: [{ j: 'ankle' + side, side: side, floor: true }] });
      tl.to(y0, 0.8);
      tl.hold(0.4);
    });
    return tl.finish();
  }

  function build(type) {
    return function (opt) {
      if (opt.mode === 'move') return buildMove(type, opt);
      var tl = new M.Timeline(), y = M.pose(yoiStance(), 'yoi', 'yoi');
      tl.start(y);
      opt.sides.forEach(function (side) {
        var a = side, b = other(side), N = NAMES[type];
        var S = function (p) { return side === 'L' ? p : Rig.mirrorPose(p); };
        var st = stanceFor(type), stand = S(M.pose(st, 'hikite', 'hikite'));
        tl.step({ key: 'yoi', he: 'עֲמֹד מוּכָן', term: 'יוֹאִי', en: 'Yoi', lead: side });
        tl.hold(0.6);
        tl.step({ key: 'in', he: N.step, term: N.term, en: N.en, lead: side,
                  focus: [{ j: 'ankle' + (type === 'kiba' ? a : a), side: a, floor: true }] });
        var win = {}; win['foot' + a] = [0.05, 1]; win['foot' + b] = [0, 0.6];
        tl.to(stand, 0.9, { win: win });
        tl.hold(0.4);
        TIPS[type].forEach(function (tip) {
          tl.step({ key: tip.key, he: tip.he, term: tip.term, en: N.en, lead: side, hold: true, weight: !!tip.weight,
                    focus: tip.focus(a, b) });
          tl.hold(1.8);
        });
        tl.step({ key: 'back', he: 'חֲזֹר לָעֲמִידָה', term: 'יָאמֶה', en: 'Yame', lead: side,
                  focus: [{ j: 'ankle' + a, side: a, floor: true }] });
        tl.to(y, 0.8);
        tl.hold(0.4);
      });
      return tl.finish();
    };
  }

  MV.categories.push({ id: 'dachi', he: 'עֲמִידוֹת', sub: 'זֶנְקוּצוּ, קוֹקוּצוּ, קִיבָּה', en: 'Dachi' });
  MV.exercises.push(
    { id: 'dachi-zenkutsu', cat: 'dachi', num: '7א', he: 'זֶנְקוּצוּ דָּאצִ\'י', en: 'Zenkutsu Dachi', sub: 'עֲמִידָה קִדְמִית: קָדִימָה וַאֲחוֹרָה',
      modes: ['move', 'inplace'], modeNames: { move: 'קָדִימָה וַאֲחוֹרָה', inplace: 'בַּמָּקוֹם' },
      sides: true, info: true, view: 'right', build: build('zenkutsu') },
    { id: 'dachi-kokutsu', cat: 'dachi', num: '7ב', he: 'קוֹקוּצוּ דָּאצִ\'י', en: 'Kokutsu Dachi', sub: 'עֲמִידָה אֲחוֹרִית: קָדִימָה וַאֲחוֹרָה',
      modes: ['move', 'inplace'], modeNames: { move: 'קָדִימָה וַאֲחוֹרָה', inplace: 'בַּמָּקוֹם' },
      sides: true, info: true, view: 'diagR', build: build('kokutsu') },
    { id: 'dachi-kiba', cat: 'dachi', num: '7ג', he: 'קִיבָּה דָּאצִ\'י', en: 'Kiba Dachi', sub: 'עֲמִידַת פָּרָשׁ: יָמִינָה וּשְׂמֹאלָה',
      modes: ['move', 'inplace'], modeNames: { move: 'יָמִינָה וּשְׂמֹאלָה', inplace: 'בַּמָּקוֹם' },
      sides: true, sideNames: { L: 'שְׂמֹאלָה', R: 'יָמִינָה' }, info: true, view: 'front', build: build('kiba') }
  );
})(window);
