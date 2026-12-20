/* KOREN KARATE — motion.js
   The shared motion library: timeline, stances, hand techniques and a pose
   composer. The exercise files (ex-*.js) are written with these pieces.
   Nothing here knows about drawing, so the same data serves 2D and 3D.

   Sources (see each exercise file for the details it uses):
   - The coach's test sheet: which exercises are required.
   - Reference video 1 (xrSDQzmaovE, Shotokan Karate Online, 7th kyu basics),
     studied frame by frame: gedan barai, age uke, soto uke, shuto uke in
     kokutsu dachi, mae geri, yoko geri kekomi from kiba dachi.
   - Reference video 2 (u-iP1nBHR_s, Heian Shodan), studied frame by frame.
   - Written: themartialway.com.au (Heian Shodan, kokutsu dachi),
     shotokankarateonline.com (Heian Shodan), shotokai.jp (fundamentals).

   OPEN OR CLOSED HANDS (grip 0 = open knife hand, 1 = fist):
   - Closed: yoi, hikite, gedan barai, every punch, age uke and soto uke in
     kihon, tettsui (hammer fist), the guard while kicking.
   - Open: shuto uke, both hands, all the way through: the blocking hand
     opens at the opposite ear, the other hand reaches forward open, palm
     down, and finishes open, palm up, in front of the solar plexus.
   - Open in Heian Shodan only: before each age uke (moves 7-9) the other
     hand opens in front of the forehead, palm out, and closes as it pulls
     back to the hip.
   - Open in the bow (rei) that starts and ends the kata and the kumite:
     heels together, open hands resting on the sides of the thighs. At yoi
     the open hands cross in front of the belly and close into fists as
     they part to the yoi position.

   Axes and yaw: as in rig.js (+x the child's left, +z forward at the
   start, yaw positive turns left). */
