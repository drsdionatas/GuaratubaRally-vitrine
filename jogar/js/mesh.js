'use strict';
// ============================================================
// Modelagem procedural: painéis, chanfros, tubos, tornos e oclusão ambiente por voxels
// Vértice (32 bytes): posição f32x3 | normal i8x4 | uv f32x2 | cor+AO u8x4 | rug, metal, verniz, id u8x4
// ============================================================
class Mesh {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.m = []; this.i = []; this.T = m4.id(); this.S = []; this.flip = false; this.mat({}); }
  mat(o) { this.M = Object.assign({ c: [.8, .8, .8], r: .6, m: 0, k: 0, id: 0, uv: null }, o); return this; }
  col(c) { this.M.c = c; return this; }
  push() { this.S.push([this.T, this.flip]); return this; }
  pop() { [this.T, this.flip] = this.S.pop(); return this; }
  mulT(m) { this.T = m4.mul(this.T, m); return this; }
  move(x, y, z) { return this.mulT(m4.rt([0, 0, 0, 1], [x, y, z])); }
  rot(ax, r) { return this.mulT(m4.rt(qt.axis(ax, r), [0, 0, 0])); }
  scale(x, y, z) { const o = m4.id(); o[0] = x; o[5] = y; o[10] = z; if (x * y * z < 0) this.flip = !this.flip; return this.mulT(o); }
  vert(p, n, u) {
    const T = this.T, M = this.M, q = m4.pt(T, p);
    // normal: transposta da inversa (aceita escala não uniforme)
    const sx = T[0] * T[0] + T[1] * T[1] + T[2] * T[2], sy = T[4] * T[4] + T[5] * T[5] + T[6] * T[6], sz = T[8] * T[8] + T[9] * T[9] + T[10] * T[10];
    const w = v3.norm(m4.dir(T, [n[0] / sx, n[1] / sy, n[2] / sz]));
    const t = M.uv ? M.uv(q, w, u) : (u || [0, 0]);
    this.p.push(q[0], q[1], q[2]); this.n.push(w[0], w[1], w[2]); this.uv.push(t[0], t[1]);
    const c = typeof M.c === 'function' ? M.c(q, w, u) : M.c;
    this.c.push(c[0], c[1], c[2], M.ao === undefined ? 1 : M.ao); this.m.push(M.r, M.m, M.k, M.id / 255);
    return this.p.length / 3 - 1;
  }
  tri(a, b, c) { this.flip ? this.i.push(a, c, b) : this.i.push(a, b, c); }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  // superfície paramétrica fn(u,v)->[x,y,z]; normal por diferenças centrais
  grid(fn, nu, nv, o) {
    o = o || {}; const P = [], cu = o.cu, cv = o.cv, ix = (i, j) => i * (nv + 1) + j, us = o.us, vs = o.vs;
    const U = i => us ? us[i] : i / nu, W = j => vs ? vs[j] : j / nv;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) P.push(fn(U(i), W(j)));
    const id = []; const s = o.inv ? -1 : 1;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const a = P[ix(cu && i === 0 ? nu - 1 : Math.max(i - 1, 0), j)], b = P[ix(cu && i === nu ? 1 : Math.min(i + 1, nu), j)], c = P[ix(i, cv && j === 0 ? nv - 1 : Math.max(j - 1, 0))], d = P[ix(i, cv && j === nv ? 1 : Math.min(j + 1, nv))];
      let n = v3.cross(v3.sub(b, a), v3.sub(d, c)); if (v3.len(n) < 1e-12) n = o.n0 || [0, 1, 0]; n = v3.mul(v3.norm(n), s);
      id.push(this.vert(P[ix(i, j)], n, [U(i), W(j)]));
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { if (o.skip && o.skip(i, j)) continue; const a = id[ix(i, j)], b = id[ix(i + 1, j)], c = id[ix(i + 1, j + 1)], d = id[ix(i, j + 1)]; s > 0 ? this.quad(a, b, c, d) : this.quad(a, d, c, b); }
    return this;
  }
  // caixa com chanfro arredondado (normais interpoladas)
  box(cx, cy, cz, sx, sy, sz, b) {
    b = Math.min(b === undefined ? .01 : b, sx / 2 * .98, sy / 2 * .98, sz / 2 * .98); const h = [sx / 2, sy / 2, sz / 2], V = {};
    const id = (a, s) => { const k = a + ':' + s.join(); if (V[k] !== undefined) return V[k]; const p = [0, 1, 2].map(i => s[i] * (h[i] - (i === a ? 0 : b))), n = [0, 0, 0]; n[a] = s[a]; return V[k] = this.vert([p[0] + cx, p[1] + cy, p[2] + cz], n, a === 0 ? [s[2] * .5 + .5, s[1] * .5 + .5] : a === 1 ? [s[0] * .5 + .5, s[2] * .5 + .5] : [s[0] * .5 + .5, s[1] * .5 + .5]); };
    const face = (a, q, l) => { // q: 4 vértices, corrige a orientação pela normal l
      const g = i => [this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]]; let nn = v3.cross(v3.sub(g(q[1]), g(q[0])), v3.sub(g(q[2]), g(q[0]))); const L = m4.dir(this.T, l); const ok = v3.dot(nn, L) > 0;
      const F = this.flip; this.flip = false; if (!ok) q = q.slice().reverse(); if (q.length === 4) this.quad(...q); else this.tri(...q); this.flip = F;
    };
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const u = (a + 1) % 3, v = (a + 2) % 3, mk = (x, y) => { const r = [0, 0, 0]; r[a] = s; r[u] = x; r[v] = y; return id(a, r); }; const l = [0, 0, 0]; l[a] = s; face(a, [mk(-1, -1), mk(1, -1), mk(1, 1), mk(-1, 1)], l); }
    if (b > 0) {
      for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, v = (a + 2) % 3; for (const x of [-1, 1]) for (const y of [-1, 1]) { const m = (f, e) => { const r = [0, 0, 0]; r[a] = e; r[u] = x; r[v] = y; return id(f, r); }; const l = [0, 0, 0]; l[u] = x; l[v] = y; face(a, [m(u, -1), m(u, 1), m(v, 1), m(v, -1)], l); } }
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) face(0, [id(0, [x, y, z]), id(1, [x, y, z]), id(2, [x, y, z])], [x, y, z]);
    }
    return this;
  }
  // tubo ao longo de uma polilinha suavizada
  tube(pts, r, seg, o) {
    o = o || {}; seg = seg || 8; let P = pts;
    if (o.smooth) { P = []; const n = pts.length; for (let i = 0; i < n - 1; i++) { const a = pts[Math.max(i - 1, 0)], b = pts[i], c = pts[i + 1], d = pts[Math.min(i + 2, n - 1)]; for (let k = 0; k < o.smooth; k++) { const t = k / o.smooth, t2 = t * t, t3 = t2 * t; P.push([0, 1, 2].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } } P.push(pts[n - 1]); }
    const n = P.length; let up = [0, 1, 0], prev = null, ring = []; const R = typeof r === 'function' ? r : () => r;
    for (let i = 0; i < n; i++) {
      const t = v3.norm(v3.sub(P[Math.min(i + 1, n - 1)], P[Math.max(i - 1, 0)]));
      if (!prev) { if (Math.abs(t[1]) > .9) up = [1, 0, 0]; } else up = prev;
      let s = v3.norm(v3.cross(t, up)), u = v3.cross(s, t); prev = u; const row = [], rr = R(i / (n - 1), i);
      for (let k = 0; k <= seg; k++) { const a = k / seg * TAU, c = Math.cos(a), d = Math.sin(a), nn = v3.add(v3.mul(s, c), v3.mul(u, d)); row.push(this.vert(v3.mad(P[i], nn, rr), nn, [i / (n - 1), k / seg])); }
      ring.push(row);
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) this.quad(ring[i][k], ring[i + 1][k], ring[i + 1][k + 1], ring[i][k + 1]);
    if (!o.open) for (const e of [0, n - 1]) { const t = v3.norm(e ? v3.sub(P[n - 1], P[n - 2]) : v3.sub(P[0], P[1])), c = this.vert(P[e], t, [e ? 1 : 0, .5]), rr = ring[e].map(v => { const T = this.T, F = this.flip; const id = this.p.length / 3; this.p.push(this.p[v * 3], this.p[v * 3 + 1], this.p[v * 3 + 2]); const w = v3.norm(m4.dir(T, t)); this.n.push(...w); this.uv.push(this.uv[v * 2], this.uv[v * 2 + 1]); this.c.push(...this.c.slice(v * 4, v * 4 + 4)); this.m.push(...this.m.slice(v * 4, v * 4 + 4)); return id; }); for (let k = 0; k < seg; k++) e ? this.tri(c, rr[k + 1], rr[k]) : this.tri(c, rr[k], rr[k + 1]); }
    return this;
  }
  // torno em torno do eixo Y local: perfil [[raio, altura], ...]
  lathe(pr, seg, o) {
    o = o || {}; const n = pr.length, a0 = o.a0 || 0, a1 = o.a1 === undefined ? TAU : o.a1, sharp = o.sharp; const rows = [];
    const nor = (i) => { const a = pr[Math.max(i - 1, 0)], b = pr[Math.min(i + 1, n - 1)], d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(d[0], d[1]) || 1; return [d[1] / l, -d[0] / l]; };
    const add = (i, q) => { const row = []; for (let k = 0; k <= seg; k++) { const a = a0 + (a1 - a0) * k / seg, c = Math.cos(a), s = Math.sin(a); row.push(this.vert([pr[i][0] * c, pr[i][1], pr[i][0] * s], [q[0] * c, q[1], q[0] * s], [k / seg, i / (n - 1)])); } return row; };
    if (sharp) { for (let i = 0; i < n - 1; i++) { const d = [pr[i + 1][0] - pr[i][0], pr[i + 1][1] - pr[i][1]], l = Math.hypot(d[0], d[1]) || 1, q = [d[1] / l, -d[0] / l]; rows.push([add(i, q), add(i + 1, q)]); } }
    else for (let i = 0; i < n - 1; i++) { if (!i) rows.r = add(0, nor(0)); const b = add(i + 1, nor(i + 1)); rows.push([rows.r, b]); rows.r = b; }
    for (const [a, b] of rows) for (let k = 0; k < seg; k++) this.quad(a[k], b[k], b[k + 1], a[k + 1]);
    return this;
  }
  sphere(c, r, seg, o) { const R = Array.isArray(r) ? r : [r, r, r]; return this.push().move(...c).scale(...R).lathe(Array.from({ length: (seg >> 1) + 1 }, (_, i) => { const a = -PI / 2 + PI * i / (seg >> 1); return [Math.max(Math.cos(a), 1e-4), Math.sin(a)]; }), seg, o).pop(); }
  // prisma: polígono 2D (x,y) anti-horário extrudado em z0..z1 com chanfro
  prism(poly, z0, z1, b, o) {
    o = o || {}; b = b || 0; const n = poly.length; let A = 0; for (let i = 0; i < n; i++) { const p = poly[i], q = poly[(i + 1) % n]; A += p[0] * q[1] - q[0] * p[1]; } if (A < 0) poly = poly.slice().reverse();
    const ins = poly.map((p, i) => { const a = poly[(i + n - 1) % n], c = poly[(i + 1) % n], d1 = v3.norm([p[0] - a[0], p[1] - a[1], 0]), d2 = v3.norm([c[0] - p[0], c[1] - p[1], 0]), n1 = [-d1[1], d1[0]], n2 = [-d2[1], d2[0]]; let m = [n1[0] + n2[0], n1[1] + n2[1]]; const l = m[0] * n1[0] + m[1] * n1[1]; const k = Math.min(b / Math.max(l, .3), b * 2.4); return [p[0] + m[0] * k, p[1] + m[1] * k]; });
    const cap = (z, s) => { const id = ins.map(p => this.vert([p[0], p[1], z], [0, 0, s], p)); for (const [a, c, d] of earcut2(ins)) s > 0 ? this.tri(id[a], id[c], id[d]) : this.tri(id[a], id[d], id[c]); return id; };
    const c1 = o.noFront ? null : cap(z1, 1), c0 = o.noBack ? null : cap(z0, -1);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, p = poly[i], q = poly[j], d = v3.norm([q[0] - p[0], q[1] - p[1], 0]), N = [d[1], -d[0], 0];
      const a = this.vert([p[0], p[1], z1 - b], N, p), e = this.vert([q[0], q[1], z1 - b], N, q), f = this.vert([q[0], q[1], z0 + b], N, q), g = this.vert([p[0], p[1], z0 + b], N, p); this.quad(a, g, f, e);
      if (b > 0) { if (c1) this.quad(c1[i], a, e, c1[j]); if (c0) this.quad(c0[j], f, g, c0[i]); }
    }
    return this;
  }
  add(o) { // concatena outra malha aplicando a transformação atual
    const b = this.p.length / 3, n = o.p.length / 3; for (let k = 0; k < n; k++) { const q = m4.pt(this.T, [o.p[k * 3], o.p[k * 3 + 1], o.p[k * 3 + 2]]), w = v3.norm(m4.dir(this.T, [o.n[k * 3], o.n[k * 3 + 1], o.n[k * 3 + 2]])); this.p.push(...q); this.n.push(...w); }
    for (const k of ['uv', 'c', 'm']) for (const x of o[k]) this[k].push(x); for (let k = 0; k < o.i.length; k += 3) this.flip ? this.i.push(o.i[k] + b, o.i[k + 2] + b, o.i[k + 1] + b) : this.i.push(o.i[k] + b, o.i[k + 1] + b, o.i[k + 2] + b); return this;
  }
  // ---------- oclusão ambiente por voxels ----------
  ao(cell, rays, dist, o) {
    o = o || {}; const p = this.p, I = this.i, nV = p.length / 3; let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let k = 0; k < p.length; k++) { const a = k % 3; if (p[k] < mn[a]) mn[a] = p[k]; if (p[k] > mx[a]) mx[a] = p[k]; }
    mn = mn.map(x => x - cell * 2); const d = mx.map((x, a) => Math.ceil((x - mn[a]) / cell) + 3), g = new Uint8Array(d[0] * d[1] * d[2]);
    const mark = (x, y, z) => { g[(((x - mn[0]) / cell) | 0) + d[0] * ((((y - mn[1]) / cell) | 0) + d[1] * (((z - mn[2]) / cell) | 0))] = 1; };
    for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, e1 = Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]), e2 = Math.hypot(p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]), e3 = Math.hypot(p[c] - p[b], p[c + 1] - p[b + 1], p[c + 2] - p[b + 2]); const n = Math.min(80, Math.ceil(Math.max(e1, e2, e3) / (cell * .7)) + 1); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v; mark(p[a] * w + p[b] * u + p[c] * v, p[a + 1] * w + p[b + 1] * u + p[c + 1] * v, p[a + 2] * w + p[b + 2] * u + p[c + 2] * v); } }
    const D = []; for (let k = 0; k < rays; k++) { const y = 1 - 2 * (k + .5) / rays, r = Math.sqrt(1 - y * y), a = k * 2.39996; D.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
    const N = this.n, st = Math.ceil(dist / cell), fl = o.floor === undefined ? -1e9 : o.floor;
    for (let k = 0; k < nV; k++) {
      const nx = N[k * 3], ny = N[k * 3 + 1], nz = N[k * 3 + 2], x0 = p[k * 3] + nx * cell * 1.6, y0 = p[k * 3 + 1] + ny * cell * 1.6, z0 = p[k * 3 + 2] + nz * cell * 1.6; let s = 0, w = 0;
      for (let r = 0; r < rays; r++) {
        const q = D[r], c = q[0] * nx + q[1] * ny + q[2] * nz; if (c <= .02) continue; w += c; let v = 1;
        for (let t = 0; t < st; t++) { const x = x0 + q[0] * t * cell, y = y0 + q[1] * t * cell, z = z0 + q[2] * t * cell; if (y < fl) { const u = Math.min(1, Math.max((x - mn[0]) / (mx[0] - mn[0]), 0)), h = Math.abs(z) / (mx[2] + .01); v = (u > .06 && u < .94 && h < .95) ? .12 : .75; break; } const i = ((x - mn[0]) / cell) | 0, j = ((y - mn[1]) / cell) | 0, l = ((z - mn[2]) / cell) | 0; if (i < 0 || j < 0 || l < 0 || i >= d[0] || j >= d[1] || l >= d[2]) { if (o.floor === undefined || q[1] >= 0) break; continue; } if (g[i + d[0] * (j + d[1] * l)]) { v = t / st * .35; break; } }
        s += c * v;
      }
      const a = w > 0 ? s / w : 1; this.c[k * 4 + 3] = Math.pow(a, o.pow || 1);
    }
    return this;
  }
  // reordena os triângulos em blocos do terreno (descarte por trecho)
  chunks(cell) {
    const p = this.p, I = this.i, M = new Map(); for (let t = 0; t < I.length; t += 3) { const x = (p[I[t] * 3] + p[I[t + 1] * 3] + p[I[t + 2] * 3]) / 3, z = (p[I[t] * 3 + 2] + p[I[t + 1] * 3 + 2] + p[I[t + 2] * 3 + 2]) / 3, k = Math.floor(x / cell) + ',' + Math.floor(z / cell); let e = M.get(k); if (!e) M.set(k, e = { i: [], a: [1e9, 1e9, 1e9], b: [-1e9, -1e9, -1e9] }); for (let q = 0; q < 3; q++) { const v = I[t + q]; e.i.push(v); for (let a = 0; a < 3; a++) { const w = p[v * 3 + a]; if (w < e.a[a]) e.a[a] = w; if (w > e.b[a]) e.b[a] = w; } } }
    const out = []; let o = 0; this.i = []; for (const e of M.values()) { out.push({ o, n: e.i.length, c: [0, 1, 2].map(a => (e.a[a] + e.b[a]) / 2), r: Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1], e.b[2] - e.a[2]) / 2 }); for (const v of e.i) this.i.push(v); o += e.i.length; } this.ck = out; return this;
  }
  // empacota e envia para a GPU
  build(o) {
    o = o || {}; const n = this.p.length / 3, ab = new ArrayBuffer(n * 32), f = new Float32Array(ab), b = new Int8Array(ab), u = new Uint8Array(ab), B = x => clamp(Math.round(x * 255), 0, 255);
    let R = 0, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let k = 0; k < n; k++) {
      const w = k * 8, q = k * 32; for (let a = 0; a < 3; a++) { const x = this.p[k * 3 + a]; f[w + a] = x; if (x < mn[a]) mn[a] = x; if (x > mx[a]) mx[a] = x; b[q + 12 + a] = Math.round(this.n[k * 3 + a] * 127); }
      f[w + 4] = this.uv[k * 2]; f[w + 5] = this.uv[k * 2 + 1]; for (let a = 0; a < 4; a++) { u[q + 24 + a] = B(this.c[k * 4 + a]); u[q + 28 + a] = B(this.m[k * 4 + a]); }
      R = Math.max(R, Math.hypot(this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2]));
    }
    const I = n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i);
    if (o.cpu) return { data: ab, idx: I, n };
    const r = { vb: GLX.buf(ab), ib: GLX.buf(I, gl.ELEMENT_ARRAY_BUFFER), count: I.length, type: n > 65535 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, R, mn, mx, tris: I.length / 3, verts: n };
    r.vao = Mesh.vao(r); r.ck = this.ck; return r;
  }
  static attribs() {
    const s = 32; gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, s, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, s, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, s, 16); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, s, 24); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, s, 28);
  }
  static vao(r, inst) { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, r.vb); Mesh.attribs(); if (inst) Mesh.instAttribs(inst, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, r.ib); gl.bindVertexArray(null); return v; }
  // instância (48 bytes): pos+yaw f32x4 | escala xyz + semente f32x4 | cor1 u8x4 | cor2 u8x4 | extra f32x2
  static instAttribs(ib, off) { gl.bindBuffer(gl.ARRAY_BUFFER, ib); const s = 48; for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(5 + i); gl.vertexAttribDivisor(5 + i, 1); } gl.vertexAttribPointer(5, 4, gl.FLOAT, false, s, off); gl.vertexAttribPointer(6, 4, gl.FLOAT, false, s, off + 16); gl.vertexAttribPointer(7, 4, gl.UNSIGNED_BYTE, true, s, off + 32); gl.vertexAttribPointer(8, 4, gl.UNSIGNED_BYTE, true, s, off + 36); }
}
// triangulação por corte de orelhas (polígono simples anti-horário)
function earcut2(P) {
  const n = P.length, id = [...Array(n).keys()], out = []; const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let g = 0; while (id.length > 3 && g++ < 5000) {
    let ok = false; for (let i = 0; i < id.length; i++) {
      const a = id[(i + id.length - 1) % id.length], b = id[i], c = id[(i + 1) % id.length]; if (cr(P[a], P[b], P[c]) <= 1e-12) continue; let inn = false;
      for (const k of id) { if (k === a || k === b || k === c) continue; const p = P[k]; if (cr(P[a], P[b], p) >= 0 && cr(P[b], P[c], p) >= 0 && cr(P[c], P[a], p) >= 0) { inn = true; break; } }
      if (!inn) { out.push([a, b, c]); id.splice(i, 1); ok = true; break; }
    } if (!ok) { id.splice(0, 1); }
  } if (id.length === 3) out.push([id[0], id[1], id[2]]); return out;
}
// ---------- lote de instâncias ----------
class Inst {
  constructor(geo, cap) { this.geo = geo; this.cap = cap; this.ab = new ArrayBuffer(cap * 48); this.f = new Float32Array(this.ab); this.u = new Uint8Array(this.ab); this.n = 0; this.vb = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, this.ab, gl.DYNAMIC_DRAW); this.vaos = (Array.isArray(geo) ? geo : [geo]).map(g => Mesh.vao(g, this.vb)); this.list = []; }
  static write(f, u, k, o) { const w = k * 12, q = k * 48; f[w] = o.x; f[w + 1] = o.y; f[w + 2] = o.z; f[w + 3] = o.yaw || 0; const s = o.s || 1; f[w + 4] = o.sx || s; f[w + 5] = o.sy || s; f[w + 6] = o.sz || s; f[w + 7] = o.seed || 0; const a = o.c1 || [1, 1, 1], b = o.c2 || a; for (let i = 0; i < 3; i++) { u[q + 32 + i] = clamp(a[i] * 255, 0, 255); u[q + 36 + i] = clamp(b[i] * 255, 0, 255); } u[q + 35] = clamp((o.a1 || 0) * 255, 0, 255); u[q + 39] = clamp((o.a2 || 0) * 255, 0, 255); }
  // organiza as instâncias em blocos do terreno para descarte rápido
  static_(list, cell) {
    cell = cell || 26; const K = o => (Math.floor(o.x / cell) + 200) * 1000 + Math.floor(o.z / cell) + 200; const L = list.slice().sort((a, b) => K(a) - K(b)); this.list = L; this.cpu = new ArrayBuffer(L.length * 48); const f = this.cf = new Float32Array(this.cpu), u = new Uint8Array(this.cpu); L.forEach((o, i) => Inst.write(f, u, i, o)); this.ch = [];
    for (let i = 0; i < L.length;) { const k = K(L[i]); let j = i, x = 0, y = 0, z = 0, s = 0; while (j < L.length && K(L[j]) === k) { x += L[j].x; y += L[j].y; z += L[j].z; s = Math.max(s, L[j].s || 1, L[j].sx || 0, L[j].sy || 0, L[j].sz || 0); j++; } const n = j - i; x /= n; y /= n; z /= n; let r = 0; for (let q = i; q < j; q++) r = Math.max(r, Math.hypot(L[q].x - x, L[q].y - y, L[q].z - z)); this.ch.push([i, n, x, y, z, r, s]); i = j; } return this;
  }
  // seleciona blocos visíveis (frustum + distância) e envia
  cull(F, cam, max, min, rad) {
    let k = 0; const mn = min || 0, C = this.ch; for (let q = 0; q < C.length; q++) { const c = C[q], dx = c[2] - cam[0], dz = c[4] - cam[2], d = Math.sqrt(dx * dx + dz * dz), e = Math.min(c[5], 14); if (d - e > max || (mn > 0 && d - e <= mn)) continue; const r = c[5] + rad * c[6] * 1.5; if (F && !inFrustum(F, c[2], c[3] + rad * .5, c[4], r)) continue; const n = Math.min(c[1], this.cap - k); if (n <= 0) break; this.f.set(this.cf.subarray(c[0] * 12, (c[0] + n) * 12), k * 12); k += n; }
    this.n = k; if (k) { gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.f, 0, k * 12); } return k;
  }
  upload(n) { this.n = n; if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.u, 0, n * 48); } }
  draw(i) { if (!this.n) return; const g = Array.isArray(this.geo) ? this.geo[i || 0] : this.geo; gl.bindVertexArray(this.vaos[i || 0]); gl.drawElementsInstanced(gl.TRIANGLES, g.count, g.type, 0, this.n); G.stat.d++; G.stat.t += g.count / 3 * this.n; }
}
G.stat = { d: 0, t: 0 };
// desenha só os blocos visíveis
const drawChunks = (g, F, cam, max) => { gl.bindVertexArray(g.vao); const b = g.type === gl.UNSIGNED_INT ? 4 : 2; let o = -1, n = 0; const fl = () => { if (n) { gl.drawElements(gl.TRIANGLES, n, g.type, o * b); G.stat.d++; G.stat.t += n / 3; } n = 0; }; for (const c of g.ck) { const vis = inFrustum(F, c.c[0], c.c[1], c.c[2], c.r) && (!max || Math.hypot(c.c[0] - cam[0], c.c[2] - cam[2]) - c.r < max); if (vis) { if (n && o + n === c.o) n += c.n; else { fl(); o = c.o; n = c.n; } } else fl(); } fl(); };
const drawGeo = g => { gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, g.count, g.type, 0); G.stat.d++; G.stat.t += g.count / 3; };
