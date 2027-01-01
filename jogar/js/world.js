'use strict';
// ============================================================
// Relevo de Guaratuba: praia do Brejatuba, dunas, Morro do Cristo e traçado da pista
// ============================================================
const W = { X0: -700, Z0: -440, NX: 2048, NZ: 1024, CELL: .75 };
W.SX = W.NX * W.CELL; W.SZ = W.NZ * W.CELL;
// ---------- mesmas contas do shader do mar ----------
const TW = 8.6;
const shoreZ = x => 6 * Math.sin(x * .00476 + 1.1) + 3 * Math.sin(x * .01205);
const phx = x => .55 * vn1(x * .0217) + .22 * vn1(x * .061 + 9);
const ampS = (x, i) => .34 + .24 * h11(i + 3) + .20 * (vn1(x * .083 + i * 7.31) - .5) + .07 * (vn1(x * .33 + i * 3.17) - .5);
const swS = f => f < .3 ? Math.sin(f * 5.23598) : Math.pow(Math.max(1 - (f - .3) / .7, 0), 1.35);
function swashLevel(x, t) { const p = t / TW + phx(x), i = Math.floor(p); return ampS(x, i) * swS(p - i); }
const trav = D => 22.8 * (Math.sqrt(.028 * Math.max(D, 0) + .35) - .5916) / TW;
function surfH(x, z, t) {
  const D = z - shoreZ(x); if (D < -3 || D > 420) return 0;
  const ps = t / TW + phx(x) * sstep(130, 10, D) + phx(x * .55 + 40) * .8 * sstep(10, 130, D) + trav(D), i = Math.floor(ps), th = ps - i;
  const m0 = vn1(x * .026 + i * 5.71) * .72 + vn1(x * .083 + i * 2.13) * .28, m1 = vn1(x * .026 + (i + 1) * 5.71) * .72 + vn1(x * .083 + (i + 1) * 2.13) * .28;
  const E = .07 + .86 * sstep(0, 58, D) - .62 * sstep(60, 150, D);
  return E * ((.45 + .9 * m0) * Math.exp(-Math.pow(th / .17, 1.25)) + (.45 + .9 * m1) * Math.exp(-Math.pow((1 - th) / .062, 1.6))) * sstep(-3, 2, D);
}
// profundidade de água em um ponto (0 = seco)
W.water = (x, z, h, t) => { if (h > 1.1 || shoreZ(x) - z > 70) return 0; const a = swashLevel(x, t) - h, b = surfH(x, z, t) - .02 - h; return Math.max(0, Math.min(a, .12), b); };

// ============================================================ PISTA
// pontos de controle (x, z, meia-largura). Sentido: +X pela praia, volta pelas dunas
const CTRL = [
  ...[-420, -300, -180, -60, 60, 180, 290].map(x => [x, shoreZ(x) - 16.5, 12]), [378, -19, 11],
  [440, -44, 9], [478, -90, 8], [468, -142, 8], [424, -172, 8], [364, -170, 7.5], [306, -190, 7.5], [264, -236, 7.5], [204, -270, 7.5], [136, -262, 7.5],
  [76, -220, 7.5], [12, -200, 7.5], [-54, -222, 7.5], [-112, -264, 7.5], [-184, -276, 7.5], [-250, -242, 7.5], [-306, -196, 7.5], [-372, -176, 7],
  [-440, -188, 7], [-504, -170, 7.5], [-546, -120, 8], [-540, -64, 8.5], [-494, -32, 10]];