(function (global) {
  'use strict';

  var Rig = global.KKRig, V = Rig.V;

  var D = 0.52;                        // zenkutsu length, ankle to ankle (44% of the child's height)
  var HW = 0.095;                      // half the hip-width spacing of the feet
  var Y_STAND = Rig.BODY.standY;
  var Y_STEP = 0.475;                  // hips while the feet pass each other

  /* Stances for a six-year-old. len: front ankle ahead of the back ankle;
     wid: sideways spacing; backTurn: how far the back foot turns out;
     z: how far along the stance the hips sit (share of len, from the back
     foot); y: asked-for hip height (the solver lowers it until no leg is
     over-stretched); hip/chest: how far the hips and chest turn away from
     the front in hanmi. */
  var ST = {
    zenkutsu: { len: D, wid: 2 * HW, backTurn: 35, z: { hanmi: 0.68, shomen: 0.665 }, y: 0.46,
                hip: { hanmi: 35, shomen: 0 }, chest: { hanmi: 45, shomen: 0 } },
    kokutsu:  { len: 0.44, wid: 0.03, backTurn: 90, z: 0.32, y: 0.445, hip: 52, chest: 58 },
    jiyu:     { len: 0.40, wid: 0.13, backTurn: 50, z: 0.47, y: 0.5, hip: 40, chest: 45 },
    kiba:     { wid: 0.48, y: 0.43 },
    hachiji:  { wid: 2 * HW, turn: 12, y: Y_STAND },
    musubi:   { wid: 0.07, turn: 30, y: Y_STAND },     // heels together, toes out (for the bow)
    together: { wid: 0.13, turn: 0, y: 0.5 }
  };

  /* ---------- timeline ---------- */

  /* How a move speeds up and slows down.
     - smooth: the minimum-jerk curve, the way people move a hand or a foot
       from one place to another: no sudden start, no sudden stop.
     - snap (a technique): picks up speed, is fastest near the end, and
       stops sharply but smoothly (kime).
     A move that runs straight on into the next one (fin / fout: flowing in
     or out) keeps its speed at the join instead of stopping there, so a
     step flows through the passing pose into the technique as a person
     moves, rather than in robot-like stops. */
  function mj(u) { return u * u * u * (10 + u * (-15 + 6 * u)); }
  function herm(u, m0, m1) { var u2 = u * u, u3 = u2 * u; return (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) + (u3 - u2) * m1; }
  var FLOW = 1.15;                     // speed carried through a join (1 = the segment's average speed)
  var EASE = {
    smooth: function (u, fin, fout) { return fin || fout ? herm(u, fin ? FLOW : 0, fout ? FLOW : 0) : mj(u); },
    snap: function (u, fin) { var k = mj(Math.pow(u, 1.6)); return fin ? 0.7 * k + 0.3 * herm(u, 1, 0) : k; },
    lin: function (u) { return u; }
  };

  function Timeline() { this.segs = []; this.steps = []; this.t = 0; this.last = null; this.cur = null; }
  Timeline.prototype.start = function (pose) { this.last = Rig.prepare(pose); };
  /* A learning step. def: { key, he, term, en, lead, focus, kiai, move, ... } */
  Timeline.prototype.step = function (def) {
    var s = {}, k;
    for (k in def) s[k] = def[k];
    s.focus = def.focus || [];
    s.t0 = this.t; s.tPose = this.t; s.t1 = this.t;
    this.steps.push(s); this.cur = s;
    return s;
  };
  Timeline.prototype.to = function (pose, dur, opt) {
    opt = opt || {};
    pose = Rig.prepare(pose);
    this.segs.push({ t0: this.t, t1: this.t + dur, a: this.last, b: pose, ease: opt.ease || 'smooth', win: opt.win || null });
    this.t += dur; this.last = pose; this.cur.tPose = this.t; this.cur.t1 = this.t;
  };
  Timeline.prototype.hold = function (dur) {
    this.segs.push({ t0: this.t, t1: this.t + dur, a: this.last, b: this.last, ease: 'hold', win: null });
    this.t += dur; this.cur.t1 = this.t;
  };
  Timeline.prototype.finish = function () {
    this.dur = this.t;
    /* which moves flow into the next one: a smooth move followed straight
       away by another move (no hold between); a technique (snap) always
       ends in a stop */
    var segs = this.segs, i, s, n;
    for (i = 0; i < segs.length; i++) {
      s = segs[i]; n = segs[i + 1];
      s.fout = !!(n && n.ease !== 'hold' && (s.ease === 'smooth' || s.ease === 'lin'));
      s.fin = i > 0 && !!segs[i - 1].fout;
    }
    return this;
  };
  Timeline.prototype.poseAt = function (t) {
    var segs = this.segs, n = segs.length, i, seg;
    if (!n) return this.last;
    if (t <= 0) return segs[0].a;
    if (t >= this.dur) return segs[n - 1].b;
    for (i = 0; i < n; i++) if (t < segs[i].t1) break;
    seg = segs[i];
    if (seg.ease === 'hold') return seg.a;
    var u = (t - seg.t0) / (seg.t1 - seg.t0), ease = EASE[seg.ease];
    return Rig.lerpPose(seg.a, seg.b, function (ch) {
      var w = seg.win && seg.win[ch];
      if (!w) return ease(u, seg.fin, seg.fout);
      /* a body part with its own time window flows only through the ends it shares with the move */
      return ease(Rig.clamp((u - w[0]) / (w[1] - w[0]), 0, 1), seg.fin && w[0] <= 0.001, seg.fout && w[1] >= 0.999);
    });
  };
  /* The step that time t belongs to. The instant a step starts still counts
     as the end of the one before it, so a pause on a finished pose keeps
     showing that step. */
  Timeline.prototype.stepAt = function (t) {
    var i = this.steps.length - 1;
    while (i > 0 && this.steps[i].t0 >= t - 1e-6) i--;
    return i;
  };

  function other(side) { return side === 'L' ? 'R' : 'L'; }
  function sgnOf(side) { return side === 'L' ? 1 : -1; }

  /* ---------- hands ---------- */

  /* A direction or point given along the stance (x left, y up, z towards
     the stance's front) converted into the chest's frame, for a chest
     turned rel degrees from the stance's front. */
  function H(v, rel) {
    var l = Rig.left(rel), f = Rig.fwd(rel);
    return [v[0] * l[0] + v[2] * l[2], v[1], v[0] * f[0] + v[2] * f[2]];
  }

  /* Hand positions. s = +1 left arm, -1 right arm; rel = chest yaw relative
     to the stance's front. p = middle of the fist (or of the open hand) in
     the chest frame, origin between the shoulders; pole = where the elbow
     points; palm = which way the palm faces (or roll, see rig.js);
     grip: 1 fist, 0 open knife hand. */
  var ARMS = {
    yoi:      function (s) { return { p: [0.085 * s, -0.385, 0.105], pole: [0.6 * s, -0.1, -1], palm: [0, 0, -1], grip: 1 }; },
    hikite:   function (s) { return { p: [0.13 * s, -0.205, 0.035], pole: [0.12 * s, -0.12, -1], palm: [0, 1, 0], grip: 1 }; },
    /* gedan barai: fist beside the opposite ear, then down to just above the front knee */
    gedanPrep: function (s) { return { p: [-0.158 * s, 0.12, 0.06], pole: [0.25 * s, -1, 0.45], roll: 0, grip: 1 }; },
    guide:    function (s) { return { p: [0, -0.21, 0.33], pole: [0.5 * s, -1, -0.1], palm: [0, -1, 0], grip: 1 }; },
    gedan:    function (s, rel) { return { p: H([0.12 * s, -0.33, 0.315], rel), pole: H([0.3 * s, -0.7, -0.6], rel), palm: [0, -1, 0], grip: 1 }; },
    /* punches: palm down, elbow down */
    punch:    function (s) { return { p: [0, -0.13, 0.37], pole: [0.35 * s, -1, -0.15], palm: [0, -1, 0], grip: 1 }; },
    jodan:    function (s) { return { p: [0, 0.05, 0.37], pole: [0.35 * s, -1, -0.15], palm: [0, -1, 0], grip: 1 }; },
    reach:    function (s) { return { p: [0.03 * s, -0.12, 0.31], pole: [0.4 * s, -1, -0.1], palm: [0, -1, 0], grip: 1 }; },
    /* age uke: the blocking fist starts low across the body, the other arm
       covers the face; the block finishes a fist in front of and above the
       forehead, palm out */
    agePrep:  function (s) { return { p: [-0.06 * s, -0.22, 0.13], pole: [0.35 * s, -1, -0.2], palm: [0, 1, 0], grip: 1 }; },
    ageCover: function (s) { return { p: [-0.02 * s, 0.08, 0.3], pole: [0.45 * s, -1, 0], palm: [0, -1, 0], grip: 1 }; },
    ageOpen:  function (s) { return { p: [-0.03 * s, 0.22, 0.2], pole: [0.7 * s, -0.6, 0.3], palm: [0, 0.2, 1], grip: 0 }; },
    ageUke:   function (s) { return { p: [-0.03 * s, 0.25, 0.19], pole: [1 * s, -0.05, 0.5], palm: [0, 0.35, 1], grip: 1 }; },
    /* soto uke: the blocking fist beside the head on its own side, then the
       forearm swings in to stand upright in front, fist at shoulder height */
    sotoPrep: function (s) { return { p: [0.24 * s, 0.2, -0.02], pole: [1 * s, -0.25, -0.25], palm: [0, 0, 1], grip: 1 }; },
    sotoUke:  function (s, rel) { return { p: H([0.03 * s, 0.0, 0.25], rel), pole: H([0.3 * s, -1, 0.3], rel), palm: H([0, 0, -1], rel), grip: 1 }; },
    /* shuto uke: open hands all the way through */
    shutoPrep: function (s) { return { p: [-0.13 * s, 0.07, 0.05], pole: [0.3 * s, -1, 0.4], palm: [s, 0, -0.3], grip: 0 }; },
    shutoGuide: function (s) { return { p: [0, -0.16, 0.32], pole: [0.45 * s, -1, -0.1], palm: [0, -1, 0], grip: 0 }; },
    shuto:    function (s, rel) { return { p: H([0.1 * s, 0.0, 0.29], rel), pole: H([0.35 * s, -1, 0.2], rel), palm: H([0.12 * s, 0.15, 1], rel), grip: 0 }; },
    shutoRear: function (s) { return { p: [-0.01 * s, -0.17, 0.14], pole: [0.4 * s, -1, -0.6], palm: [0, 1, 0], grip: 0 }; },
    /* tettsui uchi: the fist rises in front to head height, then the
       bottom of the fist strikes forward at chest height */
    tettsuiPrep: function (s, rel) { return { p: H([0.06 * s, 0.14, 0.2], rel), pole: H([0.5 * s, -1, 0.1], rel), roll: 90, grip: 1 }; },
    tettsui:  function (s, rel) { return { p: H([0.05 * s, -0.1, 0.34], rel), pole: H([0.4 * s, -1, -0.1], rel), roll: 90, grip: 1 }; },
    /* guard while kicking (reference video 1): both fists in front of the chest */
    guardFront: function (s) { return { p: [0.06 * s, -0.06, 0.25], pole: [0.5 * s, -1, 0.1], roll: 95, grip: 1 }; },
    guardRear:  function (s) { return { p: [0.0, -0.14, 0.14], pole: [0.4 * s, -1, -0.4], roll: 95, grip: 1 }; },
    /* side kick from kiba dachi: the kicking side's arm guards towards the kick */
    sideGuard:  function (s) { return { p: [0.27 * s, -0.05, 0.1], pole: [0.5 * s, -1, 0.3], roll: 95, grip: 1 }; },
    sideGuard2: function (s) { return { p: [0.03 * s, -0.15, 0.13], pole: [0.5 * s, -1, -0.4], roll: 95, grip: 1 }; },
    /* the bow: open hands resting on the sides of the thighs, palms in */
    side:       function (s) { return { p: [0.164 * s, -0.39, 0.016], pole: [0.25 * s, -0.2, -1], palm: [-s, 0, 0], grip: 0 }; },
    /* from yoi to the bow: the fists open and swing out round the thighs */
    sideOut:    function (s) { return { p: [0.175 * s, -0.36, 0.075], pole: [0.4 * s, -0.4, -1], palm: [-s, 0, 0.3], grip: 0 }; },
    /* on the way to yoi: open hands crossed in front of the belly, left over right */
    cross:      function (s) { return { p: [-0.02 * s, s > 0 ? -0.33 : -0.345, s > 0 ? 0.16 : 0.135], pole: [0.6 * s, -1, -0.2], palm: [0, 0, -1], grip: 0 }; }
  };
  function arm(kind, s, rel) { return ARMS[kind](s, rel || 0); }

  /* ---------- stances ---------- */

  /* Feet and body for a stance. heading: where the stance faces (world
     yaw); front: 'L' or 'R' (which foot is in front; for kiba and yoi the
     foot named in anchor); anchor: { side, x, z } a foot that stays where
     it is; hips: 'hanmi' or 'shomen' (zenkutsu only). */
  function stance(type, heading, front, anchor, hips) {
    var S = ST[type], f = Rig.fwd(heading), l = Rig.left(heading), feet = {}, pelvis, chest;
    if (type === 'zenkutsu' || type === 'kokutsu' || type === 'jiyu') {
      var sg = sgnOf(front), back = other(front);
      var dx = f[0] * S.len + l[0] * S.wid * sg, dz = f[2] * S.len + l[2] * S.wid * sg, fp, bp;
      if (anchor.side === front) { fp = { x: anchor.x, z: anchor.z }; bp = { x: fp.x - dx, z: fp.z - dz }; }
      else { bp = { x: anchor.x, z: anchor.z }; fp = { x: bp.x + dx, z: bp.z + dz }; }
      feet[front] = { x: fp.x, z: fp.z, yaw: heading };
      feet[back] = { x: bp.x, z: bp.z, yaw: heading - S.backTurn * sg };
      var hm = hips || 'hanmi', zf = typeof S.z === 'object' ? S.z[hm] : S.z;
      var ht = typeof S.hip === 'object' ? S.hip[hm] : S.hip, ct = typeof S.chest === 'object' ? S.chest[hm] : S.chest;
      pelvis = { x: bp.x + f[0] * S.len * zf + l[0] * S.wid * sg * 0.5, y: S.y,
                 z: bp.z + f[2] * S.len * zf + l[2] * S.wid * sg * 0.5, yaw: heading - ht * sg };
      chest = heading - ct * sg;
    } else {
      /* side by side: kiba, yoi (hachiji), feet together */
      var half = S.wid / 2, c;
      c = anchor.side === 'L' ? { x: anchor.x - l[0] * half, z: anchor.z - l[2] * half }
                              : { x: anchor.x + l[0] * half, z: anchor.z + l[2] * half };
      if (anchor.center) c = { x: anchor.x, z: anchor.z };
      var turn = S.turn || 0;
      feet.L = { x: c.x + l[0] * half, z: c.z + l[2] * half, yaw: heading + turn };
      feet.R = { x: c.x - l[0] * half, z: c.z - l[2] * half, yaw: heading - turn };
      pelvis = { x: c.x, y: S.y, z: c.z, yaw: heading };
      chest = heading;
    }
    ['L', 'R'].forEach(function (k) { feet[k].lift = 0; feet[k].pitch = 0; feet[k].toes = 0; feet[k].roll = 0; });
    return { type: type, heading: heading, front: front, feet: feet, pelvis: pelvis, chest: chest };
  }

  /* Where a foot stands, as an anchor for the next stance. */
  function foot(st, side) { return { side: side, x: st.feet[side].x, z: st.feet[side].z }; }

  /* A full pose: a stance plus two hands, given by name (with the chest
     turn taken from the stance) or as ready-made hand objects. */
  function pose(st, left, right, o) {
    o = o || {};
    var rel = (o.chest !== undefined ? o.chest : st.chest) - st.heading;
    function hand(h, s) { return typeof h === 'string' ? arm(h, s, rel) : h; }
    var p = {
      pelvis: { x: st.pelvis.x, y: o.y !== undefined ? o.y : st.pelvis.y, z: st.pelvis.z, yaw: o.hips !== undefined ? o.hips : st.pelvis.yaw },
      chest: { yaw: o.chest !== undefined ? o.chest : st.chest, lean: o.lean || [0, 0] },
      head: { yaw: o.head !== undefined ? o.head : st.heading, pitch: 0 },
      footL: copyFoot(st.feet.L), footR: copyFoot(st.feet.R),
      handL: hand(left, 1), handR: hand(right, -1)
    };
    if (o.feet) ['L', 'R'].forEach(function (k) { if (o.feet[k]) for (var q in o.feet[k]) p['foot' + k][q] = o.feet[k][q]; });
    if (o.pelvis) for (var q in o.pelvis) p.pelvis[q] = o.pelvis[q];
    return p;
  }
  function copyFoot(f) { return { x: f.x, z: f.z, yaw: f.yaw, lift: f.lift || 0, pitch: f.pitch || 0, toes: f.toes || 0, roll: f.roll || 0, neutral: f.neutral || 0 }; }

  /* The bow (rei) from a stance: the upper body leans forward, the eyes
     drop a little, the open hands stay beside the thighs. */
  function bow(st) {
    var p = pose(st, 'side', 'side'), f = Rig.fwd(st.heading), d = 0.12;
    p.chest.lean = [f[0] * d, f[2] * d];
    p.head.pitch = -18;
    ['L', 'R'].forEach(function (k) { var h = p['hand' + k]; h.p = [h.p[0], h.p[1], h.p[2] - d]; });
    return p;
  }
  /* Half way from heels-together to yoi: the left foot is already out. */
  function halfOpen(mu, y) {
    var st = JSON.parse(JSON.stringify(mu));
    st.feet.L = JSON.parse(JSON.stringify(y.feet.L));
    st.pelvis.x = (st.feet.L.x + st.feet.R.x) / 2; st.pelvis.z = (st.feet.L.z + st.feet.R.z) / 2;
    return st;
  }

  /* The moving foot passing beside the standing foot during a step (the
     crescent step): hips a little higher, between the two stances. */
  function passing(from, to, moving, k) {
    k = k === undefined ? 0.5 : k;
    var stand = other(moving), sf = from.feet[stand], h = Rig.mix(from.heading, to.heading, k);
    var l = Rig.left(h), f = Rig.fwd(h), side = sgnOf(moving);
    var feet = {};
    feet[stand] = { x: sf.x, z: sf.z, yaw: Rig.mix(from.feet[stand].yaw, to.feet[stand].yaw, 0.35) };
    feet[moving] = { x: sf.x + l[0] * 0.12 * side - f[0] * 0.02, z: sf.z + l[2] * 0.12 * side - f[2] * 0.02,
                     yaw: h, lift: 0.014 };
    ['L', 'R'].forEach(function (q) { var o = feet[q]; o.lift = o.lift || 0; o.pitch = 0; o.toes = 0; o.roll = 0; });
    return { type: 'passing', heading: h, front: moving, feet: feet,
             pelvis: { x: sf.x + l[0] * 0.065 * side - f[0] * 0.035, y: Y_STEP, z: sf.z + l[2] * 0.065 * side - f[2] * 0.035,
                       yaw: Rig.mix(from.pelvis.yaw, h, 0.7) },
             chest: Rig.mix(from.chest, h, 0.6) };
  }

  /* ---------- words ---------- */

  /* Side names used in every exercise. {A} = the leading side, {B} = the other. */
  var SIDE = { L: 'שְׂמֹאל', R: 'יָמִין' };

  global.KKMotion = {
    D: D, HW: HW, ST: ST, Y_STAND: Y_STAND, Y_STEP: Y_STEP, SIDE: SIDE,
    Timeline: Timeline, EASE: EASE, ARMS: ARMS, arm: arm, H: H,
    stance: stance, foot: foot, pose: pose, passing: passing, other: other, sgnOf: sgnOf, bow: bow, halfOpen: halfOpen
  };
  /* The exercise list the app reads; ex-*.js files add to it. */
  global.KKMoves = { D: D, HW: HW, other: other, SIDE: SIDE, exercises: [], categories: [] };
})(window);
