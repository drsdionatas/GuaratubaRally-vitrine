'use strict';
// ============================================================
// Renderizador: sombras em cascata, HDR, MSAA, reflexo traçado (quadro anterior), brilho, desfoque de movimento, ACES
// ============================================================
const QUAL = {
  leve: { nome: 'Leve', px: .52e6, sh: 1024, cas: 2, taps: 1, ssr: 0, mb: 0, ms: 0, det: 0, lod: 26, grid: 16, crowd: .55, part: .5, lk: .45, shR: [13, 62], bloom: 4 },
  medio: { nome: 'Médio', px: .95e6, sh: 1536, cas: 2, taps: 4, ssr: 0, mb: 5, ms: 2, det: 1, lod: 40, grid: 16, crowd: .8, part: .8, lk: .7, shR: [12, 78], bloom: 5 },
  alto: { nome: 'Alto', px: 1.6e6, sh: 2048, cas: 3, taps: 6, ssr: 19, mb: 7, ms: 4, det: 1, lod: 34, grid: 32, crowd: 1, part: 1, lk: 1, shR: [10, 38, 170], bloom: 5 },
  ultra: { nome: 'Ultra', px: 3.2e6, sh: 2048, cas: 3, taps: 12, ssr: 30, mb: 11, ms: 4, det: 1, lod: 46, grid: 32, crowd: 1, part: 1.3, lk: 1.7, shR: [10, 40, 200], bloom: 6 }
};
const LUZ = {
  sun: [0.31609, 0.62932, 0.70996], E: [0.9040, 0.7960, 0.6480],
  sh: [[0.1657, 0.18653, 0.20748], [-0.04555, -0.03543, -0.00423], [-0.03338, -0.01069, 0.00697], [0.00554, 0.00563, 0.00589], [0.00189, 0.00201, 0.00227], [0.02163, 0.01383, 0.0082], [0.00487, 0.00624, 0.00739], [0.00395, 0.00403, 0.00399], [0.00316, 0.00559, 0.00753]]
};
const R = {
  P: {}, tex: {}, scale: 1, expo: 7.3, blur: 1, fade: 1, sat: 1.08, prevVP: null, fr: 0, opaque: [], shadow: [], trans: [], decal: [],
  init(canvas) { this.cv = canvas; if (!GLX.init(canvas)) return false; this.ubo = gl.createBuffer(); this.slot = 768; gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo); gl.bufferData(gl.UNIFORM_BUFFER, this.slot * 6, gl.DYNAMIC_DRAW); this.F = new Float32Array(this.slot / 4); this.dummyV = gl.createVertexArray(); this.white = GLX.tex(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255])); return true; },
  // compila as variantes conforme a qualidade
  setQuality(name) {
    const q = this.q = QUAL[name]; this.qn = name; const D = ['NCAS ' + q.cas, 'SHTAPS ' + q.taps, 'uShT_px uMisc.w']; if (q.ssr) D.push('SSR ' + q.ssr); const P = this.P, mk = (n, v, f, d) => { if (P[n]) gl.deleteProgram(P[n].p); P[n] = GLX.prog(n, v, f, (d || []).concat(D)); };
    const ms = Math.min(q.ms, GLX.maxMS || 0); this.ms = ms; const cut = ms > 0 ? ['A2C'] : [];
    mk('terr', SH.terrVS, SH.terrFS); mk('sea', SH.seaVS, SH.seaFS); mk('sky', SH.skyVS, SH.skyFS, ['DEPTHZ .999999']);
    mk('obj', SH.objVS, SH.objFS); mk('bird', SH.objVS, SH.objFS, ['BIRD']); mk('objT', SH.objVS, SH.objFS, ['TEX']); mk('inst', SH.objVS, SH.objFS, ['INST', 'TINT']); mk('inst2', SH.objVS, SH.objFS, ['INST', 'TWOTONE']); mk('instT', SH.objVS, SH.objFS, ['INST', 'TEX']);
    mk('people', SH.objVS, SH.objFS, ['INST', 'PEOPLE']); mk('leaf', SH.objVS, SH.objFS, ['INST', 'TEX', 'CUT', 'LEAF', 'WIND', 'TINT'].concat(cut)); mk('grass', SH.objVS, SH.objFS, ['INST', 'LEAF', 'WIND', 'TINT']); mk('dGrass', SH.objVS, SH.depthFS, ['INST', 'WIND', 'DEPTHONLY']); mk('cloth', SH.objVS, SH.objFS, ['INST', 'TEX', 'CLOTH', 'FLAG']); mk('cloth1', SH.objVS, SH.objFS, ['TEX', 'CLOTH', 'FLAG']);
    mk('whip', SH.objVS, SH.objFS, ['WHIP', 'CLOTH']); mk('dWhip', SH.objVS, SH.depthFS, ['WHIP', 'DEPTHONLY']); mk('car', SH.objVS, SH.carFS); mk('glass', SH.objVS, SH.carFS, ['GLASS']);
    mk('dObj', SH.objVS, SH.depthFS, ['DEPTHONLY']); mk('dInst', SH.objVS, SH.depthFS, ['INST', 'DEPTHONLY']); mk('dPeople', SH.objVS, SH.depthFS, ['INST', 'PEOPLE', 'DEPTHONLY']); mk('dLeaf', SH.objVS, SH.depthFS, ['INST', 'CUT', 'WIND', 'DEPTHONLY']); mk('dCloth', SH.objVS, SH.depthFS, ['INST', 'FLAG', 'DEPTHONLY']); mk('dCloth1', SH.objVS, SH.depthFS, ['FLAG', 'DEPTHONLY']);
    mk('trk', SH.trkVS, SH.trkFS); mk('par', SH.parVS, SH.parFS); mk('down', SH.fsVS, SH.downFS); mk('up', SH.fsVS, SH.upFS); mk('fin', SH.fsVS, SH.finFS, q.mb ? ['MBLUR ' + q.mb] : []); mk('fxaa', SH.fsVS, SH.fxaaFS);
    if (this.shT) gl.deleteTexture(this.shT); this.shT = GLX.tex(q.sh * q.cas, q.sh, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, { cmp: true }); this.shF = GLX.fbo([], this.shT); this.w = 0; Sea.init(q.det); Terrain.grid(q.grid); this.resize(true);
  },
  resize(force) {
    const c = this.cv, dpr = Math.min(window.devicePixelRatio || 1, 3), cw = Math.max(c.clientWidth, 2), ch = Math.max(c.clientHeight, 2); let s = Math.min(dpr, Math.sqrt(this.q.px / (cw * ch))) * this.scale; const w = Math.max(160, Math.round(cw * s / 2) * 2), h = Math.max(90, Math.round(ch * s / 2) * 2);
    if (!force && w === this.w && h === this.h) return; this.w = w; this.h = h; c.width = w; c.height = h; this.alloc();
  },
  alloc() {
    const { w, h } = this, del = o => { if (!o) return; gl.deleteFramebuffer(o.f); o.c && gl.deleteTexture(o.c); o.d && gl.deleteTexture(o.d); }; const hdr = GLX.hdr, IF = hdr ? gl.RGBA16F : gl.RGBA8, TY = hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
    if (this.rt) this.rt.forEach(del); this.rt = [0, 1].map(() => { const c = GLX.tex(w, h, IF, gl.RGBA, TY, null), d = GLX.tex(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, { near: true }); return { c, d, f: GLX.fbo([c], d) }; });
    if (this.msF) { gl.deleteFramebuffer(this.msF); gl.deleteRenderbuffer(this.msC); gl.deleteRenderbuffer(this.msD); this.msF = null; }
    if (this.ms) { this.msF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.msF); this.msC = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.msC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.ms, IF, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.msC); this.msD = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.msD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.ms, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.msD); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { gl.deleteFramebuffer(this.msF); this.msF = null; this.ms = 0; } }
    if (this.bl) this.bl.forEach(del); this.bl = []; let bw = w >> 1, bh = h >> 1; for (let i = 0; i < this.q.bloom && bw > 4 && bh > 4; i++) { const c = GLX.tex(bw, bh, IF, gl.RGBA, TY, null); this.bl.push({ c, f: GLX.fbo([c]), w: bw, h: bh }); bw >>= 1; bh >>= 1; }
    del(this.ldr); this.ldr = null; if (!this.ms) { const c = GLX.tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null); this.ldr = { c, f: GLX.fbo([c]) }; }
    this.prevVP = null;
  },
  // grava o bloco Frame em um "slot" (0 = principal, 1..3 = sombras)
  frame(slot, VP, cam) {
    const F = this.F; F.set(VP, 0); F.set(this.prevVP || VP, 16); F.set(slot ? VP : m4.inv(VP), 32); for (let i = 0; i < 3; i++)F.set(this.shM && this.shM[i] ? this.shM[i] : m4.id(), 48 + i * 16);
    F.set([cam.p[0], cam.p[1], cam.p[2], G.time], 96); F.set([...LUZ.sun, this.expo], 100); F.set([...LUZ.E, .020], 104); LUZ.sh.forEach((c, i) => F.set([c[0], c[1], c[2], 0], 108 + i * 4)); F.set([this.w, this.h, 1 / this.w, 1 / this.h], 144); F.set([cam.n, cam.f, this.q.ssr && this.prevVP && this.valid ? 1 : 0, 1 / this.q.sh], 148);
    for (let i = 0; i < 4; i++) { const c = G.cars && G.cars[i]; F.set(c ? [c.rp[0], c.rp[1], c.rp[2], c.ryaw] : [9e5, 0, 9e5, 0], 152 + i * 4); F.set(c ? [c.air || 0, 0, 0, 0] : [9, 0, 0, 0], 168 + i * 4); }
    F.set([2.9e-5, 4.6e-5, 8.6e-5, this.q.det], 184); F.set([.35, .93, .16, this.fr], 188); gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo); gl.bufferSubData(gl.UNIFORM_BUFFER, slot * this.slot, F);
  },
  bindSlot(i) { gl.bindBufferRange(gl.UNIFORM_BUFFER, 0, this.ubo, i * this.slot, this.slot); },
  fsq() { gl.bindVertexArray(this.dummyV); gl.drawArrays(gl.TRIANGLES, 0, 3); },
  shadows(cam) {
    const q = this.q, S = LUZ.sun, X = v3.norm(v3.cross([0, 1, 0], S)), Y = v3.cross(S, X); this.shM = []; this.shVP = []; this.shC = [];
    for (let i = 0; i < q.cas; i++) {
      const r = q.shR[i], ff = v3.norm([cam.F[0], 0, cam.F[2]]), foc = cam.focus && !i ? v3.mad(cam.focus, ff, r * .28) : v3.mad(cam.p, ff, r * .74), tx = 2 * r / q.sh, a = Math.round(v3.dot(foc, X) / tx) * tx, b = Math.round(v3.dot(foc, Y) / tx) * tx, c = v3.dot(foc, S);
      const ctr = v3.add(v3.add(v3.mul(X, a), v3.mul(Y, b)), v3.mul(S, c)), eye = v3.mad(ctr, S, 260), V = m4.view(eye, X, Y, v3.mul(S, -1)), P = m4.ortho(-r, r, -r, r, 0, 520), VP = m4.mul(P, V);
      const B = new Float32Array([.5, 0, 0, 0, 0, .5, 0, 0, 0, 0, .5, 0, .5, .5, .5, 1]), M = m4.mul(B, VP); M[15] = tx; this.shM.push(M); this.shVP.push(VP); this.shC.push({ c: ctr, r });
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shF); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.viewport(0, 0, q.sh * q.cas, q.sh); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3); gl.disable(gl.CULL_FACE);
    for (let i = 0; i < q.cas; i++) { this.frame(1 + i, this.shVP[i], cam); this.bindSlot(1 + i); gl.viewport(i * q.sh, 0, q.sh, q.sh); gl.enable(gl.SCISSOR_TEST); gl.scissor(i * q.sh, 0, q.sh, q.sh); const F = frustum(this.shVP[i]); for (const f of this.shadow) f(i, F, cam); gl.disable(gl.SCISSOR_TEST); }
    gl.disable(gl.POLYGON_OFFSET_FILL);
  },
  common() { const t = this.tex; return { uEnv: t.env, uSky: t.sky, uSerra: t.serra, uShT: this.shT, uPrevC: this.rt[this.fr & 1 ^ 1].c, uPrevD: this.rt[this.fr & 1 ^ 1].d, uFoam: t.foam, uSS: t.ss }; },
  render(cam) {
    G.stat.d = 0; G.stat.t = 0; const asp = this.w / this.h, V = m4.view(cam.p, cam.R, cam.U, cam.F), P = m4.persp(cam.fy, asp, cam.n, cam.f), VP = m4.mul(P, V); cam.VP = VP; const FR = cam.fr = frustum(VP); if (cam.cut) { this.prevVP = null; cam.cut = false; }
    this.shadows(cam); this.frame(0, VP, cam); this.bindSlot(0);
    const cur = this.rt[this.fr & 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, this.msF || cur.f); gl.viewport(0, 0, this.w, this.h); gl.clearColor(0, 0, 0, 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE);
    const C = this.C = this.common(), t = this.tex;
    for (const f of this.opaque) f(cam, FR, C);
    Terrain.select(cam.p, FR, this.q.lod); gl.disable(gl.CULL_FACE); GLX.use(this.P.terr, Object.assign({ uH: Terrain.tH, uG: Terrain.tG, uS1: t.s1, uS2: t.s2, uWorld: Terrain.world, uLod: [this.q.lod, Terrain.n, 0, 0] }, C)); Terrain.draw();
    GLX.use(this.P.sky, C); gl.depthMask(false); this.fsq();
    gl.enable(gl.BLEND); for (const f of this.decal) f(cam, FR, C);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(true); GLX.use(this.P.sea, Object.assign({ uHs: Terrain.tHs, uW: t.wave, uWorld: Terrain.world, uGrid: [Math.round(cam.p[0] / 1.6) * 1.6, 0, 0, 0] }, C)); Sea.draw(); gl.depthMask(false);
    for (const f of this.trans) f(cam, FR, C);
    gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    if (this.msF) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msF); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, cur.f); gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); }
    this.post(cur); this.prevVP = VP; this.valid = true; this.fr++;
  },
  post(cur) {
    gl.disable(gl.DEPTH_TEST); const B = this.bl; let src = cur.c, sw = this.w, sh = this.h;
    GLX.use(this.P.down); for (let i = 0; i < B.length; i++) { gl.bindFramebuffer(gl.FRAMEBUFFER, B[i].f); gl.viewport(0, 0, B[i].w, B[i].h); GLX.set({ uT: src, uP: [1 / sw, 1 / sh, i ? 0 : 1, 0] }); this.fsq(); src = B[i].c; sw = B[i].w; sh = B[i].h; }
    GLX.use(this.P.up); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = B.length - 1; i > 0; i--) { gl.bindFramebuffer(gl.FRAMEBUFFER, B[i - 1].f); gl.viewport(0, 0, B[i - 1].w, B[i - 1].h); GLX.set({ uT: B[i].c, uP: [.5 / B[i].w, .5 / B[i].h, .85, 0] }); this.fsq(); } gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ldr ? this.ldr.f : null); gl.viewport(0, 0, this.w, this.h); GLX.use(this.P.fin, { uT: cur.c, uD: cur.d, uB: B[0].c, uP: [this.blur, .040, this.fade, .022], uQ: [0, this.sat, 0, 0] }); this.fsq();
    if (this.ldr) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); GLX.use(this.P.fxaa, { uT: this.ldr.c, uP: [1 / this.w, 1 / this.h, 0, 0] }); this.fsq(); }
    gl.enable(gl.DEPTH_TEST);
  }
};
// carrega uma imagem dos próprios arquivos do jogo
function loadImg(src) { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Imagem não carregou: ' + src)); i.src = src; }); }