// saltos: x, z, comprimento da rampa, altura
const JUMPS = [[150, -266, 20, 1.5], [-40, -216, 15, 1.0], [-206, -268, 19, 1.5], [-388, -178, 9, .40], [-404, -181, 9, .42], [-420, -184, 9, .38]];
const T = { n: 0 };
function buildTrack() {
  const P = CTRL, n = P.length, raw = [];
  for (let i = 0; i < n; i++) {
    const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n], D = (p, q) => Math.sqrt(Math.hypot(p[0] - q[0], p[1] - q[1]));
    const t0 = 0, t1 = D(a, b), t2 = t1 + D(b, c), t3 = t2 + D(c, d);
    for (let k = 0; k < 40; k++) { const t = lerp(t1, t2, k / 40), o = []; for (let q = 0; q < 3; q++) { const A1 = (t1 - t) / t1 * a[q] + t / t1 * b[q], A2 = (t2 - t) / (t2 - t1) * b[q] + (t - t1) / (t2 - t1) * c[q], A3 = (t3 - t) / (t3 - t2) * c[q] + (t - t2) / (t3 - t2) * d[q], B1 = (t2 - t) / t2 * A1 + t / t2 * A2, B2 = (t3 - t) / (t3 - t1) * A2 + (t - t1) / (t3 - t1) * A3; o.push((t2 - t) / (t2 - t1) * B1 + (t - t1) / (t2 - t1) * B2); } raw.push(o); }
  }
  let L = [0]; for (let i = 0; i < raw.length; i++) { const q = raw[(i + 1) % raw.length]; L.push(L[i] + Math.hypot(q[0] - raw[i][0], q[1] - raw[i][1])); }
  T.len = L[raw.length]; T.n = Math.round(T.len / 2); T.ds = T.len / T.n; const N = T.n;
  for (const k of ['x', 'z', 'w', 'tx', 'tz', 'k', 'h', 'line', 'v']) T[k] = new Float32Array(N);
  let j = 0; for (let i = 0; i < N; i++) { const s = i * T.ds; while (L[j + 1] < s) j++; const f = (s - L[j]) / (L[j + 1] - L[j]), a = raw[j], b = raw[(j + 1) % raw.length]; T.x[i] = lerp(a[0], b[0], f); T.z[i] = lerp(a[1], b[1], f); T.w[i] = lerp(a[2], b[2], f); }
  for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (i + 1) % N, dx = T.x[b] - T.x[a], dz = T.z[b] - T.z[a], l = Math.hypot(dx, dz); T.tx[i] = dx / l; T.tz[i] = dz / l; }
  for (let i = 0; i < N; i++) { const a = (i + N - 2) % N, b = (i + 2) % N; T.k[i] = (T.tx[a] * T.tz[b] - T.tz[a] * T.tx[b]) / (4 * T.ds); } // >0 curva à direita
}
// posição no traçado: s em metros -> ponto, direção, altura
T.at = (s, lat) => { const N = T.n; let u = s / T.ds; u = ((u % N) + N) % N; const i = Math.floor(u), j = (i + 1) % N, f = u - i, tx = lerp(T.tx[i], T.tx[j], f), tz = lerp(T.tz[i], T.tz[j], f), l = Math.hypot(tx, tz), x = lerp(T.x[i], T.x[j], f), z = lerp(T.z[i], T.z[j], f); lat = lat || 0; return { x: x - tz / l * lat, z: z + tx / l * lat, tx: tx / l, tz: tz / l, w: lerp(T.w[i], T.w[j], f), k: lerp(T.k[i], T.k[j], f), i }; };
// ponto mais próximo a partir de um palpite (índice)
T.near = (x, z, g, win) => { const N = T.n; let b = 1e9, bi = 0; if (g === undefined || g < 0) { for (let i = 0; i < N; i += 2) { const d = sq(T.x[i] - x) + sq(T.z[i] - z); if (d < b) { b = d; bi = i; } } g = bi; win = 3; b = 1e9; } win = win || 14; for (let k = -win; k <= win; k++) { const i = (g + k + N * 4) % N, d = sq(T.x[i] - x) + sq(T.z[i] - z); if (d < b) { b = d; bi = i; } } const dx = x - T.x[bi], dz = z - T.z[bi], al = dx * T.tx[bi] + dz * T.tz[bi]; return { i: bi, s: bi * T.ds + al, d: -dx * T.tz[bi] + dz * T.tx[bi], dist: Math.sqrt(b) }; };

