'use strict';
// ============================================================
// Poeira, respingos, grãos de areia e marcas de pneu
// ============================================================
const FX = {
  cap: 1200, n: 0, head: 0, S: 16,
  init() {
    this.a = new Float32Array(this.cap * this.S); this.o = new Float32Array(this.cap * 12); this.vb = gl.createBuffer(); const q = GLX.buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])); this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, this.o.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(5 + i); gl.vertexAttribPointer(5 + i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(5 + i, 1); } gl.bindVertexArray(null);
    this.idx = Array.from({ length: this.cap }, (_, i) => i); Tracks.init();
  },
  clear() { this.a.fill(0); },
  // tipo: 0 poeira, 1 névoa d'água, 2 gota, 3 grão de areia
  emit(t, x, y, z, vx, vy, vz, size, grow, life, al, gy) { const a = this.a, i = this.head * this.S; this.head = (this.head + 1) % this.cap; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = vx; a[i + 4] = vy; a[i + 5] = vz; a[i + 6] = size; a[i + 7] = grow; a[i + 8] = life; a[i + 9] = 0; a[i + 10] = al; a[i + 11] = Math.random() * 6.28; a[i + 12] = (Math.random() - .5) * .9; a[i + 13] = Math.random(); a[i + 14] = gy; a[i + 15] = t; },
  update(dt) { const a = this.a, S = this.S; for (let k = 0; k < this.cap; k++) { const i = k * S; if (a[i + 8] <= 0) continue; a[i + 9] += dt; if (a[i + 9] >= a[i + 8]) { a[i + 8] = 0; continue; } const t = a[i + 15], dr = Math.exp(-(t < 2 ? 2.1 : .5) * dt); a[i + 3] *= dr; a[i + 5] *= dr; if (t < 2) { a[i + 4] = a[i + 4] * dr + (t ? -.8 : .10) * dt; a[i + 3] += .5 * dt; a[i + 5] -= .35 * dt; } else a[i + 4] -= 9.8 * dt; a[i] += a[i + 3] * dt; a[i + 1] += a[i + 4] * dt; a[i + 2] += a[i + 5] * dt; a[i + 6] += a[i + 7] * dt; a[i + 7] *= Math.exp(-.9 * dt); a[i + 11] += a[i + 12] * dt; if (t >= 2 && a[i + 1] < a[i + 14] - .05) a[i + 8] = 0; } },
  draw(cam, F, C) {
    const pv = this.pv || cam.p, dtc = Math.max(1e-3, G.time - (this.pt || 0)); let cv = v3.mul(v3.sub(cam.p, pv), 1 / dtc); if (v3.len(cv) > 60 || dtc > .3) cv = G.cars[0].vel; this.pv = cam.p; this.pt = G.time; const a = this.a, S = this.S, L = []; for (let k = 0; k < this.cap; k++) { const i = k * S; if (a[i + 8] <= 0) continue; const x = a[i] - cam.p[0], y = a[i + 1] - cam.p[1], z = a[i + 2] - cam.p[2], d = x * cam.F[0] + y * cam.F[1] + z * cam.F[2]; if (d < .3 || !inFrustum(F, a[i], a[i + 1], a[i + 2], a[i + 6])) continue; L.push([d, i]); } if (!L.length) return; L.sort((p, q) => q[0] - p[0]); const o = this.o;
    L.forEach(([d, i], k) => { const w = k * 12, t = a[i + 15], q = a[i + 9] / a[i + 8], fi = Math.min(1, a[i + 9] / (t < 2 ? .12 : .02)); o[w] = a[i]; o[w + 1] = a[i + 1]; o[w + 2] = a[i + 2]; o[w + 3] = a[i + 6]; o[w + 4] = a[i + 10] * fi * (t < 2 ? (1 - q) * (1 - q * .35) : 1 - q * q) * (t < 2 ? sstep(.6, 3.4, d) * (t ? 1 : .55 + .45 * sstep(4, 13, d)) : 1); o[w + 5] = a[i + 11]; o[w + 6] = a[i + 13]; if (t < 2) { o[w + 7] = a[i + 9]; o[w + 8] = a[i + 14]; o[w + 9] = 0; o[w + 10] = 0; o[w + 11] = t; } else { o[w + 3] *= Math.min(1, .35 + d * .10); o[w + 4] *= sstep(.8, 2.6, d); o[w + 7] = t === 3 ? 1 : 0; const e = G.escala || 1; o[w + 8] = (a[i + 3] - cv[0]) * e; o[w + 9] = (a[i + 4] - cv[1]) * e; o[w + 10] = (a[i + 5] - cv[2]) * e; o[w + 11] = 2; } });
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, o, 0, L.length * 12); GLX.use(R.P.par, C); GLX.set({ uR3: new Float32Array([cam.R[0], cam.R[1], cam.R[2], 0, cam.U[0], cam.U[1], cam.U[2], 0]) }); gl.bindVertexArray(this.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, L.length); G.stat.d++;
  },
  // emissão a partir das rodas
  wheels(c, dt, cam) {
    const d = v3.len(v3.sub(c.pos, cam.p)); if (d > 170) return; const Q = R.q.part * (d > 60 ? .5 : 1), sp = c.speed, X = c.X; for (const w of c.wh) {
      if (!w.on) continue; const rear = w.k > 1, P = w.piso, v = c.vel, rn = Math.random; w.ac = w.ac || [0, 0, 0]; const [x, y, z] = w.p, sl = w.slip;
      if (P.dust > 0 && sp > 1.5) { w.ac[0] += dt * Q * P.dust * (rear ? 1 : .45) * Math.min(34, sp * .62 + sl * 7); while (w.ac[0] > 1) { w.ac[0]--; const k = .55 + rn() * .5; this.emit(0, x - X[0] * .3 + (rn() - .5) * .4, y + .12, z - X[2] * .3 + (rn() - .5) * .4, v[0] * .22 + (rn() - .5) * 1.6, .7 + rn() * 1.3 + sl * .12, v[2] * .22 + (rn() - .5) * 1.6, .38 * k, 1.7 + sp * .035 + rn() * .8, 1.1 + rn() * 1.3, Math.min(.50, .12 + sp * .0075 + sl * .06) * P.dust, y); } }
      if (P !== PISO.agua && rear && d < 34 && (sl > 1.2 || (sp > 9 && P.dust > .5))) { w.ac[1] += dt * Q * (sl * 30 + sp * 1.1); while (w.ac[1] > 1) { w.ac[1]--; this.emit(3, x - X[0] * .2 + (rn() - .5) * .26, y + .05, z - X[2] * .2 + (rn() - .5) * .26, v[0] * .55 - X[0] * (1 + sl) + (rn() - .5) * 2, 1.4 + rn() * 2.8, v[2] * .55 - X[2] * (1 + sl) + (rn() - .5) * 2, .005 + rn() * .008, 0, .8, .95, y); } }
      if (P === PISO.agua && sp > 2) { const k = Math.min(1, sp / 16) * Math.min(1, .45 + w.wd * 5); w.ac[2] += dt * Q * (20 + sp * 4.2) * k; while (w.ac[2] > 1) { w.ac[2]--; const s = w.lz > 0 ? 1 : -1, out = s * (1.0 + rn() * 3.4) * (.45 + sp * .045), zx = -X[2], zz = X[0], q = rn(); if (q < .42) this.emit(1, x + (rn() - .5) * .5, y + .12, z + (rn() - .5) * .5, v[0] * (.30 + rn() * .25) + zx * out * .75, 1.2 + rn() * 3.0 * k, v[2] * (.30 + rn() * .25) + zz * out * .75, .22 + rn() * .16, 2.2 + rn() * 1.6, .45 + rn() * .55, (.24 + .18 * k) * (.6 + rn() * .5), y); else this.emit(2, x + (rn() - .5) * .3, y + .06, z + (rn() - .5) * .3, v[0] * (.30 + rn() * .5) + zx * out * 1.15, 1.4 + rn() * 5.0 * k, v[2] * (.30 + rn() * .5) + zz * out * 1.15, .006 + rn() * rn() * .018, 0, .9, .95, y - .1); } }
    }
  },
  burst(x, y, z, n, k) { const r = Math.random; for (let i = 0; i < n; i++) { const a = r() * TAU, s = 1.5 + r() * 4 * k; this.emit(0, x + Math.cos(a) * .8, y + .15, z + Math.sin(a) * .8, Math.cos(a) * s, .8 + r() * 1.6, Math.sin(a) * s, .5, 2.4, 1 + r() * .7, .22 * k, y); if (i % 2) this.emit(3, x + Math.cos(a) * .6, y + .1, z + Math.sin(a) * .6, Math.cos(a) * s * 1.6, 2 + r() * 3.4, Math.sin(a) * s * 1.6, .005 + r() * .009, 0, .9, .95, y); } }
};
// ---------- marcas de pneu: fitas persistentes ----------
const Tracks = {
  max: 9000, i: 0, n: 0,
  init() { const F = 11; this.F = F; this.d = new Float32Array(4 * F); this.vb = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, this.max * 4 * F * 4, gl.DYNAMIC_DRAW); const I = new Uint32Array(this.max * 6); for (let k = 0; k < this.max; k++) I.set([k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 2, k * 4 + 1, k * 4 + 3], k * 6); const ib = GLX.buf(I, gl.ELEMENT_ARRAY_BUFFER); this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); const s = F * 4; gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, s, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, s, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, s, 28); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bindVertexArray(null); },
  clear(cars) { this.i = 0; this.n = 0; for (const c of cars) for (const w of c.wh) w.tk = null; },
  add(c) {
    const me = c.i === 0; for (const w of c.wh) {
      if (!me && w.k < 2) continue; if (!w.on || w.piso === PISO.agua) { w.tk = null; continue; } const x = w.p[0], z = w.p[2], y = W.h(x, z) + .014, t = w.tk; const wet = w.piso === PISO.molhada ? 1 : 0, al = w.piso === PISO.mato ? .35 : wet ? .75 : 1;
      if (!t) { w.tk = { x, y, z, v: 0, L: null, al: 0 }; continue; } const dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz); if (d < .42) continue; if (d > 5) { w.tk = null; continue; } const ux = dx / d, uz = dz / d, hw = .185, lx = uz * hw, lz = -ux * hw, L = [x + lx, W.h(x + lx, z + lz) + .014, z + lz], Rr = [x - lx, W.h(x - lx, z - lz) + .014, z - lz];
      if (t.L) { const D = [], P = (p, u, v, a) => D.push(p[0], p[1], p[2], ux, uz, 0, 0, u, v, a, wet); P(t.L, 1, t.v, t.al); P(t.R, -1, t.v, t.al); P(L, 1, t.v + d, al); P(Rr, -1, t.v + d, al); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferSubData(gl.ARRAY_BUFFER, this.i * 4 * this.F * 4, new Float32Array(D)); this.i = (this.i + 1) % this.max; this.n = Math.min(this.n + 1, this.max); } w.tk = { x, y, z, v: (t.v + d) % 100, L, R: Rr, al };
    }
  },
  draw(cam, F, C) { if (!this.n) return; gl.blendFuncSeparate(gl.DST_COLOR, gl.SRC_COLOR, gl.ZERO, gl.ONE); GLX.use(R.P.trk); gl.bindVertexArray(this.vao); gl.drawElements(gl.TRIANGLES, this.n * 6, gl.UNSIGNED_INT, 0); G.stat.d++; }
};
