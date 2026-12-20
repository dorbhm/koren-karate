/* KOREN KARATE — render2d.js
   Draws the solved skeleton as an illustrated 2D character on a canvas.

   Every view is a real projection of the same 3D joints (orthographic camera
   with a yaw and a pitch), so all angles show exactly the same instant and
   nothing is ever a flipped image. Body parts are drawn back to front.
   Hands and feet are built from their own joints (palm, four fingers, thumb;
   heel, sole, five toes), so the turn of a fist and the direction of a foot
   show as they really are, from every angle.

   Style: a natural illustrated child. Every surface is shaded as a rounded
   form lit from the upper left, with thin soft outlines; the gi has loose
   sleeves and trousers with hems, a collar, a belt knot with hanging ends,
   and folds at the elbows and knees. Fingers have three bones and nails. */
(function (global) {
  'use strict';

  var Rig = global.KKRig, V = Rig.V, DEG = Rig.DEG, BODY = Rig.BODY;
  var D = global.KKMoves.D;
  var TAU = Math.PI * 2;

  var COL = {
    ink: '#16264C',
    R: '#2F80ED', L: '#F2891D',
    yellow: '#FFC930',
    wallTop: '#152856', wallBot: '#213B79',
    floorNear: '#F1DEB8', floorFar: '#DDC292'
  };

  /* The character's own colours. Every surface has four tones (highlight,
     middle, shadow, deepest shadow) blended across its width, so each limb
     reads as a rounded form lit from the upper left. */
  var STY = {
    gi:    { hi: [255, 255, 255], mid: [240, 243, 248], lo: [207, 215, 230], core: [190, 199, 218], line: '#97A5C2' },
    giFar: { hi: [238, 242, 248], mid: [224, 230, 240], lo: [197, 206, 224], core: [182, 192, 212] },
    lapel: { hi: [255, 255, 255], mid: [247, 249, 252], lo: [216, 223, 235], core: [200, 208, 224], line: '#97A5C2' },
    belt:  { hi: [255, 255, 255], mid: [246, 247, 251], lo: [214, 220, 233], core: [200, 207, 223], line: '#8695B5' },
    inside: '#8E9AB6',
    fold: '#7385AE',
    skin:  { hi: [255, 228, 207], mid: [247, 204, 174], lo: [229, 167, 131], core: [213, 147, 114], line: '#B67957' },
    palm:  { hi: [255, 231, 218], mid: [250, 201, 182], lo: [232, 167, 144], core: [216, 149, 127], line: '#B67957' },
    neck:  { hi: [240, 189, 156], mid: [229, 172, 138], lo: [211, 150, 116], core: [197, 136, 104], line: '#B67957' },
    nail: '#F9E3DA', nailEdge: 'rgba(186,116,96,0.6)', crease: '#B9724F',
    hair:  { light: '#4B382F', dark: '#2B1F1A', line: '#1A110E', shine: '#7A5D4E' },
    eye: { white: '#FBFAF7', iris: '#7A5536', irisDark: '#3C2817', pupil: '#14100E', lid: '#3B2A22' },
    brow: '#3D2C24', lip: '#B45A5F', lipLight: 'rgba(214,122,124,0.5)', blush: 'rgba(240,120,110,0.2)'
  };
  var LX = -0.42, LY = -0.52;   // the light comes from the upper left of the screen
  var LL = Math.sqrt(LX * LX + LY * LY), LUX = LX / LL, LUY = LY / LL;

  function rgb(c) { return 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')'; }
  function mixC(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function mixP(a, b, t) { return { hi: mixC(a.hi, b.hi, t), mid: mixC(a.mid, b.mid, t), lo: mixC(a.lo, b.lo, t), core: mixC(a.core, b.core, t), line: a.line }; }
  function smooth(u) { return u * u * (3 - 2 * u); }
  function hyp(x, y) { return Math.sqrt(x * x + y * y); }

  /* Orthographic camera circling the child. yaw 0 = in front of the child,
     -90 = at the child's right, 180 = behind. pitch 90 = straight above.
     T is the point of the scene that lands on (cx, cy). */
  function makeCam(yaw, pitch, cx, cy, s, T) {
    var a = yaw * DEG, p = pitch * DEG, sa = Math.sin(a), ca = Math.cos(a), sp = Math.sin(p), cp = Math.cos(p);
    var tc = [sa * cp, sp, ca * cp], r = [ca, 0, -sa], u = [-sa * sp, cp, -ca * sp];
    return {
      yaw: yaw, pitch: pitch, cx: cx, cy: cy, s: s, T: T, tc: tc, r: r, u: u,
      pr: function (P) {
        var x = P[0] - T[0], y = P[1] - T[1], z = P[2] - T[2];
        return { x: cx + (x * r[0] + y * r[1] + z * r[2]) * s,
                 y: cy - (x * u[0] + y * u[1] + z * u[2]) * s,
                 d: x * tc[0] + y * tc[1] + z * tc[2] };
      }
    };
  }

  /* ---------- shapes ---------- */

  /* A capsule with two different end radii (a limb segment). */
  function capPath(ctx, ax, ay, bx, by, ra, rb) {
    var dx = bx - ax, dy = by - ay, d = Math.sqrt(dx * dx + dy * dy);
    ctx.beginPath();
    if (d <= Math.abs(ra - rb) + 0.01) {
      if (ra >= rb) ctx.arc(ax, ay, ra, 0, TAU); else ctx.arc(bx, by, rb, 0, TAU);
      return;
    }
    var th = Math.atan2(dy, dx), g = Math.PI / 2 - Math.asin((ra - rb) / d);
    ctx.arc(ax, ay, ra, th + g, th - g + TAU);
    ctx.arc(bx, by, rb, th - g, th + g);
    ctx.closePath();
  }
  function polyPath(ctx, pts, dx, dy) {
    dx = dx || 0; dy = dy || 0;
    ctx.beginPath();
    for (var i = 0; i < pts.length; i++) { if (i) ctx.lineTo(pts[i].x + dx, pts[i].y + dy); else ctx.moveTo(pts[i].x + dx, pts[i].y + dy); }
    ctx.closePath();
  }
  function linePath(ctx, pts) {
    ctx.beginPath();
    for (var i = 0; i < pts.length; i++) { if (i) ctx.lineTo(pts[i].x, pts[i].y); else ctx.moveTo(pts[i].x, pts[i].y); }
  }
  function convexHull(pts) {
    pts = pts.slice().sort(function (a, b) { return a.x - b.x || a.y - b.y; });
    var n = pts.length, h = [], i, t;
    function cr(o, a, b) { return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x); }
    for (i = 0; i < n; i++) {
      while (h.length >= 2 && cr(h[h.length - 2], h[h.length - 1], pts[i]) <= 0) h.pop();
      h.push(pts[i]);
    }
    t = h.length + 1;
    for (i = n - 2; i >= 0; i--) {
      while (h.length >= t && cr(h[h.length - 2], h[h.length - 1], pts[i]) <= 0) h.pop();
      h.push(pts[i]);
    }
    h.pop();
    return h;
  }

  /* ---------- shading ---------- */

  /* Across a rounded surface: the lit edge, the highlight, the middle tone,
     the shadow, and a little light bounced back at the far edge. */
  function stops(g, P) {
    g.addColorStop(0, rgb(mixC(P.hi, P.mid, 0.3)));
    g.addColorStop(0.26, rgb(P.hi));
    g.addColorStop(0.6, rgb(P.mid));
    g.addColorStop(0.87, rgb(P.lo));
    g.addColorStop(1, rgb(mixC(P.core, P.lo, 0.45)));
    return g;
  }
  /* centre (x, y), half-width r, (nx, ny) the unit direction towards the light */
  function bandGrad(ctx, x, y, nx, ny, r, P) {
    return stops(ctx.createLinearGradient(x + nx * r, y + ny * r, x - nx * r, y - ny * r), P);
  }
  function ballGrad(ctx, x, y, r, P) {
    var g = ctx.createRadialGradient(x + LUX * r * 0.38, y + LUY * r * 0.38, r * 0.06, x, y, r * 1.04);
    g.addColorStop(0, rgb(P.hi)); g.addColorStop(0.5, rgb(P.mid)); g.addColorStop(0.84, rgb(P.lo)); g.addColorStop(1, rgb(P.core));
    return g;
  }
  function capGrad(ctx, c) {
    var dx = c.b.x - c.a.x, dy = c.b.y - c.a.y, d = hyp(dx, dy), r = Math.max(c.ra, c.rb);
    if (d < r * 0.6) return ballGrad(ctx, (c.a.x + c.b.x) / 2, (c.a.y + c.b.y) / 2, r + d / 2, c.pal);
    var nx = -dy / d, ny = dx / d;
    if (nx * LUX + ny * LUY < 0) { nx = -nx; ny = -ny; }
    return bandGrad(ctx, (c.a.x + c.b.x) / 2, (c.a.y + c.b.y) / 2, nx, ny, r, c.pal);
  }
  function capOutline(ctx, c, ow) {
    ctx.fillStyle = c.line || c.pal.line; capPath(ctx, c.a.x, c.a.y, c.b.x, c.b.y, c.ra + ow, c.rb + ow); ctx.fill();
  }
  function capFill(ctx, c) {
    capPath(ctx, c.a.x, c.a.y, c.b.x, c.b.y, c.ra, c.rb); ctx.fillStyle = capGrad(ctx, c); ctx.fill();
  }
  /* a gradient over a polygon, along dir (towards the light) */
  function polyGrad(ctx, pts, P, dir) {
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, i;
    for (i = 0; i < pts.length; i++) { x0 = Math.min(x0, pts[i].x); x1 = Math.max(x1, pts[i].x); y0 = Math.min(y0, pts[i].y); y1 = Math.max(y1, pts[i].y); }
    var nx = dir ? dir[0] : LUX, ny = dir ? dir[1] : LUY, l = hyp(nx, ny); nx /= l; ny /= l;
    var ext = Math.abs(nx) * (x1 - x0) / 2 + Math.abs(ny) * (y1 - y0) / 2;
    return bandGrad(ctx, (x0 + x1) / 2, (y0 + y1) / 2, nx, ny, Math.max(ext, 1), P);
  }
  /* a soft fold in the cloth, or a crease in the skin */
  function crease(ctx, a, c, b, w, alpha, col) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = col || STY.fold; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y);
    if (c) ctx.quadraticCurveTo(c.x, c.y, b.x, b.y); else ctx.lineTo(b.x, b.y);
    ctx.stroke(); ctx.restore();
  }

  /* ---------- hand ---------- */

  /* The nail on the last bone of a finger, toe or thumb, if its back
     faces us. a3 -> b3: the bone; back: the way its nail faces; r: radius. */
  function nail(ctx, cam, a3, b3, back, r) {
    var face = V.dot(back, cam.tc), rs = r * cam.s;
    if (face < 0.35 || rs < 1.4) return;
    var c = cam.pr(V.add(V.lerp(a3, b3, 0.6), V.mul(back, r * 0.8)));
    var A = cam.pr(a3), B = cam.pr(b3), L2 = hyp(B.x - A.x, B.y - A.y), L3 = V.len(V.sub(b3, a3)) * cam.s;
    var along = Math.max(0.6, 0.66 * rs * Math.min(1, L2 / Math.max(L3, 1e-6) + 0.2)), across = Math.max(0.5, 0.6 * rs * Math.sqrt(face));
    ctx.beginPath(); ctx.ellipse(c.x, c.y, along, across, Math.atan2(B.y - A.y, B.x - A.x), 0, TAU);
    ctx.fillStyle = STY.nail; ctx.fill();
    ctx.lineWidth = Math.max(0.5, rs * 0.14); ctx.strokeStyle = STY.nailEdge; ctx.stroke();
  }

  function drawHand(ctx, cam, sk, sd, startT, opt, ow, halo) {
    var Hd = BODY.hand, h = sk.hands[sd], s = cam.s, pr = cam.pr, g = h.grip;
    var fr = Hd.fingerR, tr = Hd.thumbR, prims = [], rr = Hd.round * s;
    var owH = Math.min(ow, Math.max(0.5, fr * s * 0.2));
    var palmToUs = V.dot(h.N, cam.tc), palmPal = palmToUs > 0.25 ? STY.palm : STY.skin;
    function at(d, t, n) { return V.add(V.add(V.add(h.W, V.mul(h.D, d)), V.mul(h.T, t)), V.mul(h.N, n)); }

    var w0 = pr(V.lerp(sk.J['el' + sd], h.W, startT)), W = pr(h.W);
    function capOf(a, b, ra, rb, pal) { return { a: a, b: b, ra: ra * s, rb: rb * s, pal: pal }; }
    /* units drawn back to front: the wrist, the palm, the ball of the thumb,
       the thumb, four fingers; a finger is one smooth shape of three bones */
    var units = [];
    units.push({ z: (w0.d + W.d) / 2 - 0.012, wrist: true, caps: [capOf(w0, W, 0.0215, Hd.wristR, STY.skin)] });
    units.push({ z: pr(h.boxC).d, box: true, pts: h.box.map(pr), pal: palmPal });
    /* the thumb's nail faces out to the side when the hand is open, forwards in a fist */
    var T = h.thumb.map(pr);
    var tBack = V.norm(V.lerp(V.add(V.mul(h.N, -0.55), V.mul(h.T, 0.85)), V.add(V.mul(h.N, 0.9), V.mul(h.D, 0.35)), g));
    units.push({ z: (T[0].d + T[1].d) / 2 + 0.0012, caps: [capOf(T[0], T[1], tr * 1.45, tr * 1.08, palmPal)] });
    units.push({ z: (T[1].d + T[3].d) / 2 + 0.002, caps: [capOf(T[1], T[2], tr * 1.02, tr * 0.95, STY.skin), capOf(T[2], T[3], tr * 0.95, tr * 0.84, STY.skin)],
                 nail: [h.thumb[2], h.thumb[3], tBack, tr * 0.9] });
    var RAD = [1, 0.93, 0.86, 0.79];
    h.fingers.forEach(function (fg) {
      var P4 = fg.map(pr), caps = [], z = 0, i;
      for (i = 0; i < 3; i++) { caps.push(capOf(P4[i], P4[i + 1], fr * RAD[i], fr * RAD[i + 1], STY.skin)); z += (P4[i].d + P4[i + 1].d) / 6; }
      /* the back of the last bone, in the plane the finger bends in */
      var dir = V.norm(V.sub(fg[3], fg[2]));
      units.push({ z: z + 0.001, caps: caps, nail: [fg[2], fg[3], V.norm(V.sub(V.mul(h.D, V.dot(dir, h.N)), V.mul(h.N, V.dot(dir, h.D)))), fr * 0.82] });
    });
    units.sort(function (a, b) { return a.z - b.z; });

    function boxPath(u) { polyPath(ctx, convexHull(u.pts)); }
    function eachShape(fn) { units.forEach(function (u) { if (u.box) fn(u, null); else u.caps.forEach(function (c) { fn(u, c); }); }); }
    ctx.lineJoin = 'round';
    if (opt.aids) {   // a blue (right) or orange (left) glow round the hand
      ctx.fillStyle = COL[sd]; ctx.strokeStyle = COL[sd];
      eachShape(function (u, c) {
        if (u.wrist) return;
        if (!c) { boxPath(u); ctx.lineWidth = 2 * (rr + owH + halo); ctx.stroke(); ctx.fill(); }
        else { capPath(ctx, c.a.x, c.a.y, c.b.x, c.b.y, c.ra + owH + halo, c.rb + owH + halo); ctx.fill(); }
      });
    }
    /* one outline round the whole hand */
    ctx.fillStyle = STY.skin.line; ctx.strokeStyle = STY.skin.line;
    eachShape(function (u, c) {
      if (!c) { boxPath(u); ctx.lineWidth = 2 * (rr + owH); ctx.stroke(); ctx.fill(); }
      else { capPath(ctx, c.a.x, c.a.y, c.b.x, c.b.y, c.ra + owH, c.rb + owH); ctx.fill(); }
    });
    /* then each part; a soft line sets one finger off from the next */
    var soft = Math.max(0.5, owH * 0.7);
    units.forEach(function (u) {
      if (u.box) {
        var gr = polyGrad(ctx, convexHull(u.pts), u.pal);
        boxPath(u); ctx.strokeStyle = gr; ctx.lineWidth = 2 * rr; ctx.stroke(); ctx.fillStyle = gr; ctx.fill();
        /* an open palm turned to us shows its two main lines */
        if (palmToUs > 0.35 && g < 0.5 && s > 400) {
          var n = Hd.half + Hd.round * 0.9, w1 = Hd.knuckleHalf, L = Hd.palmL, al = 0.45 * Math.min(1, (palmToUs - 0.35) * 3);
          crease(ctx, pr(at(L * 0.8, -w1, n)), pr(at(L * 0.66, 0, n)), pr(at(L * 0.76, w1 * 0.7, n)), Math.max(0.6, s * 0.0011), al, STY.crease);
          crease(ctx, pr(at(L * 0.62, w1 * 0.95, n)), pr(at(L * 0.3, w1 * 0.55, n)), pr(at(0.008, w1 * 0.1, n)), Math.max(0.6, s * 0.0011), al, STY.crease);
        }
        return;
      }
      if (!u.wrist) {
        ctx.fillStyle = '#CF916E';
        u.caps.forEach(function (c) { capPath(ctx, c.a.x, c.a.y, c.b.x, c.b.y, c.ra + soft, c.rb + soft); ctx.fill(); });
      }
      u.caps.forEach(function (c) { capFill(ctx, c); });
      if (u.nail) nail(ctx, cam, u.nail[0], u.nail[1], u.nail[2], u.nail[3]);
    });
  }

  /* ---------- foot ---------- */

  function drawFoot(ctx, cam, sk, sd, startT, opt, ow, halo) {
    var Fd = BODY.foot, ft = sk.feet[sd], fp = ft.parts, s = cam.s, pr = cam.pr, P = STY.skin;
    var a0 = pr(V.lerp(sk.J['knee' + sd], ft.ankle, startT)), A = pr(ft.ankle);
    function c(a, b, ra, rb) { return { a: a, b: b, ra: ra * s, rb: rb * s, pal: P, line: P.line }; }
    var body = [
      c(a0, A, 0.027, Fd.ankleR),
      c(A, pr(fp.ballC), Fd.ankleR, Fd.instepR),
      c(pr(fp.heel), pr(fp.ballM), Fd.heelR, Fd.ballR),
      c(pr(fp.heel), pr(fp.ballL), Fd.heelR * 0.9, Fd.latR)
    ];
    var bodyZ = pr(fp.mid).d;
    var toes = fp.toes.map(function (t) {
      var a = pr(t.a), b = pr(t.b), q = c(a, b, t.r, t.r * 0.88);
      q.z = (a.d + b.d) / 2; q.t = t; return q;
    });
    var owT = Math.min(ow, Math.max(0.6, 0.009 * s * 0.25));
    if (opt.aids) {   // a blue (right) or orange (left) glow round the foot
      ctx.fillStyle = COL[sd];
      body.slice(1).concat(toes).forEach(function (q) { capPath(ctx, q.a.x, q.a.y, q.b.x, q.b.y, q.ra + ow + halo, q.rb + ow + halo); ctx.fill(); });
    }
    function toe(q) { capOutline(ctx, q, owT); capFill(ctx, q); nail(ctx, cam, q.t.a, q.t.b, ft.U, q.t.r * 0.85); }
    toes.forEach(function (q) { if (q.z < bodyZ) toe(q); });
    body.forEach(function (q) { capOutline(ctx, q, ow); });
    body.forEach(function (q) { capFill(ctx, q); });
    toes.forEach(function (q) { if (q.z >= bodyZ) toe(q); });
  }

  /* ---------- head ---------- */

  /* Height of the hairline (degrees above the eyes) all round the head;
     az 0 = the middle of the forehead. The fringe falls in five soft locks. */
  function hairline(az) {
    var a = Math.abs(az), e;
    if (a < 50) e = Rig.mix(31, 21, a / 50);
    else if (a < 92) e = Rig.mix(21, 5, (a - 50) / 42);
    else if (a < 128) e = Rig.mix(5, -14, (a - 92) / 36);
    else e = Rig.mix(-14, -30, (a - 128) / 52);
    if (a < 60) {
      var ph = (az + 60) / 24, fr = ph - Math.floor(ph), tip = 1 - Math.abs(fr - 0.5) * 2;
      e -= Math.pow(tip, 1.5) * 10 * (1 - a / 60 * 0.35);
    }
    return e;
  }
  function inHair(v) {
    var el = Math.asin(Rig.clamp(v[1], -1, 1)) / DEG, az = Math.atan2(v[0], v[2]) / DEG;
    return el > hairline(az);
  }
  /* Where the hairline crosses the outline of the head. */
  function edgePt(hid, vis) {
    var k = hid[2] / (hid[2] - vis[2]);
    var x = hid[0] + (vis[0] - hid[0]) * k, y = hid[1] + (vis[1] - hid[1]) * k, l = Math.sqrt(x * x + y * y) || 1;
    return [x / l, y / l, 0];
  }
  /* The visible part of the hair as an outline on the unit disc. */
  function hairShape(cs, toLocal) {
    var N = 120, pts = [], i, az, el, ca, nVis = 0;
    for (i = 0; i < N; i++) {
      az = -180 + 360 * i / N; el = hairline(az); ca = Math.cos(el * DEG);
      pts.push(cs(Math.sin(az * DEG) * ca, Math.sin(el * DEG), Math.cos(az * DEG) * ca));
      if (pts[i][2] >= 0) nVis++;
    }
    if (nVis === N) return pts;
    if (nVis === 0) {
      if (!inHair(toLocal(0, 0, 1))) return [];
      var circ = [];
      for (i = 0; i < 48; i++) circ.push([Math.cos(i / 48 * TAU), Math.sin(i / 48 * TAU), 0]);
      return circ;
    }
    var i0 = 0;
    for (i = 0; i < N; i++) if (pts[i][2] >= 0 && pts[(i + N - 1) % N][2] < 0) { i0 = i; break; }
    var out = [edgePt(pts[(i0 + N - 1) % N], pts[i0])];
    i = i0;
    while (pts[i % N][2] >= 0 && out.length < N + 2) { out.push(pts[i % N]); i++; }
    out.push(edgePt(pts[i % N], pts[(i - 1 + N) % N]));
    /* close along the outline of the head, on the side where the hair is */
    var s0 = out[out.length - 1], e0 = out[0];
    var th0 = Math.atan2(s0[1], s0[0]), th1 = Math.atan2(e0[1], e0[0]);
    var dth = ((th1 - th0) % TAU + TAU) % TAU, mid = th0 + dth / 2;
    if (!inHair(toLocal(Math.cos(mid), Math.sin(mid), 0))) dth -= TAU;
    for (i = 1; i < 24; i++) out.push([Math.cos(th0 + dth * i / 24), Math.sin(th0 + dth * i / 24), 0]);
    return out;
  }

  function drawHead(ctx, cam, sk, ow, hair) {
    var H = sk.head, C = cam.pr(H.c), Rp = BODY.headR * cam.s, i, d, c;
    hair = hair || STY.hair;
    var JC = cam.pr(sk.J.jaw), JR = BODY.jaw.r * cam.s, SK = STY.skin;
    /* head-local direction -> [screen right, screen up, towards camera] */
    function cs(lx, uy, fz) {
      var w = [H.l[0] * lx + H.u[0] * uy + H.f[0] * fz, H.l[1] * lx + H.u[1] * uy + H.f[1] * fz, H.l[2] * lx + H.u[2] * uy + H.f[2] * fz];
      return [V.dot(w, cam.r), V.dot(w, cam.u), V.dot(w, cam.tc)];
    }
    function toLocal(x, y, z) {
      var w = [cam.r[0] * x + cam.u[0] * y + cam.tc[0] * z, cam.r[1] * x + cam.u[1] * y + cam.tc[1] * z, cam.r[2] * x + cam.u[2] * y + cam.tc[2] * z];
      return [V.dot(w, H.l), V.dot(w, H.u), V.dot(w, H.f)];
    }
    /* az towards the child's left, el up, both in degrees */
    function dc(az, el) { var a = az * DEG, e = el * DEG; return cs(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); }
    function at(v, m) { return { x: C.x + v[0] * Rp * m, y: C.y - v[1] * Rp * m }; }
    function oval(c, rx, ry, f) { ctx.beginPath(); ctx.ellipse(c.x, c.y, Math.max(rx, 0.1), Math.max(ry, 0.1), 0, 0, TAU); ctx.fillStyle = f; ctx.fill(); }
    function ear(e) {
      var c = at(e, e[2] > 0.2 ? 0.94 : 1.0), ex = 0.15 * Rp * Math.max(0.45, Math.abs(e[2])), ey = 0.2 * Rp;
      oval(c, ex + ow, ey + ow, SK.line);
      ctx.beginPath(); ctx.ellipse(c.x, c.y, ex, ey, 0, 0, TAU); ctx.fillStyle = ballGrad(ctx, c.x, c.y, ey, SK); ctx.fill();
      ctx.strokeStyle = rgb(SK.core); ctx.lineWidth = Math.max(0.8, 0.03 * Rp);
      ctx.beginPath(); ctx.ellipse(c.x, c.y, ex * 0.5, ey * 0.52, 0, 0.3 * Math.PI, 1.6 * Math.PI); ctx.stroke();
    }
    var ears = [dc(92, -6), dc(-92, -6)], nose = dc(0, -17);
    /* the head turned away from us hides the face; the gaze shifts the eyes */
    var gx = V.dot(H.f, cam.r), gy = V.dot(H.f, cam.u);

    /* behind the head: an ear on the far side, and the tip of the nose in profile */
    ears.forEach(function (e) { if (e[2] < -0.3) ear(e); });
    if (nose[2] > -0.2 && nose[2] < 0.8) {
      c = at(nose, 1.0);
      oval(c, 0.075 * Rp + ow, 0.08 * Rp + ow, SK.line);
      ctx.beginPath(); ctx.ellipse(c.x, c.y, 0.075 * Rp, 0.08 * Rp, 0, 0, TAU); ctx.fillStyle = rgb(SK.mid); ctx.fill();
    }

    /* head and jaw as one shape, one rounded light */
    function headPath() {
      ctx.beginPath(); ctx.arc(C.x, C.y, Rp, 0, TAU);
      ctx.moveTo(JC.x + JR, JC.y); ctx.arc(JC.x, JC.y, JR, 0, TAU);
    }
    ctx.beginPath(); ctx.arc(C.x, C.y, Rp + ow, 0, TAU);
    ctx.moveTo(JC.x + JR + ow, JC.y); ctx.arc(JC.x, JC.y, JR + ow, 0, TAU);
    ctx.fillStyle = SK.line; ctx.fill();
    var hg = ctx.createRadialGradient(C.x + LUX * Rp * 0.42, C.y + LUY * Rp * 0.38, Rp * 0.08, C.x, C.y + Rp * 0.12, Rp * 1.32);
    hg.addColorStop(0, rgb(SK.hi)); hg.addColorStop(0.45, rgb(SK.mid)); hg.addColorStop(0.8, rgb(SK.lo)); hg.addColorStop(1, rgb(SK.core));
    headPath(); ctx.fillStyle = hg; ctx.fill();

    /* face */
    [1, -1].forEach(function (sg) {
      d = dc(40 * sg, -24);
      if (d[2] > 0.25) {
        c = at(d, 0.97);
        var br = 0.13 * Rp, bg = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, br);
        bg.addColorStop(0, STY.blush); bg.addColorStop(1, 'rgba(240,120,110,0)');
        ctx.beginPath(); ctx.ellipse(c.x, c.y, br * Math.sqrt(d[2]), br * 0.75, 0, 0, TAU); ctx.fillStyle = bg; ctx.fill();
      }
    });
    [1, -1].forEach(function (sg) {
      /* eyes: almond shaped, white, a brown iris that looks where the head looks */
      d = dc(21 * sg, -6);
      if (d[2] > 0.12) {
        var sq = Math.max(0.22, d[2]), rx = 0.118 * Rp * sq, ry = 0.064 * Rp;
        c = at(d, 0.99);
        var eyePath = function () {
          ctx.beginPath(); ctx.moveTo(c.x - rx, c.y + 0.004 * Rp);
          ctx.quadraticCurveTo(c.x - rx * 0.15, c.y - ry * 1.7, c.x + rx, c.y - 0.004 * Rp);
          ctx.quadraticCurveTo(c.x + rx * 0.1, c.y + ry * 1.3, c.x - rx, c.y + 0.004 * Rp);
          ctx.closePath();
        };
        eyePath(); ctx.fillStyle = STY.eye.white; ctx.fill();
        ctx.save(); eyePath(); ctx.clip();
        var ir = 0.058 * Rp, ix = c.x + gx * 0.035 * Rp, iy = c.y + 0.006 * Rp - gy * 0.02 * Rp;
        var ig = ctx.createRadialGradient(ix - ir * 0.2, iy - ir * 0.25, ir * 0.1, ix, iy, ir);
        ig.addColorStop(0, STY.eye.iris); ig.addColorStop(1, STY.eye.irisDark);
        ctx.beginPath(); ctx.ellipse(ix, iy, ir * Math.max(0.45, sq), ir, 0, 0, TAU); ctx.fillStyle = ig; ctx.fill();
        oval({ x: ix, y: iy }, 0.026 * Rp * Math.max(0.45, sq), 0.026 * Rp, STY.eye.pupil);
        oval({ x: ix - 0.02 * Rp * sq, y: iy - 0.022 * Rp }, 0.014 * Rp, 0.014 * Rp, 'rgba(255,255,255,0.9)');
        /* the upper lid casts a little shadow on the eye */
        ctx.fillStyle = 'rgba(120,70,50,0.18)'; ctx.fillRect(c.x - rx, c.y - ry * 1.2, rx * 2, ry * 0.55);
        ctx.restore();
        ctx.strokeStyle = STY.eye.lid; ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(1, 0.026 * Rp);
        ctx.beginPath(); ctx.moveTo(c.x - rx * 1.04, c.y + 0.006 * Rp);
        ctx.quadraticCurveTo(c.x - rx * 0.15, c.y - ry * 1.72, c.x + rx * 1.08, c.y - 0.008 * Rp); ctx.stroke();
        ctx.globalAlpha = 0.3; ctx.lineWidth = Math.max(0.6, 0.012 * Rp);
        ctx.beginPath(); ctx.moveTo(c.x - rx * 0.8, c.y + ry * 0.55); ctx.quadraticCurveTo(c.x, c.y + ry * 0.95, c.x + rx * 0.85, c.y + ry * 0.4); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      /* eyebrows: thin, softly arched */
      d = dc(22 * sg, 14);
      if (d[2] > 0.15) {
        c = at(d, 0.99);
        var bw = 0.12 * Rp * Math.max(0.3, d[2]);
        ctx.strokeStyle = STY.brow; ctx.globalAlpha = 0.88; ctx.lineWidth = Math.max(1, 0.03 * Rp); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(c.x - bw, c.y + 0.016 * Rp); ctx.quadraticCurveTo(c.x - bw * 0.1, c.y - 0.03 * Rp, c.x + bw, c.y + 0.008 * Rp); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    });
    if (nose[2] > 0.4) {
      /* nose from the front: the shadow under it, two nostrils, the lit tip */
      var nq = Math.max(0.3, nose[2]);
      c = at(nose, 0.99);
      ctx.beginPath(); ctx.ellipse(c.x + 0.012 * Rp, c.y + 0.05 * Rp, 0.07 * Rp * nq, 0.028 * Rp, 0, 0, TAU);
      ctx.fillStyle = 'rgba(176,98,68,0.22)'; ctx.fill();
      [-1, 1].forEach(function (k) { oval({ x: c.x + k * 0.032 * Rp * nq, y: c.y + 0.036 * Rp }, 0.014 * Rp * nq, 0.01 * Rp, 'rgba(120,58,40,0.55)'); });
      oval({ x: c.x - 0.012 * Rp, y: c.y - 0.006 * Rp }, 0.03 * Rp * nq, 0.022 * Rp, 'rgba(255,240,226,0.55)');
      ctx.strokeStyle = 'rgba(176,98,68,0.35)'; ctx.lineWidth = Math.max(0.7, 0.014 * Rp);
      ctx.beginPath(); ctx.moveTo(c.x + 0.03 * Rp * nq, c.y - 0.12 * Rp); ctx.quadraticCurveTo(c.x + 0.05 * Rp * nq, c.y - 0.03 * Rp, c.x + 0.045 * Rp * nq, c.y + 0.02 * Rp); ctx.stroke();
    }
    d = dc(0, -33);
    if (d[2] > 0.1) {
      /* a closed, friendly smile */
      var sq2 = Math.max(0.3, d[2]), mw = 0.15 * Rp * sq2;
      c = at(d, 0.975);
      c.x += (1 - Math.min(1, d[2] / 0.5)) * mw * (d[0] > 0 ? -1 : 1);
      oval({ x: c.x, y: c.y + 0.05 * Rp }, mw * 0.52, 0.022 * Rp, STY.lipLight);
      ctx.strokeStyle = STY.lip; ctx.lineWidth = Math.max(1, 0.026 * Rp); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(c.x - mw, c.y - 0.012 * Rp); ctx.quadraticCurveTo(c.x, c.y + 0.06 * Rp, c.x + mw, c.y - 0.012 * Rp); ctx.stroke();
    }

    /* hair: rounded light, then strands combed from the crown */
    var poly = hairShape(cs, toLocal);
    if (poly.length) {
      var hairPath = function () {
        ctx.beginPath();
        for (i = 0; i < poly.length; i++) {
          var x = C.x + poly[i][0] * Rp * 1.05, y = C.y - poly[i][1] * Rp * 1.05;
          if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.closePath();
      };
      hairPath(); ctx.lineJoin = 'round'; ctx.strokeStyle = hair.line; ctx.lineWidth = ow * 1.8; ctx.stroke();
      var hgr = ctx.createRadialGradient(C.x + LUX * Rp * 0.45, C.y + LUY * Rp * 0.62, Rp * 0.05, C.x, C.y, Rp * 1.12);
      hgr.addColorStop(0, hair.shine); hgr.addColorStop(0.42, hair.light); hgr.addColorStop(1, hair.dark);
      hairPath(); ctx.fillStyle = hgr; ctx.fill();
      if (Rp > 9) {
        ctx.save(); hairPath(); ctx.clip();
        ctx.lineCap = 'round';
        for (var az = -176; az < 180; az += 9) {
          var p0 = dc(az * 0.15, 84), p1 = dc(az * 0.7, 60), p2 = dc(az, Math.max(hairline(az) + 2, -40));
          if (p0[2] < 0 || p1[2] < 0.02 || p2[2] < 0.02) continue;
          var q0 = at(p0, 1.03), q1 = at(p1, 1.05), q2 = at(p2, 1.03);
          ctx.globalAlpha = 0.38; ctx.strokeStyle = hair.dark; ctx.lineWidth = Math.max(0.7, 0.016 * Rp);
          ctx.beginPath(); ctx.moveTo(q0.x, q0.y); ctx.quadraticCurveTo(q1.x, q1.y, q2.x, q2.y); ctx.stroke();
          ctx.globalAlpha = 0.22; ctx.strokeStyle = hair.shine;
          ctx.beginPath(); ctx.moveTo(q0.x + 0.02 * Rp, q0.y); ctx.quadraticCurveTo(q1.x + 0.025 * Rp, q1.y, q2.x + 0.02 * Rp, q2.y); ctx.stroke();
        }
        ctx.restore();
      }
    }
    /* ears seen from the front stand out at the sides of the head */
    ears.forEach(function (e) { if (e[2] >= -0.3) ear(e); });
  }

  /* ---------- the character ---------- */

  /* opt: aids (glow on hands and feet), only: 'feet', limb: 'armL' etc. */
  function drawFigure(ctx, cam, sk, opt) {
    var J = sk.J, s = cam.s, parts = [], P = {}, k;
    for (k in J) P[k] = cam.pr(J[k]);
    var ow = Rig.clamp(s * 0.0042, 0.8, 2), halo = Rig.clamp(s * 0.013, 2.2, 5), fw = Math.max(0.8, s * 0.0042);
    var dRef = P.pelvis.d, R = sk.rings;

    function far(d) { return Rig.clamp(0.22 - (d - dRef) / 0.45, 0, 1); }
    function gi(d) { return mixP(STY.gi, STY.giFar, far(d)); }
    function cap(a, b, ra, rb, pal) { return { a: a, b: b, ra: ra * s, rb: rb * s, pal: pal, line: STY.gi.line }; }
    function angleOf(a, b) { return Math.acos(Rig.clamp(V.dot(V.norm(a), V.norm(b)), -1, 1)) / DEG; }
    /* folds on the inside of a bent elbow or knee: A, Jt, B are the joints
       around the bend (3D); r the cloth's radius on screen */
    function bendFolds(A3, J3, B3, r, amt) {
      var flex = 180 - angleOf(V.sub(A3, J3), V.sub(B3, J3)), kk = Rig.clamp((flex - 25) / 60, 0, 1) * (amt || 1);
      if (kk <= 0.02) return;
      var j = cam.pr(J3), a = cam.pr(A3), b = cam.pr(B3);
      var la = hyp(a.x - j.x, a.y - j.y), lb = hyp(b.x - j.x, b.y - j.y);
      if (la < 1 || lb < 1) return;
      var ix = (a.x - j.x) / la + (b.x - j.x) / lb, iy = (a.y - j.y) / la + (b.y - j.y) / lb, li = hyp(ix, iy);
      if (li < 0.25) return;
      ix /= li; iy /= li;
      var px = -iy, py = ix;
      [-0.55, 0, 0.55].forEach(function (f) {
        var st = { x: j.x + ix * r * 0.15 + px * r * f * 0.35, y: j.y + iy * r * 0.15 + py * r * f * 0.35 };
        var en = { x: j.x + ix * r * 0.95 + px * r * f, y: j.y + iy * r * 0.95 + py * r * f };
        var md = { x: (st.x + en.x) / 2 + px * r * 0.12, y: (st.y + en.y) / 2 + py * r * 0.12 };
        crease(ctx, st, md, en, fw, 0.5 * kk);
      });
    }
    /* the stitched hem near the open end of a sleeve or trouser leg */
    function hemLine(A3, B3, r) {
      var a = cam.pr(A3), b = cam.pr(B3), dx = b.x - a.x, dy = b.y - a.y, l = hyp(dx, dy);
      if (l < 4) return;
      var c = cam.pr(V.lerp(A3, B3, 0.9)), nx = -dy / l * r * s, ny = dx / l * r * s;
      var bend = { x: c.x + dx / l * r * s * 0.22, y: c.y + dy / l * r * s * 0.22 };
      crease(ctx, { x: c.x + nx * 0.92, y: c.y + ny * 0.92 }, bend, { x: c.x - nx * 0.92, y: c.y - ny * 0.92 }, fw, 0.45);
    }

    /* arms: loose sleeves to the middle of the forearm */
    ['L', 'R'].forEach(function (sd) {
      var sh = P['sh' + sd], el = P['el' + sd], hand = sk.hands[sd], limb = 'arm' + sd;
      var cuff3 = V.lerp(J['el' + sd], J['wr' + sd], 0.7), cuff = cam.pr(cuff3);
      var dU = (sh.d + el.d) / 2 + 0.03, dF = (el.d + cuff.d) / 2 + 0.03, dH = cam.pr(hand.c).d + 0.035;
      /* the sleeve starts a little down the arm, so the shoulder stays a smooth slope */
      var sh2 = cam.pr(V.lerp(J['sh' + sd], J['el' + sd], 0.15));
      parts.push({ depth: dU, group: limb, limb: limb, shapes: [cap(sh2, el, 0.05, 0.05, gi(dU))] });
      var open = V.dot(hand.frame.f, cam.tc);
      var sleeve = { depth: dF, group: limb, limb: limb, shapes: [cap(el, cuff, 0.05, 0.054, gi(dF))] };
      sleeve.post = function () {
        bendFolds(J['sh' + sd], J['el' + sd], cuff3, 0.052 * s);
        hemLine(J['el' + sd], cuff3, 0.054);
        /* looking into the sleeve: its dark opening, with the wrist inside */
        if (open > 0.1) drawOpening(ctx, cam, cuff3, hand.frame.f, 0.045, open);
      };
      parts.push(sleeve);
      parts.push({ depth: dH, limb: limb, custom: function () { drawHand(ctx, cam, sk, sd, dH > dF ? 0.7 : 0.6, opt, ow, halo); } });
    });

    /* legs: wide trousers to just above the ankle */
    /* Legs. Thigh and shin are one piece of cloth under a single outline,
       so the knee never shows a seam. A raised thigh (a kick) starts lower
       down: its top is drawn under the jacket, which drapes over it. */
    var thighD = {}, legD = {}, roots = {};
    ['L', 'R'].forEach(function (sd) {
      var hp = P['hip' + sd], kn = P['knee' + sd], limb = 'leg' + sd, hip3 = J['hip' + sd], kn3 = J['knee' + sd];
      var raised = kn3[1] > hip3[1] - 0.08;
      var start = raised ? cam.pr(V.lerp(hip3, kn3, 0.4)) : hp;
      var hem3 = V.lerp(J['knee' + sd], J['ankle' + sd], 0.86), hem = cam.pr(hem3);
      var dT = (start.d + kn.d) / 2, dS = (kn.d + hem.d) / 2, dFt = cam.pr(sk.feet[sd].parts.mid).d - 0.004;
      var dL = (dT + dS) / 2;
      thighD[sd] = dT; legD[sd] = dL;
      /* the inner side of the thigh a third of the way down: where the crotch meets it */
      var mid3 = [sk.pelvis[0], hip3[1], sk.pelvis[2]], med = V.norm(V.sub(mid3, hip3));
      roots[sd] = { raised: raised, a: hp, b: cam.pr(V.lerp(hip3, kn3, 0.47)), drape: cam.pr(V.lerp(hip3, kn3, 0.24)),
                    inner: cam.pr(V.add(V.lerp(hip3, kn3, 0.36), V.mul(med, 0.05))) };
      var leg = { depth: dL, group: limb, limb: limb, shapes: [cap(start, kn, 0.078, 0.068, gi(dT)), cap(kn, hem, 0.068, 0.066, gi(dS))] };
      leg.post = function () {
        bendFolds(J['hip' + sd], J['knee' + sd], hem3, 0.068 * s, 0.85);
        hemLine(J['knee' + sd], hem3, 0.066);
      };
      parts.push(leg);
      parts.push({ depth: dFt, limb: limb, foot: true, custom: function () { drawFoot(ctx, cam, sk, sd, dFt > dS ? 0.86 : 0.78, opt, ow, halo); } });
    });

    /* trunk */
    function ringPt(r, deg, grow) {
      var l = Rig.left(r.yaw), f = Rig.fwd(r.yaw), a = deg * DEG, sa = Math.sin(a), ca = Math.cos(a), g = grow || 0;
      return [r.c[0] + l[0] * (r.a + g) * sa + f[0] * (r.b + g) * ca, r.c[1], r.c[2] + l[2] * (r.a + g) * sa + f[2] * (r.b + g) * ca];
    }
    function ringFacing(r, deg) {
      var l = Rig.left(r.yaw), f = Rig.fwd(r.yaw), a = deg * DEG, sa = Math.sin(a) / r.a, ca = Math.cos(a) / r.b;
      return (l[0] * sa + f[0] * ca) * cam.tc[0] + (l[2] * sa + f[2] * ca) * cam.tc[2];
    }
    /* A point on the trunk; if it is on the far side, slide it round to the
       edge of the silhouette. */
    function surf(r, deg) {
      var a = deg, n = 0, toward = deg > 90 && deg < 270 ? 180 : 0;
      while (n < 16 && ringFacing(r, a) < 0.2) { a += a > toward ? -6 : 6; n++; }
      return cam.pr(ringPt(r, a));
    }
    function hullOf(list, grow) {
      var pts = [], i, q;
      for (i = 0; i < list.length; i++) for (q = 0; q < 16; q++) pts.push(cam.pr(ringPt(list[i], q * 22.5, grow)));
      return convexHull(pts);
    }
    function shifted(r, dy) { return { c: [r.c[0], r.c[1] + dy, r.c[2]], yaw: r.yaw, a: r.a, b: r.b }; }
    function polyShade(pts, pal, dir) {
      ctx.lineJoin = 'round';
      polyPath(ctx, pts); ctx.strokeStyle = pal.line || STY.gi.line; ctx.lineWidth = ow * 2; ctx.stroke();
      polyPath(ctx, pts); ctx.fillStyle = polyGrad(ctx, pts, pal, dir || [LUX, LUY * 0.35]); ctx.fill();
    }
    /* a band of cloth (lapel, collar) with a row of stitching */
    function band(pts, w) {
      var L = STY.lapel;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      linePath(ctx, pts); ctx.strokeStyle = STY.gi.line; ctx.lineWidth = w + 2 * ow; ctx.stroke();
      linePath(ctx, pts); ctx.strokeStyle = rgb(L.lo); ctx.lineWidth = w; ctx.stroke();
      linePath(ctx, pts); ctx.strokeStyle = rgb(L.mid); ctx.lineWidth = w * 0.7; ctx.stroke();
      ctx.save(); ctx.globalAlpha = 0.4; linePath(ctx, pts); ctx.strokeStyle = STY.fold; ctx.lineWidth = Math.max(0.6, ow * 0.5); ctx.stroke(); ctx.restore();
    }
    function seam(a, b, al) { crease(ctx, a, null, b, ow, al || 0.7, STY.gi.line); }

    var torsoD = (cam.pr(R[1].c).d + cam.pr(R[4].c).d) / 2;
    var chestFacing = V.dot(Rig.fwd(sk.chestYaw), cam.tc);

    parts.push({ depth: torsoD, custom: function () {
      /* the jacket's shoulders reach out to meet the sleeves */
      var tp = [], i2, q2;
      [R[1], R[2], R[3], R[4], R[5]].forEach(function (r) { for (q2 = 0; q2 < 16; q2++) tp.push(cam.pr(ringPt(r, q2 * 22.5))); });
      ['L', 'R'].forEach(function (sd) {
        var c3 = V.add(J['sh' + sd], [0, -0.012, 0]);
        for (i2 = 0; i2 < 12; i2++) { var an = i2 / 12 * TAU; tp.push(cam.pr(V.add(c3, [Math.cos(an) * 0.042, Math.sin(an) * 0.042, 0]))); }
      });
      polyShade(convexHull(tp), gi(torsoD));
      if (chestFacing > -0.25) {
        /* the lapels: the left one crosses over the right one */
        var wB = 0.027 * s, nL = surf(R[5], 62), nR = surf(R[5], -62), sL = surf(R[4], 30), sR = surf(R[4], -30);
        var X = surf(R[3], -2), wL = surf(R[2], 40), wR = surf(R[2], -40), q;
        ctx.beginPath(); ctx.moveTo(nL.x, nL.y); ctx.lineTo(sL.x, sL.y); ctx.lineTo(X.x, X.y); ctx.lineTo(sR.x, sR.y); ctx.lineTo(nR.x, nR.y);
        [-30, 0, 30].forEach(function (a) { q = surf(R[5], a); ctx.lineTo(q.x, q.y); });
        ctx.closePath(); ctx.fillStyle = rgb(STY.neck.lo); ctx.fill();
        band([nR, sR, X, wL], wB);
        band([nL, sL, X, wR], wB);
        /* the jacket gathers a little above the belt and under the arms */
        if (chestFacing > 0.2) [1, -1].forEach(function (sg) {
          crease(ctx, surf(shifted(R[2], 0.03), 18 * sg), surf(shifted(R[2], 0.07), 40 * sg), surf(shifted(R[3], -0.03), 66 * sg), fw, 0.32);
          crease(ctx, surf(shifted(R[3], 0.05), 78 * sg), surf(shifted(R[3], 0.0), 70 * sg), surf(shifted(R[2], 0.06), 60 * sg), fw, 0.28);
        });
      } else {
        /* from behind: the collar round the neck, the seam down the back, two soft folds */
        var col = [], a;
        for (a = 110; a <= 250; a += 20) col.push(surf(R[5], a));
        band(col, 0.025 * s);
        seam(surf(R[4], 180), surf(R[2], 180));
        [1, -1].forEach(function (sg) { crease(ctx, surf(shifted(R[4], -0.03), 180 + 55 * sg), surf(R[3], 180 + 40 * sg), surf(shifted(R[2], 0.04), 180 + 22 * sg), fw, 0.3); });
      }
    } });

    /* The jacket below the belt hangs over the tops of the thighs. */
    var skirtD = torsoD + 0.09;
    ['L', 'R'].forEach(function (sd) { if (!roots[sd].raised) skirtD = Math.max(skirtD, legD[sd] + 0.004); });
    /* The trousers' seat, behind both legs: from the hips down to the crotch,
       which hangs between the thighs as one soft curve. */
    var pf = Rig.fwd(sk.pelvisYaw);
    parts.push({ depth: Math.min(legD.L, legD.R) - 0.002, custom: function () {
      var pal = gi(torsoD), pts = [], q, i3;
      function ring(c, r, n) { for (var k = 0; k < n; k++) { var an = k / n * TAU; pts.push({ x: c.x + Math.cos(an) * r, y: c.y + Math.sin(an) * r }); } }
      for (q = 0; q < 16; q++) pts.push(cam.pr(ringPt(R[1], q * 22.5, 0.004)));
      var cr = cam.pr([sk.pelvis[0], sk.pelvis[1] - 0.125, sk.pelvis[2]]);
      ring(cr, 0.04 * s, 10);
      ['L', 'R'].forEach(function (sd) { if (!roots[sd].raised) ring(roots[sd].inner, 0.035 * s, 8); });
      /* no outline, and in shadow: the cloth deep between the legs */
      var seat = convexHull(pts), deep = { hi: pal.mid, mid: pal.lo, lo: pal.core, core: mixC(pal.core, [150, 160, 185], 0.4) };
      polyPath(ctx, seat); ctx.fillStyle = polyGrad(ctx, seat, deep, [LUX, LUY * 0.35]); ctx.fill();
      /* seen from behind: the seam down the seat */
      if (V.dot(pf, cam.tc) < -0.2) seam(cam.pr(ringPt(R[1], 180)), cr, 0.5);
    } });
    /* the top of a raised thigh, tucked under the jacket */
    ['L', 'R'].forEach(function (sd) {
      if (!roots[sd].raised) return;
      parts.push({ depth: skirtD - 0.0005, group: 'root' + sd, shapes: [{ a: roots[sd].a, b: roots[sd].b, ra: 0.078 * s, rb: 0.076 * s, pal: gi(torsoD), line: STY.gi.line }] });
    });

    parts.push({ depth: skirtD, custom: function () {
      var w = R[2];
      /* the jacket falls over the tops of the thighs, so a raised knee lifts it */
      var jp = [], q2, i4;
      [R[0], R[1], R[2]].forEach(function (r) { for (q2 = 0; q2 < 16; q2++) jp.push(cam.pr(ringPt(r, q2 * 22.5))); });
      ['L', 'R'].forEach(function (sd) {
        [[roots[sd].drape, 0.064], [roots[sd].a, 0.082]].forEach(function (cq) {
          for (i4 = 0; i4 < 10; i4++) { var an = i4 / 10 * TAU; jp.push({ x: cq[0].x + Math.cos(an) * cq[1] * s, y: cq[0].y + Math.sin(an) * cq[1] * s }); }
        });
      });
      polyShade(convexHull(jp), gi(torsoD));
      if (chestFacing > -0.1) seam(surf(w, -40), surf(R[0], -32));      // the front edge of the jacket
      /* side vents at the hem, and folds where the cloth gathers under the belt */
      [90, -90].forEach(function (a) {
        if (ringFacing(R[0], a) > 0.15) seam(cam.pr(ringPt(R[0], a)), cam.pr(ringPt(shifted(R[0], 0.07), a)), 0.55);
      });
      if (chestFacing > 0.1) [-62, -22, 26, 64].forEach(function (a) {
        crease(ctx, surf(shifted(w, -0.035), a), null, surf(shifted(R[1], -0.025), a + (a > 0 ? 8 : -8)), fw, 0.26);
      });
      /* the belt, wrapped twice round the waist */
      var bh = hullOf([shifted(w, 0.022), shifted(w, -0.022)], 0.008);
      polyShade(bh, STY.belt);
      var mid = [], a;
      for (a = -84; a <= 84; a += 12) if (ringFacing(w, a) > 0.15) mid.push(cam.pr(ringPt(w, a, 0.0085)));
      if (mid.length > 1) { ctx.save(); ctx.globalAlpha = 0.35; linePath(ctx, mid); ctx.strokeStyle = STY.fold; ctx.lineWidth = fw; ctx.stroke(); ctx.restore(); }
      /* the knot in front, both ends hanging down */
      var wf = Rig.fwd(w.yaw), lat = Rig.left(w.yaw);
      if (V.dot(wf, cam.tc) > -0.15) {
        var K3 = V.add(ringPt(w, 0, 0.008), V.mul(wf, 0.012)), up = [0, 1, 0];
        [1, -1].forEach(function (sg) {
          var E3 = V.add(V.add(K3, [0, -0.125, 0]), V.add(V.mul(lat, 0.032 * sg), V.mul(wf, 0.016)));
          var h0 = V.mul(lat, 0.0175), h1 = V.mul(lat, 0.0175 + 0.003 * sg);
          polyShade([cam.pr(V.add(K3, h0)), cam.pr(V.add(E3, h1)), cam.pr(V.sub(E3, h1)), cam.pr(V.sub(K3, h0))], STY.belt, [LUX, 0]);
        });
        var kx = V.mul(lat, 0.024), ky = V.mul(up, 0.021), kz = V.mul(wf, 0.006);
        var knot = [V.add(V.add(K3, kx), ky), V.sub(V.add(K3, ky), kx), V.sub(V.sub(K3, kx), ky), V.sub(V.add(K3, kx), ky)].map(function (p) { return cam.pr(V.add(p, kz)); });
        polyShade(knot, STY.belt, [LUX, LUY]);
        crease(ctx, cam.pr(V.add(V.add(K3, ky), kz)), null, cam.pr(V.add(V.sub(K3, ky), kz)), fw, 0.4);
      }
    } });

    /* neck and head */
    var neckTop = cam.pr([J.head[0], J.head[1] - BODY.headR * 0.55, J.head[2]]);
    parts.push({ depth: P.neck.d + 0.02, group: 'neck',
                 shapes: [{ a: P.neck, b: neckTop, ra: 0.037 * s, rb: 0.034 * s, pal: STY.neck, line: STY.skin.line }] });
    parts.push({ depth: P.head.d + 0.05, custom: function () { drawHead(ctx, cam, sk, ow, opt.style && opt.style.hair); } });

    if (opt.only === 'feet') parts = parts.filter(function (p) { return p.foot; });
    if (opt.limb) parts = parts.filter(function (p) { return p.limb === opt.limb; });

    /* back to front; neighbouring pieces of one limb share an outline */
    parts.sort(function (a, b) { return a.depth - b.depth; });
    var i = 0, j, m;
    while (i < parts.length) {
      if (parts[i].custom) { parts[i].custom(); i++; continue; }
      j = i + 1;
      while (j < parts.length && !parts[j].custom && parts[j].group === parts[i].group) j++;
      for (m = i; m < j; m++) parts[m].shapes.forEach(function (c) { capOutline(ctx, c, ow); });
      for (m = i; m < j; m++) parts[m].shapes.forEach(function (c) { capFill(ctx, c); });
      for (m = i; m < j; m++) if (parts[m].post) parts[m].post();
      i = j;
    }
  }

  function drawOpening(ctx, cam, C3, f, r, open) {
    var c = cam.pr(C3), fx = V.dot(f, cam.r), fy = -V.dot(f, cam.u);
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, Math.max(0.5, r * cam.s * Math.min(1, open)), r * cam.s, Math.atan2(fy, fx), 0, TAU);
    ctx.fillStyle = STY.inside; ctx.fill();
  }

  /* ---------- the room ---------- */

  function drawRoom(ctx, W, H, cam) {
    var sp = Math.sin(cam.pitch * DEG), cp = Math.cos(cam.pitch * DEG), s = cam.s;
    var wallY = cam.cy - 2.3 * sp * s, top = Math.max(0, wallY), Tz = cam.T[2], i, a, b;

    var g = ctx.createLinearGradient(0, top, 0, H);
    g.addColorStop(0, COL.floorFar); g.addColorStop(1, COL.floorNear);
    ctx.fillStyle = g; ctx.fillRect(0, top, W, H - top);

    ctx.save();
    ctx.beginPath(); ctx.rect(0, top, W, H - top); ctx.clip();
    ctx.strokeStyle = 'rgba(120,84,40,0.15)'; ctx.lineWidth = 1; ctx.beginPath();
    for (i = -24; i <= 24; i++) {
      a = cam.pr([i * 0.29 + 0.145, 0, Tz - 9]); b = cam.pr([i * 0.29 + 0.145, 0, Tz + 9]);
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
    /* one line across the floor for every step length */
    var k0 = Math.floor((Tz - 9) / D), k1 = Math.ceil((Tz + 9) / D);
    ctx.strokeStyle = 'rgba(120,84,40,0.26)'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (i = k0; i <= k1; i++) { a = cam.pr([-8, 0, i * D]); b = cam.pr([8, 0, i * D]); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
    ctx.stroke();
    /* yellow tape: the line to walk along, with a mark at every step */
    ctx.strokeStyle = COL.yellow; ctx.lineCap = 'butt'; ctx.globalAlpha = 0.85;
    ctx.lineWidth = Math.max(2, s * 0.012); ctx.beginPath();
    a = cam.pr([0, 0, Tz - 9]); b = cam.pr([0, 0, Tz + 9]); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    for (i = k0; i <= k1; i++) { a = cam.pr([-0.13, 0, i * D]); b = cam.pr([0.13, 0, i * D]); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
    ctx.stroke(); ctx.globalAlpha = 1;
    ctx.restore();

    if (wallY > 0) {
      g = ctx.createLinearGradient(0, 0, 0, wallY);
      g.addColorStop(0, COL.wallTop); g.addColorStop(1, COL.wallBot);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, wallY);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, wallY); ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.beginPath(); ctx.arc(cam.cx, wallY - 0.82 * cp * s, 0.6 * s, 0, TAU); ctx.fill();
      /* sliding-screen lattice; it drifts with the camera */
      var off = V.dot(cam.T, cam.r), x0 = -(((off % D) + D) % D), x, y;
      ctx.strokeStyle = 'rgba(255,255,255,0.075)'; ctx.lineWidth = Math.max(2, s * 0.011); ctx.beginPath();
      for (i = -14; i <= 14; i++) { x = cam.cx + (i * D + x0) * s; ctx.moveTo(x, 0); ctx.lineTo(x, wallY); }
      [1.08, 1.95].forEach(function (h) { y = wallY - h * cp * s; ctx.moveTo(0, y); ctx.lineTo(W, y); });
      ctx.stroke();
      ctx.restore();
      var bb = Math.max(4, 0.045 * cp * s);
      ctx.fillStyle = '#0E1D42'; ctx.fillRect(0, wallY - bb, W, bb);
    }
  }

  function drawShadow(ctx, cam, sk, k) {
    var c = cam.pr([sk.pelvis[0], 0, sk.pelvis[2]]), sp = Math.sin(cam.pitch * DEG);
    var rx = 0.3 * cam.s, ry = Math.max(rx * sp, 3);
    ctx.fillStyle = 'rgba(70,45,10,' + (0.2 * (1 - 0.75 * k)).toFixed(3) + ')';
    ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, ry, 0, 0, TAU); ctx.fill();
  }

  /* ---------- footprints on the floor ---------- */

  function solePoints(x, z, yaw) {
    var f = Rig.fwd(yaw), l = Rig.left(yaw), pts = [], i, a;
    function at(ff, ll) { return [x + f[0] * ff + l[0] * ll, 0.004, z + f[2] * ff + l[2] * ll]; }
    for (i = 0; i <= 8; i++) { a = Math.PI / 2 + i / 8 * Math.PI; pts.push(at(-0.034 + Math.cos(a) * 0.027, Math.sin(a) * 0.027)); }
    for (i = 0; i <= 8; i++) { a = -Math.PI / 2 + i / 8 * Math.PI; pts.push(at(0.074 + Math.cos(a) * 0.035, Math.sin(a) * 0.035)); }
    return pts;
  }
  function drawSole(ctx, cam, x, z, yaw, side, st) {
    var f = Rig.fwd(yaw), l = Rig.left(yaw), inner = side === 'L' ? -1 : 1, i;
    var squash = Math.max(0.3, Math.sin(cam.pitch * DEG));
    polyPath(ctx, solePoints(x, z, yaw).map(cam.pr));
    if (st.fill) { ctx.fillStyle = st.fill; ctx.fill(); }
    if (st.stroke) { ctx.strokeStyle = st.stroke; ctx.lineWidth = st.lw || 2; ctx.setLineDash(st.dash || []); ctx.stroke(); ctx.setLineDash([]); }
    for (i = 0; i < 5; i++) {
      var ff = 0.121 - i * 0.006, ll = inner * (0.026 - i * 0.0128), r = (i === 0 ? 0.0135 : 0.0098 - i * 0.0005) * cam.s;
      var c = cam.pr([x + f[0] * ff + l[0] * ll, 0.004, z + f[2] * ff + l[2] * ll]);
      ctx.beginPath(); ctx.ellipse(c.x, c.y, r, r * squash, 0, 0, TAU);
      if (st.fill) { ctx.fillStyle = st.fill; ctx.fill(); }
      if (st.stroke) { ctx.strokeStyle = st.stroke; ctx.lineWidth = st.lw || 2; ctx.stroke(); }
    }
  }
  function rgba(hex, a) {
    return 'rgba(' + parseInt(hex.substr(1, 2), 16) + ',' + parseInt(hex.substr(3, 2), 16) + ',' + parseInt(hex.substr(5, 2), 16) + ',' + a + ')';
  }
  function drawPrints(ctx, cam, prints) {
    prints.forEach(function (p) {
      var col = COL[p.side];
      if (p.active) drawSole(ctx, cam, p.x, p.z, p.yaw, p.side, { fill: rgba(col, 0.3), stroke: col, lw: 2.5 });
      else drawSole(ctx, cam, p.x, p.z, p.yaw, p.side, { stroke: rgba(col, 0.5), lw: 1.5, dash: [5, 4] });
    });
  }

  function pill(ctx, x, y, text, bg, size) {
    size = size || 15;
    ctx.font = '700 ' + size + 'px "Noto Sans Hebrew", Arial, sans-serif';
    var w = ctx.measureText(text).width + size * 1.2, h = size * 1.75;
    ctx.fillStyle = bg; ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2); else ctx.rect(x - w / 2, y - h / 2, w, h);
    ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + 1);
  }

  /* Top view extras: the real feet on top of the see-through body, how much
     weight each carries, and which way the hips point. */
  function drawFloorInfo(ctx, cam, sk, aids) {
    drawFigure(ctx, cam, sk, { only: 'feet', aids: aids });
    if (!aids) return;
    var c = cam.pr([sk.pelvis[0], 0, sk.pelvis[2]]), f = Rig.fwd(sk.pelvisYaw);
    var e = cam.pr([sk.pelvis[0] + f[0] * 0.2, 0, sk.pelvis[2] + f[2] * 0.2]);
    arrow(ctx, [c, e], COL.yellow, Math.max(4, cam.s * 0.014), COL.ink);
    ['L', 'R'].forEach(function (sd) {
      var ft = sk.feet[sd];
      var p = cam.pr([ft.ankle[0] + ft.lat[0] * 0.15, 0, ft.ankle[2] + ft.lat[2] * 0.15]);
      pill(ctx, p.x, p.y, Math.round(sk.weight[sd] * 100) + '%', COL[sd]);
    });
  }

  /* ---------- movement arrows ---------- */

  function arrow(ctx, pts, col, w, edge) {
    var i, n = pts.length;
    function trace() { ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (i = 1; i < n; i++) ctx.lineTo(pts[i].x, pts[i].y); }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    trace(); ctx.strokeStyle = edge || 'rgba(255,255,255,0.92)'; ctx.lineWidth = w + 4; ctx.stroke();
    trace(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    var b = pts[n - 1], j = n - 2, a = pts[j];
    while (j > 0 && Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y)) < w * 2) a = pts[--j];
    var th = Math.atan2(b.y - a.y, b.x - a.x), hs = w * 2.4;
    ctx.beginPath();
    ctx.moveTo(b.x + Math.cos(th) * hs, b.y + Math.sin(th) * hs);
    ctx.lineTo(b.x + Math.cos(th + 2.3) * hs, b.y + Math.sin(th + 2.3) * hs);
    ctx.lineTo(b.x + Math.cos(th - 2.3) * hs, b.y + Math.sin(th - 2.3) * hs);
    ctx.closePath();
    ctx.strokeStyle = edge || '#fff'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = col; ctx.fill();
  }
  function drawPaths(ctx, cam, paths) {
    paths.forEach(function (ph) {
      var pts = ph.pts.map(cam.pr), i, len = 0;
      for (i = 1; i < pts.length; i++) len += Math.sqrt((pts[i].x - pts[i - 1].x) * (pts[i].x - pts[i - 1].x) + (pts[i].y - pts[i - 1].y) * (pts[i].y - pts[i - 1].y));
      if (len < 20) return;
      arrow(ctx, pts, COL[ph.side], Math.max(4, cam.s * 0.015));
    });
  }

  /* ---------- close-ups of the hands ---------- */

  function insetRadius(W, H) { return Rig.clamp(Math.min(W, H) * 0.13, 38, 76); }

  /* Two round close-ups at the bottom corners: the right hand on the right,
     the left hand on the left. Same angle, same instant, about three times
     larger; only the arm itself is drawn, so the body never hides it. */
  function drawInsets(ctx, W, H, cam, sk) {
    var r = insetRadius(W, H), m = 12;
    [['R', W - r - m], ['L', r + m]].forEach(function (q) {
      var sd = q[0], cx = q[1], cy = H - r - m;
      var c2 = makeCam(cam.yaw, cam.pitch, cx, cy, r * 9.5, sk.hands[sd].c);
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
      var g = ctx.createRadialGradient(cx, cy - r * 0.35, r * 0.1, cx, cy, r);
      g.addColorStop(0, '#2E4C90'); g.addColorStop(1, '#16295A');
      ctx.fillStyle = g; ctx.fill();
      ctx.clip();
      drawFigure(ctx, c2, sk, { limb: 'arm' + sd, aids: false });
      ctx.restore();
      ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, r + 4.5, 0, TAU); ctx.stroke();
      ctx.lineWidth = 4; ctx.strokeStyle = COL[sd]; ctx.beginPath(); ctx.arc(cx, cy, r + 1.5, 0, TAU); ctx.stroke();
      /* the label also says whether this hand is open or a fist */
      var open = sk.hands[sd].grip < 0.5;
      pill(ctx, cx, cy + r - 3, (open ? '✋ ' : '✊ ') + (sd === 'R' ? 'יָד יָמִין' : 'יָד שְׂמֹאל'), COL[sd], r > 55 ? 13 : 11);
    });
  }

  /* ---------- stance aids ---------- */

  /* Where the hips are over the floor, which way each foot and each knee
     points, and how much weight each foot carries. */
  function drawInfo(ctx, cam, sk, k) {
    var s = cam.s, w = Math.max(3, s * 0.011), J = sk.J;
    var hp = cam.pr(sk.pelvis), fl = cam.pr([sk.pelvis[0], 0.004, sk.pelvis[2]]);
    ctx.save();
    ctx.setLineDash([6, 5]); ctx.lineWidth = 2.5; ctx.strokeStyle = COL.yellow;
    ctx.beginPath(); ctx.moveTo(hp.x, hp.y); ctx.lineTo(fl.x, fl.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.ellipse(fl.x, fl.y, 0.03 * s, Math.max(3, 0.03 * s * Math.sin(cam.pitch * DEG)), 0, 0, TAU);
    ctx.fillStyle = COL.yellow; ctx.fill(); ctx.strokeStyle = COL.ink; ctx.lineWidth = 1.5; ctx.stroke();
    ['L', 'R'].forEach(function (sd) {
      var ft = sk.feet[sd];
      if (ft.lift > 0.01) return;
      var F = Rig.fwd(ft.yaw);
      var a = cam.pr([ft.heel[0], 0.006, ft.heel[2]]), b = cam.pr([ft.ankle[0] + F[0] * 0.2, 0.006, ft.ankle[2] + F[2] * 0.2]);
      arrow(ctx, [a, b], COL[sd], w * 0.8);
      /* knee: the way it points, flattened onto the floor plane */
      var hip = J['hip' + sd], kn = J['knee' + sd], an = J['ankle' + sd];
      var line = V.norm(V.sub(an, hip)), off = V.sub(V.sub(kn, hip), V.mul(line, V.dot(V.sub(kn, hip), line)));
      off[1] = 0;
      if (V.len(off) > 0.01) {
        var dir = V.norm(off), kp = cam.pr(kn), ke = cam.pr(V.add(kn, V.mul(dir, 0.13)));
        arrow(ctx, [kp, ke], COL[sd], w * 0.75);
      }
      if (k < 0.3) {
        var p = cam.pr([ft.ankle[0] + ft.lat[0] * 0.17, 0, ft.ankle[2] + ft.lat[2] * 0.17]);
        pill(ctx, p.x, p.y + 4, Math.round(sk.weight[sd] * 100) + '%', COL[sd]);
      }
    });
    ctx.restore();
  }

  /* "Look here": a ring round a joint. */
  function drawMarks(ctx, cam, sk, marks) {
    marks.forEach(function (m) {
      var p = cam.pr(sk.J[m.j]), r = Math.max(14, cam.s * 0.07);
      ctx.lineWidth = 4; ctx.strokeStyle = '#fff';
      ctx.beginPath(); ctx.arc(p.x, p.y, r + 2, 0, TAU); ctx.stroke();
      ctx.lineWidth = 3.5; ctx.strokeStyle = COL[m.side];
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.stroke();
    });
  }

  /* ---------- public ---------- */

  var off = null;

  /* figs: one skeleton, or a list of { sk, style, tag, aids }; the first is
     the one the close-ups and aids belong to.
     view: {yaw, pitch}. opt: {aids, insets, info, marks, span, target:[x,z], prints:[], paths:[]} */
  function drawScene(ctx, W, H, dpr, figs, view, opt) {
    if (figs && figs.J) figs = [{ sk: figs }];
    var main = figs[0].sk, span = opt.span || 1;
    var k = smooth(Rig.clamp((view.pitch - 12) / 70, 0, 1));   // 0 standing views, 1 straight from above
    var narrow = opt.insets && W < 620;
    /* On a narrow screen the hand close-ups sit in the corners, so the
       child is drawn a little smaller and higher to keep the feet clear. */
    var s = Rig.mix(Math.min(H * (narrow ? 0.5 : 0.52), W / ((narrow ? 1.65 : 1.3) * span)),
                    Math.min(H / (1.62 * Math.sqrt(span)), W / ((narrow ? 1.5 : 1.15) * span)), k);
    var cam = makeCam(view.yaw, view.pitch, W / 2, Rig.mix(H * (narrow ? 0.76 : 0.87), H * (narrow ? 0.56 : 0.62), k), s, [opt.target[0], 0, opt.target[1]]);
    ctx.clearRect(0, 0, W, H);
    drawRoom(ctx, W, H, cam);
    if (opt.aids && opt.prints) drawPrints(ctx, cam, opt.prints);
    figs.forEach(function (f) { drawShadow(ctx, cam, f.sk, k); });

    /* From above the bodies turn see-through so the feet show under them:
       they are drawn on a layer of their own first. From the side they go
       straight onto the stage, which is cheaper. */
    var ox = ctx;
    if (k > 0.01) {
      if (!off) off = document.createElement('canvas');
      var ow = Math.round(W * dpr), oh = Math.round(H * dpr);
      if (off.width !== ow || off.height !== oh) { off.width = ow; off.height = oh; }
      ox = off.getContext('2d');
      ox.setTransform(dpr, 0, 0, dpr, 0, 0); ox.clearRect(0, 0, W, H);
    }
    /* farther figure first */
    figs.slice().sort(function (a, b) { return cam.pr(a.sk.pelvis).d - cam.pr(b.sk.pelvis).d; }).forEach(function (f) {
      drawFigure(ox, cam, f.sk, { aids: opt.aids && f.aids !== false, style: f.style });
    });
    if (ox !== ctx) { ctx.globalAlpha = Rig.mix(1, 0.42, k); ctx.drawImage(off, 0, 0, W, H); ctx.globalAlpha = 1; }
    if (k > 0.3) {
      ctx.globalAlpha = (k - 0.3) / 0.7;
      figs.forEach(function (f, i) { drawFloorInfo(ctx, cam, f.sk, opt.aids && i === 0); });
      ctx.globalAlpha = 1;
    }
    if (opt.info) drawInfo(ctx, cam, main, k);
    if (opt.marks && opt.marks.length) drawMarks(ctx, cam, main, opt.marks);
    if (opt.aids && opt.paths) drawPaths(ctx, cam, opt.paths);
    figs.forEach(function (f) {
      if (!f.tag) return;
      var t = cam.pr([f.sk.J.head[0], f.sk.J.head[1] + BODY.headR + 0.045, f.sk.J.head[2]]);
      pill(ctx, t.x, t.y, f.tag.text, f.tag.color, 14);
    });
    if (opt.insets) drawInsets(ctx, W, H, cam, main);
  }

  /* A small picture of the character alone, for buttons and cards. */
  function drawThumb(canvas, W, H, sk, view, opt) {
    var dpr = Math.min(global.devicePixelRatio || 1, 2), top = view.pitch > 60;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    var s = top ? Math.min(H / 0.95, W / 0.85) : Math.min(H / 1.27, W / 1.02);
    var cam = makeCam(view.yaw, view.pitch, W / 2, top ? H * 0.55 : H * 0.95, s, [sk.pelvis[0], 0, sk.pelvis[2] - (top ? 0.06 : 0)]);
    drawFigure(ctx, cam, sk, { aids: !!(opt && opt.aids) });
  }

  /* A second figure's look (the kumite partner). */
  var PARTNER = { hair: { light: '#C9975A', dark: '#A5743C', line: '#6B4520', shine: '#E6C08A' } };

  global.KKRender = { COL: COL, PARTNER: PARTNER, drawScene: drawScene, drawThumb: drawThumb, makeCam: makeCam, drawFigure: drawFigure };
})(window);