// ============================================================ ALTURAS
const HILL = { x: 668, z: -42, rx: 142, rz: 122, h: 38 };
function baseH(x, z) {
  const up = shoreZ(x) - z; let h;
  if (up < 0) { const D = -up; h = D < 70 ? -.028 * D : Math.max(-1.96 - (D - 70) * .012, -8); }
  else h = up < 45 ? .0285 * up : up < 74 ? 1.2825 + (up - 45) * .018 : 1.8045 + Math.min(up - 74, 120) * .010;
  if (up > 60) {
    const a = 1.6 + 4.6 * NOISE.vn(x / 58 + 3.3, 7.7); h += a * Math.exp(-sq((up - 93 - 7 * (NOISE.vn(x / 40, 2.2) - .5)) / 15));
    const wd = sstep(92, 135, up) * (1 - sstep(292, 345, up));
    if (wd > 0) {
      const q = -(z + 62 * (NOISE.fbm(x / 185 + 4, z / 185 + 1, 3) - .5)) + .20 * x; let p = q / 92; p -= Math.floor(p);
      let f; if (p < .60) { const r = p / .60; f = .55 * r * r * (3 - 2 * r) + .45 * Math.pow(r, 1.5); } else { const r = (p - .60) / .40; f = (1 - r) * (1 - r); }
      const A = 3.2 + 11.5 * sstep(.34, .70, NOISE.fbm(x / 210 + 8.4, z / 210 + 3.1, 3)); h += wd * (A * f + 2.4 * (NOISE.fbm(x / 47, z / 47, 3) - .5));
    }
    if (up > 300) h = lerp(h, 4.1, sstep(300, 350, up));
  }
  h += .10 * (NOISE.vn(x / 13, z / 9) - .5) * sstep(20, 60, up);
  // Morro do Cristo
  const dx = (x - HILL.x) / HILL.rx, dz = (z - HILL.z) / HILL.rz, r2 = dx * dx + dz * dz;
  if (r2 < 1.25) { const nn = NOISE.fbm(x / 34 + 2, z / 34 + 5, 4) - .5, r = Math.sqrt(r2); let k = HILL.h * Math.pow(Math.max(0, 1 - r2 * (1 + .55 * nn)), 1.05) + nn * 11 * sstep(.12, .45, r); k = Math.min(k, HILL.h - .8 * sstep(.13, .0, r)); if (r < .16) k = lerp(k, HILL.h - .8, sstep(.16, .09, r)); h = Math.max(h, k) + (k > h - 3 ? .3 * Math.exp(-sq(k - h)) : 0); }
  return h;
}
function buildWorld(prog) {
  buildTrack(); const { NX, NZ, CELL, X0, Z0 } = W, HX = NX / 2 + 4, HZ = NZ / 2 + 4, hc = CELL * 2, hm = new Float32Array(HX * HZ);
  const ox = X0 - hc * 1.5, oz = Z0 - hc * 1.5; for (let j = 0; j < HZ; j++) for (let i = 0; i < HX; i++) hm[j * HX + i] = baseH(ox + i * hc, oz + j * hc);
  // interpolação cúbica (B-spline) da grade grossa para a fina
  const H = W.H = new Float32Array(NX * NZ), B = f => [(1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f * f + 4) / 6, (-3 * f ** 3 + 3 * f * f + 3 * f + 1) / 6, f ** 3 / 6], t2 = new Float32Array(NX * HZ);
  for (let i = 0; i < NX; i++) { const u = (X0 + (i + .5) * CELL - ox) / hc, k = Math.floor(u), b = B(u - k); for (let j = 0; j < HZ; j++) { const r = j * HX + k; t2[j * NX + i] = hm[r - 1] * b[0] + hm[r] * b[1] + hm[r + 1] * b[2] + hm[r + 2] * b[3]; } }
  for (let j = 0; j < NZ; j++) { const u = (Z0 + (j + .5) * CELL - oz) / hc, k = Math.floor(u), b = B(u - k), r0 = (k - 1) * NX, r1 = k * NX, r2 = r1 + NX, r3 = r2 + NX, q = j * NX; for (let i = 0; i < NX; i++) H[q + i] = t2[r0 + i] * b[0] + t2[r1 + i] * b[1] + t2[r2 + i] * b[2] + t2[r3 + i] * b[3]; }
  // perfil da pista: base suavizada + saltos
  const N = T.n; for (let i = 0; i < N; i++) T.h[i] = W.h(T.x[i], T.z[i]);
  for (let r = 0; r < 5; r++) { const c = T.h.slice(), w = 7; for (let i = 0; i < N; i++) { let s = 0, m = 0; for (let k = -w; k <= w; k++) { const g = Math.exp(-sq(k / 4.2)); s += g * c[(i + k + N) % N]; m += g; } T.h[i] = s / m; } }
  T.jumps = []; for (const [x, z, l, a] of JUMPS) { const q = T.near(x, z), i0 = q.i, up = Math.round(l / T.ds), dn = Math.round(l * .55 / T.ds); T.jumps.push({ i: i0, s: i0 * T.ds, a }); for (let k = 0; k <= up; k++) { const r = k / up; T.h[(i0 - up + k + N) % N] += a * r * r * (1.6 - .6 * r); } for (let k = 1; k < dn; k++) { const r = 1 - k / dn; T.h[(i0 + k) % N] += a * r * r * (3 - 2 * r); } }
  // campo de distância lateral + aplainamento
  const LD = new Float32Array(NX * NZ).fill(60), LH = new Float32Array(NX * NZ), LW = new Float32Array(NX * NZ), R = 40;
  for (let k = 0; k < N; k++) {
    const x = T.x[k], z = T.z[k], tx = T.tx[k], tz = T.tz[k], i0 = Math.max(0, Math.floor((x - R - X0) / CELL)), i1 = Math.min(NX - 1, Math.ceil((x + R - X0) / CELL)), j0 = Math.max(0, Math.floor((z - R - Z0) / CELL)), j1 = Math.min(NZ - 1, Math.ceil((z + R - Z0) / CELL)), hd = T.ds * .5 + .02 + CELL * .5, k2 = (k + 1) % N, k0 = (k + N - 1) % N;
    for (let j = j0; j <= j1; j++) { const dz = Z0 + (j + .5) * CELL - z; for (let i = i0; i <= i1; i++) { const dx = X0 + (i + .5) * CELL - x, al = dx * tx + dz * tz, cv = T.k[k], d = -dx * tz + dz * tx; if (Math.abs(al) > hd * (1 + Math.abs(cv * d) * 1.5)) continue; const q = j * NX + i; if (Math.abs(d) < Math.abs(LD[q])) { LD[q] = d; const f = clamp(al / T.ds, -1, 1); LH[q] = f > 0 ? lerp(T.h[k], T.h[k2], f) : lerp(T.h[k], T.h[k0], -f); LW[q] = T.w[k]; } } }
  }
  for (let j = 0, q = 0; j < NZ; j++) for (let i = 0; i < NX; i++, q++) {
    const d = Math.abs(LD[q]); if (d > 38) continue; const w = LW[q], x = X0 + (i + .5) * CELL, z = Z0 + (j + .5) * CELL, up = shoreZ(x) - z, dn = sstep(34, 62, up); if (dn <= 0) continue;
    const m = (1 - sstep(w + .5, w + 17, d)) * dn; H[q] = lerp(H[q], LH[q], m) + dn * (.26 * Math.exp(-sq((d - w - .9) / 1.1)) * (.5 + NOISE.vn(x / 5, z / 5)) - .05 * Math.exp(-sq(d / 3.4)));
  }
  // ruído fino fora da pista
  for (let j = 0, q = 0; j < NZ; j++) for (let i = 0; i < NX; i++, q++) { const x = X0 + (i + .5) * CELL, z = Z0 + (j + .5) * CELL, up = shoreZ(x) - z; if (up < 24) continue; H[q] += .13 * (NOISE.vn(x / 2.6, z / 2.6) - .5) * sstep(24, 60, up) * (.25 + .75 * sstep(4, 11, Math.abs(LD[q]))); }
  // inclinações, distância lateral e vegetação
  const g = new Float32Array(NX * NZ * 4), c2 = 1 / (2 * CELL); W.veg = new Float32Array(NX * NZ);
  for (let j = 0, q = 0; j < NZ; j++) { const a = Math.max(j - 1, 0) * NX, b = Math.min(j + 1, NZ - 1) * NX; for (let i = 0; i < NX; i++, q++) {
    const sx = (H[j * NX + Math.min(i + 1, NX - 1)] - H[j * NX + Math.max(i - 1, 0)]) * c2, sz = (H[b + i] - H[a + i]) * c2; g[q * 4] = sx; g[q * 4 + 1] = sz; g[q * 4 + 2] = LD[q];
    const x = X0 + (i + .5) * CELL, z = Z0 + (j + .5) * CELL, up = shoreZ(x) - z; let v = 0;
    if (up > 66) { const f = NOISE.fbm(x / 46 + 1, z / 46 + 4, 3); v = sstep(.47, .62, f + .13 * sstep(-180, -330, x) + .20 * sstep(268, 325, up)) * sstep(72, 98, up) * (1 - sstep(.46, .66, Math.hypot(sx, sz))) * sstep(9, 17, Math.abs(LD[q])); }
    const r = Math.hypot((x - HILL.x) / HILL.rx, (z - HILL.z) / HILL.rz); if (r < 1.02 && H[q] > 2.2) v = Math.max(v, sstep(1.02, .92, r) * (z > 28 ? 1 - sstep(28, 52, z) : 1));
    g[q * 4 + 3] = W.veg[q] = v; } }
  W.LD = LD; W.ground = g;
}
// ---------- consultas ----------
W.h = (x, z) => { const { NX, NZ, H } = W; let u = (x - W.X0) / W.CELL - .5, v = (z - W.Z0) / W.CELL - .5; u = clamp(u, 0, NX - 1.001); v = clamp(v, 0, NZ - 1.001); const i = u | 0, j = v | 0, f = u - i, g = v - j, q = j * NX + i; return (H[q] * (1 - f) + H[q + 1] * f) * (1 - g) + (H[q + NX] * (1 - f) + H[q + NX + 1] * f) * g; };
W.smp = (A, x, z) => { const i = clamp(((x - W.X0) / W.CELL) | 0, 0, W.NX - 1), j = clamp(((z - W.Z0) / W.CELL) | 0, 0, W.NZ - 1); return A[j * W.NX + i]; };
W.nor = (x, z) => { const e = .45, a = W.h(x + e, z) - W.h(x - e, z), b = W.h(x, z + e) - W.h(x, z - e), l = Math.hypot(a, 2 * e, b); return [-a / l, 2 * e / l, -b / l]; };

