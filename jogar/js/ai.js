'use strict';
// ============================================================
// Traçado ideal, perfil de velocidade e pilotos rivais
// ============================================================
function buildLine() {
  const N = T.n, o = new Float32Array(N), lim = i => T.w[i] - 3.0; for (const st of [16, 10, 6, 4, 3]) for (let r = 0; r < 70; r++) for (let i = 0; i < N; i++) { const a = (i + N - st) % N, b = (i + st) % N, p = j => [T.x[j] - T.tz[j] * o[j], T.z[j] + T.tx[j] * o[j]], A = p(a), B = p(b), mx = (A[0] + B[0]) / 2 - T.x[i], mz = (A[1] + B[1]) / 2 - T.z[i], d = -mx * T.tz[i] + mz * T.tx[i]; o[i] = lerp(o[i], clamp(d, -lim(i), lim(i)), .5); }
  // na praia, prefere a areia molhada perto da linha d'água
  for (let i = 0; i < N; i++) { const s = i * T.ds, k = sstep(40, 190, s) * (1 - sstep(700, 850, s)); o[i] = lerp(o[i], 2.6 + 1.4 * Math.sin(s * .017), k); } for (let r = 0; r < 12; r++) { const c = o.slice(); for (let i = 0; i < N; i++) o[i] = (c[(i + N - 2) % N] + c[i] * 2 + c[(i + 2) % N]) / 4; } T.line.set(o);
  const lx = i => T.x[(i + N) % N] - T.tz[(i + N) % N] * o[(i + N) % N], lz = i => T.z[(i + N) % N] + T.tx[(i + N) % N] * o[(i + N) % N], K = new Float32Array(N); for (let i = 0; i < N; i++) { const s = 3, ax = lx(i) - lx(i - s), az = lz(i) - lz(i - s), bx = lx(i + s) - lx(i), bz = lz(i + s) - lz(i), la = Math.hypot(ax, az), lb = Math.hypot(bx, bz); K[i] = Math.abs(ax * bz - az * bx) / (la * lb) / ((la + lb) / 2); }
  T.K = K; const v = T.v; for (let i = 0; i < N; i++) { const up = shoreZ(T.x[i]) - T.z[i], mu = up < 40 ? .82 : .545; let k = 0; for (let j = -2; j <= 2; j++) k = Math.max(k, K[(i + j + N) % N]); v[i] = Math.min(43, Math.sqrt(mu * 9.81 / Math.max(k, 1e-4))); // cristas
    const s = 4, h0 = T.h[(i - s + N) % N], h1 = T.h[i], h2 = T.h[(i + s) % N], kv = (h0 + h2 - 2 * h1) / sq(s * T.ds); if (kv < -.004) v[i] = Math.min(v[i], Math.sqrt(9.81 * 1.45 / -kv)); }
  for (let r = 0; r < 2; r++) { for (let i = N * 2 - 1; i >= 0; i--) { const a = i % N, b = (a + 1) % N, up = shoreZ(T.x[a]) - T.z[a]; v[a] = Math.min(v[a], Math.sqrt(sq(v[b]) + 2 * (up < 40 ? 5.2 : 3.8) * T.ds)); } for (let i = 0; i < N * 2; i++) { const a = i % N, b = (a + 1) % N; v[b] = Math.min(v[b], Math.sqrt(sq(v[a]) + 2 * 6.5 * T.ds)); } }
}
class Pilot {
  constructor(car, skill, seed) { this.car = car; this.skill = skill; this.r = RNG(seed); this.off = 0; this.offT = 0; this.stuck = 0; this.err = 0; this.et = 2; }
  drive(dt, cars, me) {
    const c = this.car, N = T.n, X = c.X || [1, 0, 0], v = Math.max(c.speed || 0, 0), nr = c.nr; this.et -= dt; if (this.et < 0) { this.et = 1.5 + this.r() * 3; this.err = (this.r() - .5) * 1.4; }
    // desvio dos outros carros
    let want = this.err * .5, slow = 1; for (const o of cars) { if (o === c) continue; const dx = o.pos[0] - c.pos[0], dz = o.pos[2] - c.pos[2], f = dx * X[0] + dz * X[2], s = -dx * X[2] + dz * X[0], ds = Math.hypot(dx, dz); if (ds > 20) continue; if (f > -3.5 && f < 8 + v * .45 && Math.abs(s) < 2.7) { const side = s > 0 ? -1 : 1; const room = T.w[nr.i] - 2, base = T.line[nr.i]; let sd = side; if (base + sd * 2.8 > room) sd = -1; else if (base + sd * 2.8 < -room) sd = 1; want += sd * 3.0 * clamp(1 - Math.max(f - 4, 0) / 16, .35, 1); if (f > 3.8 && f < 7.5 && Math.abs(s) < 1.7 && (o.speed || 0) < v) slow = Math.min(slow, .90); } }
    this.off = damp(this.off, clamp(want, -4.2, 4.2), 1.8, dt); const la = 6.5 + v * .46, i2 = (nr.i + Math.round(la / T.ds)) % N, ln = clamp(T.line[i2] + this.off, -(T.w[i2] - 1.8), T.w[i2] - 1.8), tx = T.x[i2] - T.tz[i2] * ln, tz = T.z[i2] + T.tx[i2] * ln; const dx = tx - c.pos[0], dz = tz - c.pos[2], f = dx * X[0] + dz * X[2], s = -dx * X[2] + dz * X[0], ld = Math.hypot(dx, dz), al = Math.atan2(s, f), mx = lerp(.62, .135, sstep(4, 38, Math.abs(c.vf || 0)));
    c.c.st = clamp(Math.atan(2 * 2.9 * Math.sin(al) / ld) * 1.18 / mx, -1, 1);
    // velocidade alvo + compensação de distância para o jogador (elástico leve)
    const gap = me ? (c.prog || 0) - (me.prog || 0) : 0, rb = 1 + clamp(-gap / 330, -.135, .07); let vt = Math.min(T.v[(nr.i + Math.round(v * .12 / T.ds)) % N], T.v[(nr.i + 2) % N]) * this.skill * rb * slow; const e = vt - v; c.c.thr = e > 0 ? clamp(.35 + e * .45, 0, 1) : 0; c.c.brk = e < -1.6 ? clamp((-e - 1.6) * .28, 0, 1) : 0; c.c.hb = 0; if (Math.abs(al) > 1.2 && v < 6) { c.c.thr = .6; } c.power = 1.0 * clamp(rb, .93, 1.06); const X2 = c.X || X, be = v > 5 ? Math.abs(Math.atan2(-c.vel[0] * X2[2] + c.vel[2] * X2[0], c.vel[0] * X2[0] + c.vel[2] * X2[2])) : 0; if (be > .16) c.c.thr *= clamp(1.5 - be * 3.2, .15, 1);
    if (v < 1.2) this.stuck += dt; else this.stuck = Math.max(0, this.stuck - dt * 2); return this.stuck > 2.6;
  }
}
