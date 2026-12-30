'use strict';
// ============================================================
// Desenho dos carros: carroceria, rodas, eixos, molas, vidro
// ============================================================
const COM = [0, .80, 0]; // centro de massa em relação à origem do modelo
const CarView = {
  geo: [], tex: [],
  init() {
    this.axle = buildAxle(); this.spring = buildSpring(); const m = new Mesh(); m.mat({ c: [.10, .10, .10], r: .5 }).tube(Array.from({ length: 13 }, (_, i) => [0, i / 12 * 2.1, 0]), t => lerp(.011, .0045, t), 5); m.mat({ c: [.98, .36, .05], r: .8, id: 255 }).grid((u, v) => [-u * .5, lerp(1.74 + .13 * u, 2.08 - .13 * u, v), 0], 9, 4); this.whip = m.build();
  },
  // antena flexível: massa-mola movida pela aceleração e pelo vento
  whipStep(c, dt) {
    const w = c.wp || (c.wp = [0, 0, 0, 0, 0]), a = qt.rot(qt.conj(c.q), c.acc || [0, 0, 0]), v = c.vf || 0, N = Math.ceil(dt / .008), h = dt / N, tx = clamp(-a[0] * .022, -.5, .5) - Math.sign(v) * Math.min(.62, sq(v / 40) * .5), tz = clamp(-a[2] * .022, -.5, .5); for (let i = 0; i < N; i++) { w[2] += ((tx - w[0]) * 78 - w[2] * 3.4) * h; w[3] += ((tz - w[1]) * 78 - w[3] * 3.4) * h; w[0] = clamp(w[0] + w[2] * h, -1.15, 1.15); w[1] = clamp(w[1] + w[3] * h, -.9, .9); } w[4] = damp(w[4], clamp(Math.abs(v) / 15, 0, 1), 3, dt);
  },
  whipM(c) { const pk = TEAM[c.i].tipo === 'pickup', L = m4.id(); L[12] = pk ? -2.28 : -2.16; L[13] = pk ? 1.29 : 1.97; L[14] = pk ? -.72 : -.68; return m4.mul(c.M, L); },
  add(i, hi) { const t = TEAM[i], lo = buildCar(t, false), wl = buildWheel(t, false); this.geo[i] = { hi: hi ? buildCar(t, true) : lo, lo, wheel: hi ? buildWheel(t, true) : wl, wl, sh: buildCarShadow(t) }; this.tex[i] = paintLivery(t, i || R.small ? 1024 : 2048); },
  mats(c) {
    const o = v3.sub(c.rpos, qt.rot(c.rq, COM)), M = c.M = m4.rt(c.rq, o); c.org = o; c.WM = []; c.AM = []; c.SM = [];
    for (let k = 0; k < 4; k++) { const w = c.wh[k], s = k & 1 ? 1 : -1, ax = k < 2 ? CAR.wb : -CAR.wb; let L = m4.rt(qt.mul(qt.axis([0, 1, 0], -(w.steer || 0)), qt.axis([0, 0, 1], -(w.rspin || 0))), [ax, w.ry, s * CAR.tw]); if (s < 0) L = m4.mul(L, m4.rt([0, 1, 0, 0], [0, 0, 0])); c.WM[k] = m4.mul(M, L); }
    for (let a = 0; a < 2; a++) { const l = c.wh[a * 2].ry, r = c.wh[a * 2 + 1].ry, ax = a ? -CAR.wb : CAR.wb, tilt = Math.atan2(l - r, CAR.tw * 2); let A = m4.rt(qt.axis([1, 0, 0], tilt), [ax, (l + r) / 2, 0]); c.AM[a] = m4.mul(M, A); for (let s = -1; s <= 1; s += 2) { const y0 = (s < 0 ? l : r) * .72 + (l + r) / 2 * .28 + .06, h = Math.max(.12, .90 - y0), S = m4.id(); S[5] = h; S[12] = ax + (a ? .10 : -.10); S[13] = y0; S[14] = s * .50; c.SM.push(m4.mul(M, S)); } }
  },
  shadow(i, F, cam) {
    GLX.use(R.P.dObj); for (let k = 0; k < G.cars.length; k++) { const c = G.cars[k]; if (!inFrustum(F, c.rpos[0], c.rpos[1], c.rpos[2], 3.2)) continue; const g = this.geo[k], fine = i === 0 && R.q.cas > 2 && k === 0; GLX.set({ uM: c.M }); drawGeo(fine ? g.lo.body : g.sh.b); if (fine && !G.cockpit) drawGeo(g.lo.driver); for (let w = 0; w < 4; w++) { GLX.set({ uM: c.WM[w] }); drawGeo(fine ? g.wl : g.sh.w); } }
    if (i === 0) { GLX.use(R.P.dWhip); for (const c of G.cars) if (c.wp && inFrustum(F, c.rpos[0], c.rpos[1], c.rpos[2], 3.2)) { GLX.set({ uM: this.whipM(c), uWh: [c.wp[0], c.wp[1], c.wp[4], c.i * 3] }); drawGeo(this.whip); } }
  },
  opaque(cam, F, C) {
    gl.disable(gl.CULL_FACE); GLX.use(R.P.car, C);
    for (let k = 0; k < G.cars.length; k++) {
      const c = G.cars[k]; if (!inFrustum(F, c.rpos[0], c.rpos[1], c.rpos[2], 3.4)) { c.vis = false; continue; } const g = this.geo[k], me = k === 0, d = v3.len(v3.sub(c.rpos, cam.p)); if (k && d < 2.5) { c.vis = false; continue; } c.vis = true; const near = d < 26 * R.q.lk, B = near ? g.hi : g.lo, Wh = near ? g.wheel : g.wl;
      const rv = G.refv || G.cars[0].vel, mb = c.mb = me ? 0 : .49 * clamp(v3.len(v3.sub(c.vel, rv)) / Math.max(4, v3.len(rv)), 0, 1); GLX.set({ uTex: this.tex[k], uP: [mb, c.brake > .05 ? 1 : 0, c.dirt, c.wet || 0], uP2: [c.farol || 0, c.groundY, .55, d < 30 && R.q.det ? 1 : 0], uM: c.M }); drawGeo(B.body); if (!(me && G.cockpit)) drawGeo(B.driver); else Cockpit.draw(c);
      GLX.set({ uP2: [0, c.groundY, .55, 2], uP: [mb, 0, c.dirt * .92, c.wet || 0] }); for (let w = 0; w < 4; w++) { GLX.set({ uM: c.WM[w] }); drawGeo(Wh); }
      if (d < 40 * R.q.lk + 8) { for (const A of c.AM) { GLX.set({ uM: A }); drawGeo(this.axle); } if (d < 14 * R.q.lk + 2) for (const S of c.SM) { GLX.set({ uM: S }); drawGeo(this.spring); } }
    }
    GLX.use(R.P.whip, C); for (const c of G.cars) if (c.vis && c.wp && v3.len(v3.sub(c.rpos, cam.p)) < 90) { GLX.set({ uM: this.whipM(c), uP: [c.i ? c.mb : 0, 0, 0, 0], uWh: [c.wp[0], c.wp[1], c.wp[4], c.i * 3] }); drawGeo(this.whip); }
    gl.enable(gl.CULL_FACE);
  },
  glass(cam, F, C) {
    gl.depthMask(false); GLX.use(R.P.glass, Object.assign({ uTex: R.white }, C)); const L = G.cars.map((c, k) => [v3.len(v3.sub(c.rpos, cam.p)), k]).sort((a, b) => b[0] - a[0]);
    for (const [d, k] of L) { const c = G.cars[k]; if (!c.vis) continue; const ck = k === 0 && G.cockpit; GLX.set({ uM: c.M, uP: [k ? 1 : 0, 0, ck ? c.dirt * .35 : c.dirt, 0], uP2: [0, c.groundY, ck ? .04 : .50, 0] }); drawGeo(this.geo[k].hi.glass); }
  }
};