// ============================================================ GPU do terreno (CDLOD)
const Terrain = {
  init() {
    const { NX, NZ } = W; this.tH = GLX.tex(NX, NZ, gl.R32F, gl.RED, gl.FLOAT, W.H, { near: true });
    this.tHs = GLX.tex(NX, NZ, gl.R16F, gl.RED, gl.FLOAT, W.H, {}); this.tG = GLX.tex(NX, NZ, gl.RGBA16F, gl.RGBA, gl.FLOAT, W.ground, { mip: GLX.hdr, aniso: 4 }); W.ground = null;
    Rut.init(); this.world = [W.X0, W.Z0, 1 / W.SX, 1 / W.SZ]; this.grid(32); },
  // malha do bloco: 16 (leve) ou 32 células por lado
  grid(n) {
    if (n === this.n) return; const p = [], I = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) p.push(i / n, 0, j / n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; if ((i + j) & 1) I.push(a, c, b, b, c, d); else I.push(a, c, d, a, d, b); }
    this.n = n; const v = this.vao = gl.createVertexArray(), vb = GLX.buf(new Float32Array(p)), ib = GLX.buf(new Uint16Array(I), gl.ELEMENT_ARRAY_BUFFER); this.count = I.length; this.inst = gl.createBuffer(); this.data = new Float32Array(4 * 1100);
    gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 16, 0); gl.vertexAttribDivisor(5, 1); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bindVertexArray(null);
  },
  select(cam, F, R0) {
    let k = 0; const D = this.data, cx = cam[0], cz = cam[2], R = L => R0 * (1 << L);
    const rec = (x, z, s, L) => {
      const d = Math.max(Math.max(x - cx, cx - x - s, 0), Math.max(z - cz, cz - z - s, 0)); const mx = x + s / 2, mz = z + s / 2, my = W.h(mx, mz); if (!inFrustum(F, mx, my, mz, s * .71 + 14 + (L > 5 ? 20 : 0))) return;
      if (L > 0 && d < R(L - 1)) { const h = s / 2; rec(x, z, h, L - 1); rec(x + h, z, h, L - 1); rec(x, z + h, h, L - 1); rec(x + h, z + h, h, L - 1); return; }
      if (k < 1100) { D[k * 4] = x; D[k * 4 + 1] = z; D[k * 4 + 2] = s; D[k * 4 + 3] = L; k++; }
    };
    rec(-6144, -5816, 6144, 11); rec(0, -5816, 6144, 11); // 2 níveis extras: células de 9 a 19 cm perto da câmera
    this.k = k; gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D, 0, k * 4);
  },
  draw() { gl.bindVertexArray(this.vao); gl.drawElementsInstanced(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0, this.k); G.stat.d++; G.stat.t += this.count / 3 * this.k; }
};
// ============================================================ GPU do mar
const Sea = {
  init(q) {
    const X = [], Z = [], nx = q ? 88 : 56; for (let i = 0; i <= nx; i++) { const u = i / nx; X.push(1.6 * i + 2600 * Math.pow(u, 6.5)); } const xs = X.slice(1).reverse().map(v => -v).concat(X);
    let D = -2.5; while (D < 4600) { Z.push(D); D += D < 70 ? (q ? .8 : 1.3) : D < 130 ? 1.7 : D < 260 ? 5 : D * .11; } Z.push(4600);
    const p = [], I = [], w = xs.length; for (const z of Z) for (const x of xs) p.push(x, 0, z); for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
    this.count = I.length; this.vao = gl.createVertexArray(); const vb = GLX.buf(new Float32Array(p)), ib = GLX.buf(new Uint32Array(I), gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bindVertexArray(null);
  },
  draw() { gl.bindVertexArray(this.vao); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0); G.stat.d++; G.stat.t += this.count / 3; }
};
