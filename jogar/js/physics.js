'use strict';
// ============================================================
// Física do 4x4: corpo rígido, 4 suspensões, pneus com escorregamento combinado, motor e câmbio
// ============================================================
const PH = { m: 1850, g: 9.81, I: [950, 2900, 3000], k: 33000, cb: 2700, cr: 3900, pre: 1850 * 9.81 / 4 / 33000, droop: .185, bump: .17, gears: [3.6, 2.2, 1.52, 1.16, .93], fin: 6.5, tq: 520, red: 6600 };
// pisos: atrito, resistência fixa, resistência por velocidade, escorregamento ótimo, poeira
const PISO = {
  agua: { n: 'ÁGUA', mu: .74, r0: .035, r1: .0022, kp: .20, ap: .17, dust: 0, c: '#5bd3ff' },
  molhada: { n: 'MOLHADA', mu: 1.00, r0: .018, r1: .0007, kp: .15, ap: .13, dust: .05, c: '#63f0b8' },
  firme: { n: 'FIRME', mu: .86, r0: .026, r1: .0011, kp: .20, ap: .17, dust: .78, c: '#efe2b4' },
  fofa: { n: 'FOFA', mu: .72, r0: .046, r1: .0019, kp: .30, ap: .24, dust: 1, c: '#ffb14a' },
  mato: { n: 'MATO', mu: .76, r0: .070, r1: .0024, kp: .25, ap: .22, dust: .35, c: '#a4d65e' },
  ar: { n: 'NO AR', mu: 0, r0: 0, r1: 0, kp: .2, ap: .2, dust: 0, c: '#8a97a3' }
};
function pisoAt(x, z, h, t, wd) {
  if (wd > .025) return PISO.agua; const up = shoreZ(x) - z, n = NOISE.vn(x / 11, z / 11);
  if (up < 66 && h + (n - .5) * .16 < .66) return PISO.molhada; const d = Math.abs(W.smp(W.LD, x, z));
  if (up < 66 && h + (n - .5) * .3 < .95) return PISO.firme; if (W.smp(W.veg, x, z) > .5) return PISO.mato;
  return d < 5.5 && n > .50 ? PISO.firme : PISO.fofa;
}
const torqueN = r => r < 1000 ? .55 + .2 * r / 1000 : r < 3800 ? .75 + .25 * Math.sin((r - 1000) / 2800 * PI / 2) : r < 6600 ? 1 - .24 * sq((r - 3800) / 2800) : Math.max(0, .76 - (r - 6600) / 250);
class Vehicle {
  constructor(i) {
    this.i = i; this.pos = [0, 5, 0]; this.vel = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.w = [0, 0, 0]; this.wh = [0, 1, 2, 3].map(k => ({ k, lx: k < 2 ? CAR.wb : -CAR.wb, lz: k & 1 ? CAR.tw : -CAR.tw, u: 0, om: 0, spin: 0, rspin: 0, ry: .43, steer: 0, on: false, N: 0, slip: 0, piso: PISO.firme, h: 0, wd: 0, p: [0, 0, 0] }));
    this.c = { thr: 0, brk: 0, hb: 0, st: 0 }; this.st = 0; this.gear = 1; this.gt = 0; this.rpm = 900; this.brake = 0; this.dirt = .30; this.wet = 0; this.power = 1; this.grip = i ? 1.07 : 1.02; this.assist = i ? .2 : .55; this.airT = 0; this.land = 0; this.hit = 0; this.rpos = this.pos; this.rq = this.q; this.groundY = 0; this.ryaw = 0; this.rp = [0, 0, 0]; this.air = 0;
  }
  place(x, z, yaw, v) { const h = W.h(x, z), n = W.nor(x, z); let q = qt.axis([0, 1, 0], yaw); const ax = v3.cross([0, 1, 0], n), s = v3.len(ax); if (s > 1e-4) q = qt.mul(qt.axis(v3.mul(ax, 1 / s), Math.asin(clamp(s, 0, 1))), q); this.q = q; this.pos = v3.add([x, h, z], v3.mul(n, .84)); const X = qt.rot(q, [1, 0, 0]); this.vel = v3.mul(X, v || 0); this.w = [0, 0, 0]; this.st = 0; this.gear = 1; for (const w of this.wh) { w.om = (v || 0) / CAR.R; w.u = 0; } this.sync(); }
  sync() { this.rpos = this.pos; this.rq = this.q; const X = this.X = qt.rot(this.q, [1, 0, 0]); this.ryaw = Math.atan2(-X[2], X[0]); this.rp = this.pos; this.groundY = W.h(this.pos[0], this.pos[2]); this.air = Math.max(0, this.pos[1] - .84 - this.groundY); for (const w of this.wh) w.ry = .43 + w.u; }
  step(dt, t) {
    const q = this.q, X = qt.rot(q, [1, 0, 0]), U = qt.rot(q, [0, 1, 0]), Z = qt.rot(q, [0, 0, 1]), p = this.pos, v = this.vel, W3 = this.w, C = this.c, m = PH.m; let F = [0, -m * PH.g, 0], M = [0, 0, 0];
    const vf = v3.dot(v, X), vs = v3.dot(v, Z), sp = Math.hypot(v[0], v[2]); this.vf = vf; this.speed = sp;
    // marcha a ré automática
    let thr = C.thr, brk = C.brk; if (this.hold) { this.rev = false; thr = 0; brk = 1; } else if (vf < 1.2 && brk > .1 && thr < .1) { this.rev = true; } else if (thr > .1 || vf > 2) this.rev = false; if (this.rev) { thr = brk; brk = C.thr > .1 && vf < -1 ? C.thr : 0; }
    this.brake = brk > .05 || C.hb ? 1 : 0; this.thr = thr;
    // direção: limite por velocidade + contraesterço assistido
    const mx = lerp(.62, .135, sstep(4, 38, Math.abs(vf))), beta = Math.abs(vf) > 5 ? Math.atan2(vs, Math.abs(vf)) : 0; let tg = clamp(C.st * mx + clamp(beta, -.5, .5) * this.assist * (vf > 0 ? 1 : 0), -.66, .66); this.st += clamp(tg - this.st, -3.4 * dt, 3.4 * dt);
    // motor
    const G_ = this.rev ? -3.4 : PH.gears[this.gear - 1], rt = Math.abs(G_) * PH.fin; let om = 0; for (const w of this.wh) om += w.om / 4; const er = Math.abs(om) * rt * 9.5493; this.gt -= dt;
    const slipR = 1050 + thr * 2100 * sstep(9, 0, Math.abs(vf)); this.rpm = damp(this.rpm, Math.max(er, this.gear === 1 || this.rev ? slipR : 1000), 14, dt);
    if (!this.rev && this.gt <= 0) { const vr = Math.abs(vf) / CAR.R * rt * 9.5493; if (vr > 5900 && this.gear < 5) { this.gear++; this.gt = .45; this.shift = .16; } else if (vr < 3100 && this.gear > 1) { this.gear--; this.gt = .30; } } if (this.shift > 0) this.shift -= dt;
    let Td = er > PH.red ? 0 : PH.tq * this.power * torqueN(Math.max(er, 1200)) * thr * rt * (this.shift > 0 ? .15 : 1) * (this.rev ? -.8 : 1); if (thr < .05) Td -= Math.sign(om) * 38 * rt * Math.min(1, Math.abs(om) / 4); Td /= 4;
    // rodas
    const cs = Math.cos(this.st), ss = Math.sin(this.st), Iw = 3.2 + .16 * rt * rt / 4; let on = 0, comp = [0, 0, 0, 0]; const oF = (this.wh[0].om + this.wh[1].om) / 2, oR = (this.wh[2].om + this.wh[3].om) / 2; this.slipMax = 0;
    for (const w of this.wh) {
      const r0 = v3.add(v3.add(v3.mul(X, w.lx), v3.mul(Z, w.lz)), v3.mul(U, -.37)), x = p[0] + r0[0], y = p[1] + r0[1], z = p[2] + r0[2]; const fr = w.k < 2; w.steer = fr ? this.st : 0;
      const e = .20, hx = X[0] * e, hz = X[2] * e; let h = W.h(x, z); h = Math.max(h, W.h(x + hx, z + hz) - .049, W.h(x - hx, z - hz) - .049); w.h = h; w.ro = (w.ro || 0) + ((w.rt || 0) - (w.ro || 0)) * Math.min(1, 24 * dt); h += w.ro; const n = W.nor(x, z);
      let u = (CAR.R / Math.max(n[1], .5) - (y - h)) / Math.max(U[1], .35); const bot = u > PH.bump ? u - PH.bump : 0; let on_ = u > -PH.droop && U[1] > .2; u = clamp(u, -PH.droop, PH.bump); const du = clamp((u - w.u) / dt, -5, 5); w.u = u; w.p = [x, h, z]; w.n = n;
      if (!on_) { w.on = false; w.N = 0; w.piso = PISO.ar; w.slip = 0; w.om += (Td - (fr ? brk * 3000 : brk * 2100 + C.hb * 4200) * Math.sign(w.om) * Math.min(1, Math.abs(w.om) / 3)) / Iw * dt; w.om += ((fr ? oF : oR) - w.om) * .1; w.spin += w.om * dt; continue; }
      let N = PH.k * (u + PH.pre) + (du > 0 ? PH.cb : PH.cr) * du + bot * 190000; const pr = this.wh[w.k ^ 1].u; N += (u - pr) * (fr ? 9000 : 6500); N = clamp(N, 0, 52000); w.on = true; w.N = N; on++; if (bot > .02 && du > 1.2) this.land = Math.max(this.land, Math.min(1, du * .25));
      const wd = w.wd = W.water(x, z, w.h, t), P = w.piso = pisoAt(x, z, w.h, t, wd);
      // eixos no plano de contato
      let f = fr ? [X[0] * cs + Z[0] * ss, X[1] * cs + Z[1] * ss, X[2] * cs + Z[2] * ss] : X; f = v3.norm(v3.mad(f, n, -v3.dot(f, n))); const s = v3.cross(f, n); const rc = [x - p[0] - n[0] * CAR.R, y + u * U[1] - p[1] - n[1] * CAR.R, z - p[2] - n[2] * CAR.R];
      const vc = v3.add(v, v3.cross(W3, rc)), vl = v3.dot(vc, f), vt = v3.dot(vc, s), av = Math.abs(vl);
      // torque de freio e tração
      let Tb = fr ? brk * 3000 : brk * 2100 + (C.hb ? 4600 : 0); w.om += Td * (fr ? .94 : 1.06) / Iw * dt; const bd = Tb / Iw * dt; if (!C.hb || fr) { if (Math.abs(w.om) * CAR.R < av * .80) Tb = 0; } if (Tb) w.om = Math.abs(w.om) <= bd ? 0 : w.om - Math.sign(w.om) * bd;
      const sv = w.om * CAR.R - vl, ka = sv / Math.max(av, 3.2) / P.kp, al = Math.atan2(vt, Math.max(av, 2.2)) / P.ap, ro = Math.hypot(ka, al) + 1e-6, cur = ro < 1 ? ro * (2 - ro) : 1 - .16 * Math.min(1, (ro - 1) / 2.2); let mu = P.mu * this.grip * (1 - .06 * (N / 4540 - 1)); mu *= 1 + .05 * (w.trilho || 0); /* areia já compactada segura mais */ if (fr) mu *= 1.0; else mu *= C.hb ? .72 : 1.02;
      let Fx = mu * N * cur * ka / ro, Fy = -mu * N * cur * al / ro; const lx = Math.abs(sv) / (dt * (CAR.R * CAR.R / Iw + 4 / m)) * .8, ly = Math.abs(vt) * m / 4 / dt * .55; Fx = clamp(Fx, -lx, lx); Fy = clamp(Fy, -ly, ly);
      w.om -= Fx * CAR.R / Iw * dt; w.om += ((fr ? oF : oR) - w.om) * .12 + ((oF + oR) / 2 - w.om) * .05; w.spin += w.om * dt; w.slip = Math.min(3, Math.hypot(sv, vt)); this.slipMax = Math.max(this.slipMax, w.slip);
      const rr = -(P.r0 * (1 - .22 * (w.trilho || 0)) + P.r1 * av) * N * clamp(vl / .6, -1, 1) - wd * 430 * vl * Math.min(1, .4 + av * .04) - (P === PISO.fofa ? .012 * N * Math.min(2, w.slip) * Math.sign(vl) : 0);
      const T3 = v3.add(v3.add(v3.mul(f, Fx + rr), v3.mul(s, Fy)), v3.mul(n, N)); F = v3.add(F, T3); const rm = [rc[0], rc[1] + .16, rc[2]]; M = v3.add(M, v3.cross(rm, T3)); // braço reduzido: menos capotamento
    }
    this.on = on; // aerodinâmica e amortecimentos
    const V = v3.len(v), dr = .5 * 1.2 * 1.45 * V; F = v3.mad(F, v, -dr); const wl = [v3.dot(W3, X), v3.dot(W3, U), v3.dot(W3, Z)];
    if (!on) { this.airT += dt; const vh = v3.norm([v[0], 0, v[2]]), want = v3.norm([-vh[0] * .06 + 0, 1, -vh[2] * .06]), e = v3.cross(U, want); M = v3.add(M, v3.mul(e, 5200)); M = v3.mad(M, W3, -1500); } else { if (this.airT > .28) this.land = Math.max(this.land, clamp(this.airT, .3, 1)); this.airT = 0; M = v3.add(M, v3.mul(U, -wl[1] * (900 + sp * 95))); M = v3.add(M, v3.mul(X, -wl[0] * 500)); }
    // contato da carroceria com o chão
    for (const b of Vehicle.pts) { const r = v3.add(v3.add(v3.mul(X, b[0]), v3.mul(U, b[1])), v3.mul(Z, b[2])), x = p[0] + r[0], z = p[2] + r[2], pen = W.h(x, z) - (p[1] + r[1]); if (pen > 0) { const n = W.nor(x, z), vc = v3.add(v, v3.cross(W3, r)), vn = v3.dot(vc, n), N = clamp(pen * 95000 - vn * 5200, 0, 60000), tv = v3.mad(vc, n, -vn), tl = v3.len(tv), Ff = v3.add(v3.mul(n, N), v3.mul(tv, -Math.min(.42 * N, tl * 2500) / (tl + 1e-4))); F = v3.add(F, Ff); M = v3.add(M, v3.cross(r, Ff)); if (vn < -2) this.hit = Math.max(this.hit, clamp(-vn / 9, 0, 1)); } }
    // integração
    this.vel = v3.mad(v, F, dt / m); const Ml = [v3.dot(M, X) / PH.I[0], v3.dot(M, U) / PH.I[1], v3.dot(M, Z) / PH.I[2]], dw = v3.add(v3.add(v3.mul(X, Ml[0]), v3.mul(U, Ml[1])), v3.mul(Z, Ml[2])); let w2 = v3.mad(W3, dw, dt); const wm = v3.len(w2); if (wm > 7) w2 = v3.mul(w2, 7 / wm); this.w = w2; this.pos = v3.mad(p, this.vel, dt);
    this.q = qt.norm(v3q(q, w2, dt)); this.acc = v3.mul(F, 1 / m);
    if (U[1] < .25) this.flip = (this.flip || 0) + dt; else this.flip = 0; const d = W.h(this.pos[0], this.pos[2]); if (this.pos[1] < d + .1) { this.pos[1] = d + .1; if (this.vel[1] < 0) this.vel[1] = 0; }
    // sujeira e água acumuladas
    const wmx = Math.max(...this.wh.map(w => w.wd || 0)); this.wet = wmx > .04 && sp > 4 ? Math.min(1, this.wet + dt * .9) : Math.max(0, this.wet - dt * .10); if (this.wet > .6) this.dirt = Math.max(.25, this.dirt - dt * .05); else if (sp > 6 && on) this.dirt = Math.min(.92, this.dirt + dt * .0065);
  }
}
Vehicle.pts = [[2.25, -.18, .8], [2.25, -.18, -.8], [-2.45, -.18, .8], [-2.45, -.18, -.8], [0, -.28, .85], [0, -.28, -.85], [.2, 1.15, .68], [.2, 1.15, -.68], [-.7, 1.15, .68], [-.7, 1.15, -.68], [2.2, .42, .75], [2.2, .42, -.75], [-2.4, .46, .8], [-2.4, .46, -.8]];
const v3q = (q, w, dt) => { const h = dt * .5, [x, y, z, s] = q, [a, b, c] = w; return [x + h * (a * s + b * z - c * y), y + h * (b * s + c * x - a * z), z + h * (c * s + a * y - b * x), s + h * (-a * x - b * y - c * z)]; };
// ---------- colisões ----------
const Col = {
  H: new Map(), key: (i, j) => i * 4096 + j,
  add(x, z, r, soft) { const o = { x, z, r, soft: soft || 0 }, a = Math.floor((x - r) / 8), b = Math.floor((x + r) / 8), c = Math.floor((z - r) / 8), d = Math.floor((z + r) / 8); for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const k = this.key(i + 500, j + 500); (this.H.get(k) || this.H.set(k, []).get(k)).push(o); } return o; },
  disks: [-1.55, 0, 1.55], rad: .98,
  imp(c, r, n, j) { c.vel = v3.mad(c.vel, n, j / PH.m); const t = r[0] * n[2] - r[2] * n[0]; c.w = v3.add(c.w, [0, -t * j / PH.I[1] * .8, 0]); },
  run(cars, onHit) {
    for (const c of cars) { const X = c.X || [1, 0, 0]; for (const d of this.disks) { const x = c.pos[0] + X[0] * d, z = c.pos[2] + X[2] * d, L = this.H.get(this.key(Math.floor(x / 8) + 500, Math.floor(z / 8) + 500)); if (!L) continue; for (const o of L) { const dx = x - o.x, dz = z - o.z, R = this.rad + o.r, q = dx * dx + dz * dz; if (q > R * R || q < 1e-6) continue; if (c.pos[1] - W.h(o.x, o.z) > 2.6 + (o.soft ? -1.2 : 0)) continue; const l = Math.sqrt(q), n = [dx / l, 0, dz / l], r = [X[0] * d, 0, X[2] * d], vc = v3.add(c.vel, v3.cross(c.w, r)), vn = v3.dot(vc, n); c.pos = v3.mad(c.pos, n, (R - l) * (o.soft ? .25 : .9)); if (vn < 0) { const J = -vn * PH.m * (o.soft ? .20 : .62); this.imp(c, r, n, J); if (onHit && -vn > 1.5) onHit(c, -vn, o); } } } }
    for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) {
      const A = cars[a], B = cars[b]; if (Math.abs(A.pos[0] - B.pos[0]) > 6 || Math.abs(A.pos[2] - B.pos[2]) > 6 || Math.abs(A.pos[1] - B.pos[1]) > 1.9) continue; let best = null; for (const d of this.disks) for (const e of this.disks) { const x = A.pos[0] + A.X[0] * d - B.pos[0] - B.X[0] * e, z = A.pos[2] + A.X[2] * d - B.pos[2] - B.X[2] * e, l = Math.hypot(x, z), pen = this.rad * 2 - l; if (pen > 0 && (!best || pen > best.pen)) best = { pen, n: [x / (l + 1e-6), 0, z / (l + 1e-6)], ra: [A.X[0] * d, 0, A.X[2] * d], rb: [B.X[0] * e, 0, B.X[2] * e] }; }
      if (!best) continue; const n = best.n; A.pos = v3.mad(A.pos, n, best.pen * .5); B.pos = v3.mad(B.pos, n, -best.pen * .5); const vr = v3.dot(v3.sub(v3.add(A.vel, v3.cross(A.w, best.ra)), v3.add(B.vel, v3.cross(B.w, best.rb))), n); if (vr < 0) { const J = -vr * PH.m * .5 * 1.12; this.imp(A, v3.mul(best.ra, .45), n, J); this.imp(B, v3.mul(best.rb, .45), n, -J); if (onHit && -vr > 1) { onHit(A, -vr, null); onHit(B, -vr, null); } }
    }
  }
};
