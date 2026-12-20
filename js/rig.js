/* KOREN KARATE — rig.js
   The skeleton and the pose solver. Pure data and maths, no drawing.

   A pose is a small description of the body (pelvis, chest, head, two feet,
   two hands). solve() turns it into 3D joint positions in metres with fixed
   bone lengths: two-bone inverse kinematics for arms and legs, then full
   hands (palm, four fingers, thumb) and feet (heel, sole, five toes).
   The 2D renderer projects those joints today; a Three.js rig can be driven
   by exactly the same output later.

   Anatomy is built in, not drawn on:
   - Knees bend towards the toes (and press slightly outwards).
   - The forearm turns only within its real range. A hand's turn is stored as
     `roll`, in degrees: 0 = palm up (supinated), 90 = thumb up, 180 = palm
     down (pronated). Rolling between two poses always passes through
     thumb-up, the way a real wrist turns; it can never flip the wrong way.
   - check() measures every joint against its limits, so a pose that would
     look crooked is caught in testing rather than on screen.

   Axes: +x = the child's left, +y = up, +z = the way the child faces at the
   start. Yaw is in degrees, 0 = facing +z, positive = turning to the left. */
(function (global) {
  'use strict';

  var DEG = Math.PI / 180;

  var V = {
    add: function (a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; },
    sub: function (a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; },
    mul: function (a, s) { return [a[0] * s, a[1] * s, a[2] * s]; },
    dot: function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; },
    cross: function (a, b) {
      return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    },
    len: function (a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); },
    norm: function (a) {
      var l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1;
      return [a[0] / l, a[1] / l, a[2] / l];
    },
    lerp: function (a, b, t) {
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    },
    /* the part of a that is perpendicular to the unit vector n */
    perp: function (a, n) { var d = a[0] * n[0] + a[1] * n[1] + a[2] * n[2]; return [a[0] - n[0] * d, a[1] - n[1] * d, a[2] - n[2] * d]; }
  };

  function fwd(yaw) { return [Math.sin(yaw * DEG), 0, Math.cos(yaw * DEG)]; }
  function left(yaw) { return [Math.cos(yaw * DEG), 0, -Math.sin(yaw * DEG)]; }
  function mix(a, b, t) { return a + (b - a) * t; }
  function clamp(x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; }
  function angle(a, b) { return Math.acos(clamp(V.dot(V.norm(a), V.norm(b)), -1, 1)) / DEG; }

  /* Proportions of a six-year-old, about 1.16 m tall: the head is a little
     over a fifth of the height, hands and feet are life size (the round
     close-ups enlarge the hands). */
  var BODY = {
    hipHalf: 0.06,
    thigh: 0.265,
    shin: 0.25,
    ankleH: 0.045,
    toShoulder: 0.335,
    shoulderHalf: 0.12,
    upperArm: 0.185,
    forearm: 0.165,
    neck: 0.036,
    headR: 0.102,
    jaw: { down: 0.043, fwd: 0.021, r: 0.07 },
    /* Hand, in its own frame: d along the fingers, t towards the thumb,
       n towards the palm side. */
    hand: {
      fistOff: 0.05,                 // wrist -> middle of the fist
      palmL: 0.066, wristHalf: 0.021, knuckleHalf: 0.025, half: 0.0075, round: 0.0075,
      wristR: 0.0185, fingerR: 0.0078, thumbR: 0.0092,
      /* index, middle, ring, little; each finger has three bones
         (proximal, middle, distal) of these shares of its length */
      fingers: [
        { off: 0.0234, d: 0.0, len: 0.056 },
        { off: 0.0078, d: 0.004, len: 0.061 },
        { off: -0.0078, d: 0.001, len: 0.057 },
        { off: -0.0230, d: -0.006, len: 0.046 }
      ],
      phal: [0.46, 0.30, 0.24],
      /* how far each finger joint bends in a full fist (degrees) */
      curl: [90, 105, 65],
      /* open = shuto (knife hand): fingers straight and together, the
         thumb bent and pressed along the side of the palm. In the fist
         the thumb folds over the middle bones of the index and middle
         fingers. base -> mcp -> ip -> tip. */
      thumb: { base: [0.014, 0.022, 0.006],
               mcpOpen: [0.032, 0.036, 0.012], mcpFist: [0.040, 0.040, 0.026],
               ipOpen: [0.044, 0.034, 0.018], ipFist: [0.052, 0.025, 0.042],
               tipOpen: [0.053, 0.026, 0.021], tipFist: [0.054, 0.004, 0.041] }
    },
    /* Foot, in its own frame: f towards the toes, s towards the big toe,
       u up; measured from the ankle joint. */
    foot: {
      heelBack: 0.038, heelR: 0.026, ballFwd: 0.092, ballR: 0.024, latFwd: 0.08, latR: 0.021,
      ankleR: 0.025, instepR: 0.024,
      toes: [                        // big toe -> little toe
        { side: 0.022, fwd: 0.0, len: 0.030, r: 0.0125 },
        { side: 0.0025, fwd: 0.002, len: 0.025, r: 0.0095 },
        { side: -0.0135, fwd: -0.004, len: 0.022, r: 0.009 },
        { side: -0.0275, fwd: -0.011, len: 0.019, r: 0.0085 },
        { side: -0.040, fwd: -0.019, len: 0.016, r: 0.008 }
      ]
    },
    /* Cross-sections of the trunk: height above the pelvis, half-width,
       half-depth, and how far the section follows the chest twist. */
    rings: [
      { h: -0.095, a: 0.134, b: 0.098, mix: 0 },    // jacket hem
      { h: 0.0,    a: 0.120, b: 0.090, mix: 0 },    // hips
      { h: 0.10,   a: 0.098, b: 0.074, mix: 0.45 }, // waist, where the belt sits
      { h: 0.235,  a: 0.118, b: 0.082, mix: 1 },    // chest
      { h: 0.335,  a: 0.112, b: 0.066, mix: 1 },    // shoulders
      { h: 0.372,  a: 0.048, b: 0.044, mix: 1 }     // base of the neck
    ]
  };
  BODY.leg = BODY.thigh + BODY.shin;
  BODY.standY = BODY.ankleH + BODY.leg * 0.995;

  /* Joint limits used by check(). */
  var LIMITS = {
    elbowFlex: 150,          // degrees, 0 = straight
    roll: [-10, 190],        // forearm turn, see the note at the top: about 100 degrees each way from thumb-up
    shoulderBack: 60,        // how far the upper arm may point behind the body's plane
    kneeFlex: 145,
    kneeToToes: 20,          // the knee's hinge vs the foot's direction
    ankleUp: 38,             // dorsiflexion with a straight knee (calf muscle limits it)
    ankleUpBent: 45,         // dorsiflexion with the knee well bent
    ankleDown: 65,           // plantarflexion (a kicking foot points)
    ankleSide: 28,           // the shin leaning sideways over the foot
    floor: 0.002             // a planted foot is on the floor within 2 mm
  };

  /* Two-bone IK. Bone lengths a and b never change; if the target is out of
     reach the chain straightens towards it. `pole` says which way the middle
     joint (elbow or knee) bends, so it can never bend backwards. */
  function twoBone(root, target, a, b, pole) {
    var d = V.sub(target, root), L = V.len(d);
    var Lc = clamp(L, Math.abs(a - b) + 0.004, (a + b) * 0.999);
    var n = L > 1e-6 ? V.mul(d, 1 / L) : [0, -1, 0];
    var x = (a * a - b * b + Lc * Lc) / (2 * Lc);
    var h = Math.sqrt(Math.max(a * a - x * x, 0));
    var pp = V.perp(pole, n), pl = V.len(pp);
    if (pl < 1e-5) {
      pp = Math.abs(n[1]) < 0.9 ? V.cross(n, [0, 1, 0]) : V.cross(n, [1, 0, 0]);
      pl = V.len(pp);
    }
    pp = V.mul(pp, 1 / pl);
    return { mid: V.add(V.add(root, V.mul(n, x)), V.mul(pp, h)), end: V.add(root, V.mul(n, Lc)) };
  }

  /* The forearm's own frame. f: elbow -> wrist. p: the way the point of the
     elbow faces, square to the forearm. A palm-up hand faces -p, a palm-down
     hand faces +p, and on the way between it faces `neu` (thumb up). */
  function armFrame(sh, el, wr, pole, side) {
    var u = V.norm(V.sub(el, sh)), f = V.norm(V.sub(wr, el));
    var p = V.perp(u, f), pp = V.norm(V.perp(pole, f));
    /* A bent elbow defines p by itself; a straight arm falls back on the
       pole, which always points to the same side. */
    p = V.norm(V.add(p, V.mul(pp, 0.12)));
    var neu = side === 'R' ? V.cross(f, p) : V.cross(p, f);
    return { u: u, f: f, p: p, neu: neu, sup: V.mul(p, -1) };
  }
  function rollFor(fr, palm) {
    var r = Math.atan2(V.dot(palm, fr.neu), V.dot(palm, fr.sup)) / DEG;
    return r < -60 ? r + 360 : r;
  }
  function palmFor(fr, roll) {
    var c = Math.cos(roll * DEG), s = Math.sin(roll * DEG);
    return V.norm(V.add(V.mul(fr.sup, c), V.mul(fr.neu, s)));
  }

  /* The hand as joints. W wrist, D the way the fingers point when straight,
     N the way the palm faces, T towards the thumb. grip 0 = open hand,
     1 = fist. Every finger is knuckle -> middle joint -> end joint -> tip;
     the thumb is base -> knuckle -> joint -> tip. */
  function buildHand(W, D, N, T, g) {
    var H = BODY.hand, th = H.thumb;
    function at(d, t, n) {
      return [W[0] + D[0] * d + T[0] * t + N[0] * n, W[1] + D[1] * d + T[1] * t + N[1] * n, W[2] + D[2] * d + T[2] * t + N[2] * n];
    }
    function atv(v) { return at(v[0], v[1], v[2]); }
    var curl = 0.04 + 0.96 * g, L = H.palmL - 0.006;
    var fingers = H.fingers.map(function (f, fi) {
      /* the little finger curls a touch more, the index a touch less */
      var k = at(L + f.d, f.off, 0), pts = [k], a = 0, p = k, i, c = curl * (1 + (fi - 1.5) * 0.02 * g);
      for (i = 0; i < 3; i++) {
        a += c * H.curl[i] * DEG;
        var l = f.len * H.phal[i], ca = Math.cos(a), sa = Math.sin(a);
        p = [p[0] + (D[0] * ca + N[0] * sa) * l, p[1] + (D[1] * ca + N[1] * sa) * l, p[2] + (D[2] * ca + N[2] * sa) * l];
        pts.push(p);
      }
      return pts;
    });
    var thumb = [atv(th.base), V.lerp(atv(th.mcpOpen), atv(th.mcpFist), g),
                 V.lerp(atv(th.ipOpen), atv(th.ipFist), g), V.lerp(atv(th.tipOpen), atv(th.tipFist), g)];
    var w0 = H.wristHalf, w1 = H.knuckleHalf, h = H.half;
    var box = [at(0.004, w0, h), at(0.004, -w0, h), at(0.004, w0, -h), at(0.004, -w0, -h),
               at(L, w1, h), at(L, -w1, h), at(L, w1, -h), at(L, -w1, -h)];
    return { W: W, D: D, N: N, T: T, grip: g, c: at(0.05, 0, 0.012 * g), boxC: at(L / 2, 0, 0),
             fingers: fingers, thumb: thumb, box: box };
  }

  /* The foot as joints. A ankle, F towards the toes, U up from the sole,
     S towards the big toe. toeAng > 0 pulls the toes up. */
  function buildFoot(A, F, U, S, toeAng) {
    var Fd = BODY.foot, ah = BODY.ankleH;
    function at(f, s, u) {
      return [A[0] + F[0] * f + S[0] * s + U[0] * u, A[1] + F[1] * f + S[1] * s + U[1] * u, A[2] + F[2] * f + S[2] * s + U[2] * u];
    }
    var ct = Math.cos(toeAng * DEG), st = Math.sin(toeAng * DEG);
    var Ft = [F[0] * ct + U[0] * st, F[1] * ct + U[1] * st, F[2] * ct + U[2] * st];
    var heel = at(-Fd.heelBack, 0, Fd.heelR - ah);
    var ballM = at(Fd.ballFwd, 0.012, Fd.ballR - ah), ballL = at(Fd.latFwd, -0.024, Fd.latR - ah);
    var ballC = at(Fd.ballFwd - 0.004, -0.004, Fd.ballR - ah);
    var toes = Fd.toes.map(function (t) {
      var b = at(Fd.ballFwd + 0.02 + t.fwd, t.side, t.r - ah);
      return { a: b, b: V.add(b, V.mul(Ft, t.len)), r: t.r };
    });
    var minY = Math.min(heel[1] - Fd.heelR, ballM[1] - Fd.ballR, ballL[1] - Fd.latR);
    toes.forEach(function (t) { minY = Math.min(minY, t.a[1] - t.r, t.b[1] - t.r); });
    var big = toes[0];
    return { A: A, F: F, U: U, S: S, heel: heel, ballM: ballM, ballL: ballL, ballC: ballC, toes: toes,
             mid: at(0.03, -0.004, -0.01), minY: minY,
             back: V.sub(heel, V.mul(F, Fd.heelR)), front: V.add(big.b, V.mul(Ft, big.r)) };
  }

  /* pose -> skeleton (all positions in metres). */
  function solve(pose) {
    var B = BODY, up = [0, 1, 0], J = {}, feet = {}, hands = {}, sides = ['L', 'R'];

    sides.forEach(function (s) {
      var f = pose['foot' + s], lat = left(f.yaw);
      if (s === 'R') lat = V.mul(lat, -1);
      feet[s] = { yaw: f.yaw, lift: f.lift || 0, pitch: f.pitch || 0, toeAng: f.toes || 0, roll: f.roll || 0, neutral: f.neutral || 0,
                  dir: fwd(f.yaw), lat: lat, med: V.mul(lat, -1),
                  target: [f.x, B.ankleH + (f.lift || 0), f.z] };
    });

    /* The pelvis may not be higher than both legs can reach, so planted feet
       stay planted. */
    var pyaw = pose.pelvis.yaw, pl = left(pyaw), py = pose.pelvis.y;
    var maxLeg = B.leg * 0.997;
    sides.forEach(function (s) {
      var sg = s === 'L' ? 1 : -1, a = feet[s].target;
      var hx = pose.pelvis.x + pl[0] * B.hipHalf * sg, hz = pose.pelvis.z + pl[2] * B.hipHalf * sg;
      var dh2 = (a[0] - hx) * (a[0] - hx) + (a[2] - hz) * (a[2] - hz);
      py = Math.min(py, a[1] + Math.sqrt(Math.max(maxLeg * maxLeg - dh2, 0.01)));
    });
    var pelvis = [pose.pelvis.x, py, pose.pelvis.z];

    sides.forEach(function (s) {
      var sg = s === 'L' ? 1 : -1, ft = feet[s];
      var hip = V.add(pelvis, V.mul(pl, B.hipHalf * sg));
      /* The knee points where the toes point, pressed a little outwards;
         when the foot is raised high (a kick) the knee also points up. */
      var hi = clamp((ft.lift - 0.06) / 0.15, 0, 1) * 1.2 * (1 - ft.neutral);
      var pole = V.norm(V.add(V.add(ft.dir, V.mul(ft.lat, 0.2)), V.mul(up, hi)));
      var ik = twoBone(hip, ft.target, B.thigh, B.shin, pole);
      if (ft.lift < 0.09) {
        /* A foot on or near the floor: if the shin leans further over it than
           the ankle can bend, the heel rises (the body pivots on the ball of
           the foot) and the foot is lifted just enough to clear the floor.
           In a held stance the ankle stays inside its range, so the heel
           stays down. Settled in a few small passes. */
        var base = ft.target.slice(), it;
        for (it = 0; it < 4; it++) {
          var shinD = V.sub(ik.mid, ik.end);
          var F0 = V.sub(V.mul(ft.dir, Math.cos(ft.pitch * DEG)), V.mul(up, Math.sin(ft.pitch * DEG)));
          var dorsi = 90 - angle(shinD, F0);
          var kflex = angle(V.sub(ik.mid, hip), V.sub(ik.end, ik.mid));
          var lim = mix(LIMITS.ankleUp, LIMITS.ankleUpBent, clamp((kflex - 15) / 30, 0, 1)) - 1.5;
          if (ft.lift > 0.004) lim = Math.min(lim, 32);           // a sliding foot rides on its ball sooner
          var need = clamp(dorsi - lim, 0, 45);
          if (need < 0.05) break;
          ft.pitch = Math.min(ft.pitch + need, 50);
          var c0 = Math.cos(ft.pitch * DEG), s0 = Math.sin(ft.pitch * DEG);
          var probe = buildFoot([0, 0, 0], V.sub(V.mul(ft.dir, c0), V.mul(up, s0)), V.add(V.mul(up, c0), V.mul(ft.dir, s0)), ft.med, ft.toeAng);
          ft.target = [base[0], Math.max(base[1], 0.001 - probe.minY), base[2]];
          ik = twoBone(hip, ft.target, B.thigh, B.shin, pole);
        }
      }
      var A = ik.end, cp = Math.cos(ft.pitch * DEG), sp = Math.sin(ft.pitch * DEG);
      var F = V.sub(V.mul(ft.dir, cp), V.mul(up, sp)), U = V.add(V.mul(up, cp), V.mul(ft.dir, sp)), Sm = ft.med;
      if (ft.roll) {
        /* roll turns the sole outwards (a side kick shows the edge of the foot) */
        var cr = Math.cos(ft.roll * DEG), sr = Math.sin(ft.roll * DEG);
        var U2 = V.add(V.mul(U, cr), V.mul(Sm, sr));
        Sm = V.sub(V.mul(Sm, cr), V.mul(U, sr)); U = U2;
        ft.lat = V.mul(Sm, -1);
      }
      if (ft.neutral > 0) {
        /* A neutral ankle (side kick): the top of the foot faces the knee,
           so the foot turns with the whole leg, never twisted against it. */
        var Un = V.perp(V.norm(V.sub(ik.mid, A)), F);
        if (V.len(Un) > 0.1) {
          U = V.norm(V.lerp(U, V.norm(Un), ft.neutral));
          U = V.norm(V.perp(U, F));
          Sm = s === 'R' ? V.cross(U, F) : V.cross(F, U);
          ft.lat = V.mul(Sm, -1);
        }
      }
      var foot = buildFoot(A, F, U, Sm, ft.toeAng);
      ft.ankle = A; ft.F = F; ft.U = U; ft.parts = foot; ft.heel = foot.back; ft.toe = foot.front; ft.minY = foot.minY;
      J['hip' + s] = hip; J['knee' + s] = ik.mid; J['ankle' + s] = A; J['heel' + s] = foot.back; J['toe' + s] = foot.front;
    });

    var cyaw = pose.chest.yaw, lean = pose.chest.lean || [0, 0];
    var cl = left(cyaw), cf = fwd(cyaw);
    var sc = [pelvis[0] + lean[0], py + B.toShoulder, pelvis[2] + lean[1]];
    var rings = B.rings.map(function (r) {
      var k = Math.max(0, r.h / B.toShoulder);
      return { c: [pelvis[0] + lean[0] * k, py + r.h, pelvis[2] + lean[1] * k],
               yaw: mix(pyaw, cyaw, r.mix), a: r.a, b: r.b };
    });
    function chestVec(v) { return V.add(V.add(V.mul(cl, v[0]), V.mul(up, v[1])), V.mul(cf, v[2])); }

    sides.forEach(function (s) {
      var sg = s === 'L' ? 1 : -1, h = pose['hand' + s], H = B.hand;
      var sh = V.add(sc, V.mul(cl, B.shoulderHalf * sg));
      sh[1] -= 0.012;
      /* h.p is where the middle of the fist should be. The wrist is found by
         stepping back along the forearm, refined twice. */
      var tgt = V.add(sc, chestVec(h.p)), pole = chestVec(h.pole || [0.3 * sg, -1, -0.3]);
      var aim = tgt, ik, f, i;
      for (i = 0; i < 3; i++) {
        ik = twoBone(sh, aim, B.upperArm, B.forearm, pole);
        f = V.norm(V.sub(ik.end, ik.mid));
        aim = V.sub(tgt, V.mul(f, H.fistOff));
      }
      var fr = armFrame(sh, ik.mid, ik.end, pole, s);
      var roll = h.roll !== undefined ? h.roll : rollFor(fr, V.norm(chestVec(h.palm || [0, -1, 0])));
      var N = palmFor(fr, roll);
      var T = s === 'R' ? V.cross(fr.f, N) : V.cross(N, fr.f);
      var hand = buildHand(ik.end, fr.f, N, T, h.grip === undefined ? 1 : h.grip);
      hand.roll = roll; hand.frame = fr;
      hands[s] = hand;
      J['sh' + s] = sh; J['el' + s] = ik.mid; J['wr' + s] = ik.end; J['fist' + s] = hand.c;
    });

    var hd = pose.head || { yaw: 0, pitch: 0 };
    var nb = rings[5].c;
    var hf0 = fwd(hd.yaw), hl = left(hd.yaw);
    var cp2 = Math.cos((hd.pitch || 0) * DEG), sp2 = Math.sin((hd.pitch || 0) * DEG);
    var hf = [hf0[0] * cp2, sp2, hf0[2] * cp2], hu = V.cross(hf, hl);
    var hc = [nb[0], nb[1] + B.neck + B.headR * 0.92, nb[2]];
    J.neck = nb; J.head = hc; J.sc = sc; J.pelvis = pelvis;
    J.jaw = V.add(V.add(hc, V.mul(hu, -B.jaw.down)), V.mul(hf, B.jaw.fwd));

    /* How the weight is shared between the feet (0..1 each). */
    var w = { L: 0.5, R: 0.5 }, fl = feet.L, fr2 = feet.R;
    if (fl.lift > 0.004 && fr2.lift <= 0.004) w = { L: 0, R: 1 };
    else if (fr2.lift > 0.004 && fl.lift <= 0.004) w = { L: 1, R: 0 };
    else {
      var dx = fl.ankle[0] - fr2.ankle[0], dz = fl.ankle[2] - fr2.ankle[2], dd = dx * dx + dz * dz;
      if (dd > 1e-4) {
        var t = clamp(((pelvis[0] - fr2.ankle[0]) * dx + (pelvis[2] - fr2.ankle[2]) * dz) / dd, 0, 1);
        w = { L: t, R: 1 - t };
      }
    }

    return {
      J: J, feet: feet, hands: hands, rings: rings, pelvis: pelvis, pelvisYaw: pyaw, chestYaw: cyaw,
      chestL: cl, chestF: cf,
      head: { c: hc, yaw: hd.yaw, f: hf, l: hl, u: hu },
      weight: w
    };
  }

  /* ---------- anatomy check ---------- */

  /* How far inside the trunk a point is: < 1 means inside. */
  function trunkMeasure(sk, P) {
    var R = sk.rings, i, r0, r1, t, c, yaw, a, b;
    if (P[1] < R[0].c[1] || P[1] > R[R.length - 1].c[1]) return 9;
    for (i = 0; i < R.length - 1; i++) if (P[1] <= R[i + 1].c[1]) break;
    r0 = R[i]; r1 = R[i + 1];
    t = (P[1] - r0.c[1]) / (r1.c[1] - r0.c[1]);
    c = V.lerp(r0.c, r1.c, t); yaw = mix(r0.yaw, r1.yaw, t); a = mix(r0.a, r1.a, t); b = mix(r0.b, r1.b, t);
    var d = V.sub(P, c), lx = V.dot(d, left(yaw)), fz = V.dot(d, fwd(yaw));
    return Math.sqrt((lx / a) * (lx / a) + (fz / b) * (fz / b));
  }
  function segDist(P, A, B) {
    var ab = V.sub(B, A), t = clamp(V.dot(V.sub(P, A), ab) / V.dot(ab, ab), 0, 1);
    return V.len(V.sub(P, V.add(A, V.mul(ab, t))));
  }

  /* Every joint against its limits. Returns a list of problems; an empty
     list means the pose is anatomically sound. */
  function check(sk) {
    var out = [], J = sk.J, B = BODY, up = [0, 1, 0];
    function bad(rule, where, value, limit) { out.push({ rule: rule, where: where, value: Math.round(value * 1000) / 1000, limit: limit }); }
    function len(a, b) { return V.len(V.sub(J[a], J[b])); }

    ['L', 'R'].forEach(function (s) {
      /* bones keep their length */
      [['sh', 'el', B.upperArm], ['el', 'wr', B.forearm], ['hip', 'knee', B.thigh], ['knee', 'ankle', B.shin]].forEach(function (b) {
        var e = Math.abs(len(b[0] + s, b[1] + s) - b[2]);
        if (e > 0.001) bad('bone-length', b[0] + s + '-' + b[1] + s, e * 1000, '1 mm');
      });

      /* arm */
      var hd = sk.hands[s], fr = hd.frame;
      var elbow = angle(fr.u, fr.f);
      if (elbow > LIMITS.elbowFlex) bad('elbow-bend', 'el' + s, elbow, LIMITS.elbowFlex);
      if (hd.roll < LIMITS.roll[0] || hd.roll > LIMITS.roll[1]) bad('forearm-turn', 'wr' + s, hd.roll, LIMITS.roll.join('..'));
      if (angle(hd.D, fr.f) > 2) bad('wrist-straight', 'wr' + s, angle(hd.D, fr.f), 2);
      var back = Math.asin(clamp(-V.dot(fr.u, sk.chestF), -1, 1)) / DEG;
      if (back > LIMITS.shoulderBack) bad('shoulder-back', 'sh' + s, back, LIMITS.shoulderBack);
      if (trunkMeasure(sk, hd.c) < 1) bad('fist-in-body', 'fist' + s, trunkMeasure(sk, hd.c), '>1');
      if (trunkMeasure(sk, J['el' + s]) < 1) bad('elbow-in-body', 'el' + s, trunkMeasure(sk, J['el' + s]), '>1');
      if (V.len(V.sub(hd.c, J.head)) < B.headR + 0.02) bad('fist-in-head', 'fist' + s, V.len(V.sub(hd.c, J.head)), B.headR + 0.02);
      if (V.len(V.sub(hd.c, J.jaw)) < B.jaw.r + 0.02) bad('fist-in-head', 'fist' + s, V.len(V.sub(hd.c, J.jaw)), B.jaw.r + 0.02);
      ['L', 'R'].forEach(function (l) {
        var dd = segDist(hd.c, J['hip' + l], J['knee' + l]);
        if (dd < 0.08) bad('fist-in-leg', 'fist' + s, dd, 0.08);
      });

      /* leg */
      var ft = sk.feet[s], hip = J['hip' + s], kn = J['knee' + s], an = J['ankle' + s];
      var knee = angle(V.sub(kn, hip), V.sub(an, kn));
      if (knee > LIMITS.kneeFlex) bad('knee-bend', 'knee' + s, knee, LIMITS.kneeFlex);
      if (knee > 8) {
        /* The knee is a hinge: its axis must be square to the foot, so the
           knee bends out over the toes, never twisted across them. */
        var hinge = V.norm(V.cross(V.sub(kn, hip), V.sub(an, kn)));
        var tw = Math.asin(Math.min(1, Math.abs(V.dot(hinge, ft.dir)))) / DEG;
        if (tw > LIMITS.kneeToToes) bad('knee-over-toes', 'knee' + s, tw, LIMITS.kneeToToes);
        var inward = -V.dot(V.perp(V.sub(kn, hip), V.norm(V.sub(an, hip))), ft.lat);
        if (inward > 0.01) bad('knee-caves-in', 'knee' + s, inward * 1000, '10 mm');
      }
      var shinUp = V.norm(V.sub(kn, an)), ank = 90 - angle(shinUp, ft.F);
      var upLim = mix(LIMITS.ankleUp, LIMITS.ankleUpBent, clamp((knee - 15) / 30, 0, 1));
      if (ank > upLim) bad('ankle-up', 'ankle' + s, ank, Math.round(upLim));
      var side = Math.asin(Math.min(1, Math.abs(V.dot(shinUp, ft.lat)))) / DEG;
      if (side > LIMITS.ankleSide) bad('ankle-side', 'ankle' + s, side, LIMITS.ankleSide);
      if (-ank > LIMITS.ankleDown) bad('ankle-down', 'ankle' + s, -ank, LIMITS.ankleDown);
      if (ft.lift < 1e-6 && Math.abs(ft.minY) > LIMITS.floor) bad('foot-on-floor', 'foot' + s, ft.minY * 1000, '2 mm');
      if (ft.minY < -LIMITS.floor) bad('foot-below-floor', 'foot' + s, ft.minY * 1000, '-2 mm');
    });
    return out;
  }

  /* ---------- blending ---------- */

  /* The wrist turns late in a technique: a little at first, most at the end. */
  function twist(t) { var u = (t - 0.4) / 0.6; return t < 0.4 ? t * 0.25 : 0.1 + 0.9 * u * u * (3 - 2 * u); }

  function copyPose(p) {
    function c(o) { var r = {}, k; for (k in o) r[k] = Array.isArray(o[k]) ? o[k].slice() : o[k]; return r; }
    return { pelvis: c(p.pelvis), chest: c(p.chest), head: c(p.head || { yaw: 0, pitch: 0 }),
             footL: c(p.footL), footR: c(p.footR), handL: c(p.handL), handR: c(p.handR) };
  }

  /* Fix each hand's turn (roll) from the palm direction it was written
     with, so that blending between key poses is anatomical. */
  function prepare(pose) {
    var out = copyPose(pose), sk = solve(pose);
    ['L', 'R'].forEach(function (s) {
      var h = out['hand' + s];
      if (h.roll === undefined) h.roll = sk.hands[s].roll;
      if (h.grip === undefined) h.grip = 1;
    });
    return out;
  }

  /* Blend two poses. uf(channel) gives the eased 0..1 progress of a channel,
     so hips, hands and feet can run on their own timing inside one move.
     Hands are blended in the chest's own frame, so they travel with the body. */
  function lerpPose(A, B, uf) {
    var P = {}, u = uf('pelvis'), uh = uf('hips');
    P.pelvis = { x: mix(A.pelvis.x, B.pelvis.x, u), y: mix(A.pelvis.y, B.pelvis.y, u),
                 z: mix(A.pelvis.z, B.pelvis.z, u), yaw: mix(A.pelvis.yaw, B.pelvis.yaw, uh) };
    u = uf('chest');
    var la = A.chest.lean || [0, 0], lb = B.chest.lean || [0, 0];
    P.chest = { yaw: mix(A.chest.yaw, B.chest.yaw, u), lean: [mix(la[0], lb[0], u), mix(la[1], lb[1], u)] };
    u = uf('head');
    P.head = { yaw: mix(A.head.yaw, B.head.yaw, u), pitch: mix(A.head.pitch || 0, B.head.pitch || 0, u) };
    ['L', 'R'].forEach(function (s) {
      var k = 'foot' + s, a = A[k], b = B[k], t = uf(k);
      var moved = Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.z - a.z) * (b.z - a.z));
      /* A karate step slides close to the floor. */
      var arc = moved > 0.03 ? Math.sin(Math.PI * t) * Math.min(0.02, 0.01 + moved * 0.02) : 0;
      P[k] = { x: mix(a.x, b.x, t), z: mix(a.z, b.z, t), yaw: mix(a.yaw, b.yaw, t),
               lift: mix(a.lift || 0, b.lift || 0, t) + arc,
               pitch: mix(a.pitch || 0, b.pitch || 0, t), toes: mix(a.toes || 0, b.toes || 0, t),
               roll: mix(a.roll || 0, b.roll || 0, t), neutral: mix(a.neutral || 0, b.neutral || 0, t) };
      k = 'hand' + s; a = A[k]; b = B[k]; t = uf(k);
      var ra = a.roll === undefined ? 180 : a.roll, rb = b.roll === undefined ? 180 : b.roll;
      /* A fist that travels across or close to the body swings out in front
         of it rather than through it. */
      var pa = a.p, pb = b.p, far = V.len(V.sub(pb, pa)) > 0.12;
      var arc = Math.sin(Math.PI * t), bulge = far ? Math.max(0, 0.16 - (pa[2] + pb[2]) / 2) * arc : 0;
      /* ...and its elbow swings out to the side on the way, never through the body */
      var pole = V.lerp(a.pole, b.pole, t);
      if (far) pole = [pole[0] + (s === 'L' ? 0.5 : -0.5) * arc, pole[1], pole[2]];
      P[k] = { p: [mix(pa[0], pb[0], t), mix(pa[1], pb[1], t), mix(pa[2], pb[2], t) + bulge], pole: pole,
               roll: mix(ra, rb, twist(t)),
               grip: mix(a.grip === undefined ? 1 : a.grip, b.grip === undefined ? 1 : b.grip, t) };
    });
    return P;
  }

  /* Left/right mirror of a pose. A hand's roll is anatomical, so it stays. */
  function mirrorPose(p) {
    function f(a) { return { x: -a.x, z: a.z, yaw: -a.yaw, lift: a.lift || 0, pitch: a.pitch || 0, toes: a.toes || 0, roll: a.roll || 0, neutral: a.neutral || 0 }; }
    function h(a) {
      var r = { p: [-a.p[0], a.p[1], a.p[2]], pole: [-a.pole[0], a.pole[1], a.pole[2]], grip: a.grip === undefined ? 1 : a.grip };
      if (a.palm) r.palm = [-a.palm[0], a.palm[1], a.palm[2]];
      if (a.roll !== undefined) r.roll = a.roll;
      return r;
    }
    var ln = p.chest.lean || [0, 0];
    return {
      pelvis: { x: -p.pelvis.x, y: p.pelvis.y, z: p.pelvis.z, yaw: -p.pelvis.yaw },
      chest: { yaw: -p.chest.yaw, lean: [-ln[0], ln[1]] },
      head: { yaw: -p.head.yaw, pitch: p.head.pitch || 0 },
      footL: f(p.footR), footR: f(p.footL), handL: h(p.handR), handR: h(p.handL)
    };
  }

  /* The same pose turned by yaw degrees about the origin and moved by
     (dx, dz). Hands live in the chest's own frame, so they follow. */
  function turnPose(p, yaw, dx, dz) {
    var c = Math.cos(yaw * DEG), s = Math.sin(yaw * DEG);
    function xz(o) { return { x: o.x * c + o.z * s + (dx || 0), z: -o.x * s + o.z * c + (dz || 0) }; }
    var out = copyPose(p), q;
    q = xz(p.pelvis); out.pelvis.x = q.x; out.pelvis.z = q.z; out.pelvis.yaw = p.pelvis.yaw + yaw;
    out.chest.yaw = p.chest.yaw + yaw;
    out.head.yaw = (p.head ? p.head.yaw : 0) + yaw;
    ['footL', 'footR'].forEach(function (k) { q = xz(p[k]); out[k].x = q.x; out[k].z = q.z; out[k].yaw = p[k].yaw + yaw; });
    return out;
  }

  global.KKRig = {
    V: V, DEG: DEG, BODY: BODY, LIMITS: LIMITS, fwd: fwd, left: left, mix: mix, clamp: clamp,
    twoBone: twoBone, solve: solve, check: check, prepare: prepare, lerpPose: lerpPose, mirrorPose: mirrorPose,
    turnPose: turnPose, copyPose: copyPose
  };
})(window);
