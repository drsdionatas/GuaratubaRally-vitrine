'use strict';
// ============================================================
// Sulcos na areia: a pista guarda a passagem de cada pneu.
// O mundo é dividido em blocos de 16 x 16 m, com 128 x 128 alturas cada, criados só onde alguém passa.
// A placa de vídeo recebe uma janela de 8 x 8 blocos (128 m) em volta da câmera, com endereço circular.
// ============================================================
const Rut = {
  B: 16, N: 128, C: .125, J: 8, map: new Map(), cx: 0, cz: 0, rr: 0,
  init() {
    const S = this.N * this.J; this.tex = GLX.tex(S, S, gl.R16F, gl.RED, gl.FLOAT, new Float32Array(S * S), { rep: true }); this.slot = new Array(this.J * this.J).fill(null); this.zero = new Float32Array(this.N * this.N);
  },
  clear() { this.map.clear(); if (this.slot) this.slot.fill(null); },
  hs(i, j) { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; },
  key(i, j) { return (i + 512) * 4096 + j + 512; },
  get(i, j, mk) { const k = this.key(i, j); let b = this.map.get(k); if (!b && mk) { b = { i, j, d: new Float32Array(this.N * this.N), r: null }; this.map.set(k, b); } return b; },
  // altura guardada em um ponto (m): negativa no sulco, positiva na borda
  h(x, z) {
    const u = x / this.C - .5, v = z / this.C - .5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j;
    return lerp(lerp(this.px(i, j), this.px(i + 1, j), f), lerp(this.px(i, j + 1), this.px(i + 1, j + 1), f), g);
  },
  px(i, j) { const b = this.map.get(this.key(i >> 7, j >> 7)); return b ? b.d[(j & 127) * 128 + (i & 127)] : 0; },
  // profundidade de um pneu em areia virgem
  fundo(w, sp) { const P = w.piso, d = P === PISO.fofa ? .135 : P === PISO.firme ? .070 : P === PISO.molhada ? .055 : P === PISO.mato ? .045 : .03; return d * Math.sqrt(clamp(w.N / 4540, .3, 2)) * (1 + .22 * Math.min(3, w.slip)) * (1 - .30 * sstep(9, 34, sp)); },
  // corta o sulco entre dois pontos e empurra a areia para as bordas
  cava(x0, z0, x1, z1, d) {
    const C = this.C, dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz) || 1e-3, ux = dx / L, uz = dz / L, m = .62, i0 = Math.floor((Math.min(x0, x1) - m) / C), i1 = Math.ceil((Math.max(x0, x1) + m) / C), j0 = Math.floor((Math.min(z0, z1) - m) / C), j1 = Math.ceil((Math.max(z0, z1) + m) / C);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = (i + .5) * C - x0, pz = (j + .5) * C - z0, a = px * ux + pz * uz; if (a < -.10 || a > L + .10) continue; const b = Math.abs(px * uz - pz * ux); if (b > .58) continue;
      const B = this.get(i >> 7, j >> 7, true), q = (j & 127) * 128 + (i & 127), v = B.d[q], jt = this.hs(i, j); let n = v;
      if (b < .27) { const k = 1 - sstep(.15, .27, b), alvo = -Math.min(d * (.93 + .14 * jt) + Math.max(0, -v) * .05, d * 1.35); n = v < alvo ? v : lerp(v, alvo, k); }
      else { const k = sstep(.25, .33, b) * (1 - sstep(.37, .58, b)), alvo = d * (.34 + .30 * jt) * k; n = v < -.02 ? v + alvo * .10 : Math.max(v, alvo); }
      if (n !== v) { B.d[q] = n; const x = i & 127, y = j & 127, r = B.r; if (!r) B.r = [x, y, x, y]; else { if (x < r[0]) r[0] = x; if (y < r[1]) r[1] = y; if (x > r[2]) r[2] = x; if (y > r[3]) r[3] = y; } }
    }
  },
  // chamado a cada quadro para cada carro
  car(c) {
    for (const w of c.wh) {
      if (!w.on) { w.rt = 0; w.ra = null; continue; } const x = w.p[0], z = w.p[2], d = this.fundo(w, c.speed), r = this.h(x, z), a = w.ra; w.rt = Math.max(-.2, Math.min(r > 0 ? r * .4 - d : r, -d)); w.trilho = sstep(.02, .08, -r);
      if (a) { const l = Math.hypot(x - a[0], z - a[1]); if (l < .05) continue; if (l < 4) this.cava(a[0], a[1], x, z, d); } w.ra = [x, z];
    }
  },
  // rastro pronto atrás de um carro parado (menu e largada)
  atras(c, m) { const X = c.X, a = [-X[2], X[0]]; for (const s of [-CAR.tw, CAR.tw]) { let p = null; for (let t = -m; t <= CAR.wb; t += .5) { const k = t < 0 ? .5 * sq(t / m) : 0, x = c.pos[0] + X[0] * t + a[0] * (s + k), z = c.pos[2] + X[2] * t + a[1] * (s + k); if (p) this.cava(p[0], p[1], x, z, .06); p = [x, z]; } } for (const w of c.wh) { w.rt = w.ro = -.06; w.ra = null; } c.pos = [c.pos[0], c.pos[1] - .06, c.pos[2]]; c.sync(); },
  // a onda que cobre a areia alisa o rastro
  mare(t) {
    const S = this.slot, n = S.length; for (let k = 0; k < n; k++) {
      this.rr = (this.rr + 1) % n; const b = S[this.rr] && S[this.rr].b; if (!b) continue; const x0 = b.i * 16, z0 = b.j * 16, up = shoreZ(x0 + 8) - z0; if (up > 60 || up < -30) continue; let hit = false;
      for (let v = 0; v < 8; v++) for (let u = 0; u < 8; u++) { const x = x0 + u * 2 + 1, z = z0 + v * 2 + 1, wd = W.water(x, z, W.h(x, z), t); if (wd < .004) continue; hit = true; const f = 1 - Math.min(.45, .16 + wd * 3); for (let j = v * 16; j < v * 16 + 16; j++) for (let i = u * 16; i < u * 16 + 16; i++) b.d[j * 128 + i] *= f; }
      if (hit) b.r = [0, 0, 127, 127]; return;
    }
  },
  // leva para a placa de vídeo o que mudou
  sync(cam) {
    if (!this.tex) return; const J = this.J, N = this.N, ci = Math.round((cam.p[0] + cam.F[0] * 20) / 16), cj = Math.round((cam.p[2] + cam.F[2] * 20) / 16); this.cx = ci * 16; this.cz = cj * 16; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, N);
    for (let j = cj - J / 2; j < cj + J / 2; j++) for (let i = ci - J / 2; i < ci + J / 2; i++) {
      const a = ((i % J) + J) % J, e = ((j % J) + J) % J, s = e * J + a, o = this.slot[s], b = this.get(i, j) || null; let r = null; if (!o || o.i !== i || o.j !== j || o.b !== b) { r = o && !o.b && !b ? null : [0, 0, N - 1, N - 1]; this.slot[s] = { i, j, b }; } else if (b) r = b.r; if (b) b.r = null; if (!r) continue;
      gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, r[0]); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, r[1]); gl.texSubImage2D(gl.TEXTURE_2D, 0, a * N + r[0], e * N + r[1], r[2] - r[0] + 1, r[3] - r[1] + 1, gl.RED, gl.FLOAT, b ? b.d : this.zero);
    }
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
  }
};
