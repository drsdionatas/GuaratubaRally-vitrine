'use strict';
// ============================================================
// Guaratuba Rally: base matemática e utilitários WebGL2
// Eixos do mundo: +X ao longo da praia (NNE), +Y para cima, +Z para o mar (leste)
// ============================================================
const G = { q: {} };
const PI = Math.PI, TAU = PI * 2;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const sq = x => x * x;
const damp = (a, b, k, dt) => lerp(b, a, Math.exp(-k * dt));
const wrapPi = a => { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; };

// ---------- números pseudoaleatórios ----------
function RNG(s) { let a = s >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const NOISE = (() => {
  const r = RNG(1977), P = new Float32Array(65536); for (let i = 0; i < 65536; i++) P[i] = r();
  const at = (i, j) => P[(i & 255) | (j & 255) << 8];
  // ruído de valor suave, 0..1
  function vn(x, y) {
    const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j;
    u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10);
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, o) { let s = 0, a = .5, n = 0; for (let k = 0; k < o; k++) { s += a * vn(x, y); n += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; } return s / n; }
  return { vn, fbm };
})();
// mesmo ruído 1D usado nos shaders (precisa bater com o GLSL)
const h11 = n => { let p = n * .1031; p -= Math.floor(p); p *= p + 33.33; p *= p + p; return p - Math.floor(p); };
const vn1 = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(h11(i), h11(i + 1), u); };

// ---------- vetores ----------
const v3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], mad: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: a => Math.hypot(a[0], a[1], a[2]),
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  mix: (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
};
// ---------- quatérnios [x,y,z,w] ----------
const qt = {
  axis: (a, r) => { const s = Math.sin(r / 2); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(r / 2)]; },
  mul: (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]],
  norm: q => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; },
  conj: q => [-q[0], -q[1], -q[2], q[3]],
  rot: (q, v) => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; },
  slerp: (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = d < 0 ? -1 : 1; d *= s; let k0 = 1 - t, k1 = t * s; if (d < .9995) { const o = Math.acos(d), i = 1 / Math.sin(o); k0 = Math.sin(k0 * o) * i; k1 = Math.sin(t * o) * i * s; } return qt.norm([a[0] * k0 + b[0] * k1, a[1] * k0 + b[1] * k1, a[2] * k0 + b[2] * k1, a[3] * k0 + b[3] * k1]); }
};
// ---------- matrizes 4x4 (coluna) ----------
const m4 = {
  id: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  persp(fy, asp, n, f) { const t = 1 / Math.tan(fy / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
  ortho(l, r, b, t, n, f) { const o = m4.id(); o[0] = 2 / (r - l); o[5] = 2 / (t - b); o[10] = -2 / (f - n); o[12] = -(r + l) / (r - l); o[13] = -(t + b) / (t - b); o[14] = -(f + n) / (f - n); return o; },
  view(eye, R, U, F) { return new Float32Array([R[0], U[0], -F[0], 0, R[1], U[1], -F[1], 0, R[2], U[2], -F[2], 0, -v3.dot(R, eye), -v3.dot(U, eye), v3.dot(F, eye), 1]); },
  look(eye, at, up) { const F = v3.norm(v3.sub(at, eye)), R = v3.norm(v3.cross(F, up || [0, 1, 0])), U = v3.cross(R, F); return m4.view(eye, R, U, F); },
  rt(q, p, s) { const [x, y, z, w] = q; s = s || 1; return new Float32Array([(1 - 2 * (y * y + z * z)) * s, 2 * (x * y + z * w) * s, 2 * (x * z - y * w) * s, 0, 2 * (x * y - z * w) * s, (1 - 2 * (x * x + z * z)) * s, 2 * (y * z + x * w) * s, 0, 2 * (x * z + y * w) * s, 2 * (y * z - x * w) * s, (1 - 2 * (x * x + y * y)) * s, 0, p[0], p[1], p[2], 1]); },
  pt: (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]],
  dir: (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2], m[1] * v[0] + m[5] * v[1] + m[9] * v[2], m[2] * v[0] + m[6] * v[1] + m[10] * v[2]],
  proj: (m, v) => { const w = m[3] * v[0] + m[7] * v[1] + m[11] * v[2] + m[15], p = m4.pt(m, v); return [p[0] / w, p[1] / w, p[2] / w, w]; },
  inv(m) {
    const o = new Float32Array(16), [a, b, c, d, e, f, g, h, i, j, k, l, M, n, p, q] = m;
    const A = a * f - b * e, B = a * g - c * e, C = a * h - d * e, D = b * g - c * f, E = b * h - d * f, F = c * h - d * g, K = i * n - j * M, H = i * p - k * M, I = i * q - l * M, J = j * p - k * n, L = j * q - l * n, N = k * q - l * p;
    let t = A * N - B * L + C * J + D * I - E * H + F * K; t = 1 / t;
    o[0] = (f * N - g * L + h * J) * t; o[1] = (c * L - b * N - d * J) * t; o[2] = (n * F - p * E + q * D) * t; o[3] = (k * E - j * F - l * D) * t;
    o[4] = (g * I - e * N - h * H) * t; o[5] = (a * N - c * I + d * H) * t; o[6] = (p * C - M * F - q * B) * t; o[7] = (i * F - k * C + l * B) * t;
    o[8] = (e * L - f * I + h * K) * t; o[9] = (b * I - a * L - d * K) * t; o[10] = (M * E - n * C + q * A) * t; o[11] = (j * C - i * E - l * A) * t;
    o[12] = (f * H - e * J - g * K) * t; o[13] = (a * J - b * H + c * K) * t; o[14] = (n * B - M * D - p * A) * t; o[15] = (i * D - j * B + k * A) * t; return o;
  }
};
// planos do frustum -> teste de esfera
function frustum(m) { const p = [], R = i => [m[i], m[4 + i], m[8 + i], m[12 + i]], w = R(3); for (let i = 0; i < 3; i++) for (const s of [1, -1]) { const r = R(i), q = [w[0] + s * r[0], w[1] + s * r[1], w[2] + s * r[2], w[3] + s * r[3]], l = Math.hypot(q[0], q[1], q[2]); p.push([q[0] / l, q[1] / l, q[2] / l, q[3] / l]); } return p; }
const inFrustum = (F, x, y, z, r) => { for (let i = 0; i < 6; i++) { const p = F[i]; if (p[0] * x + p[1] * y + p[2] * z + p[3] < -r) return false; } return true; };

// ============================================================
// WebGL2
// ============================================================
let gl = null;
const GLX = {
  init(canvas) {
    gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) return false;
    const cf = gl.getExtension('EXT_color_buffer_float'), ch = gl.getExtension('EXT_color_buffer_half_float');
    this.hdr = !!(cf || ch); gl.getExtension('OES_texture_float_linear'); gl.getExtension('EXT_float_blend');
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    this.maxAniso = this.aniso ? gl.getParameter(this.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 1;
    this.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const d = gl.getExtension('WEBGL_debug_renderer_info'); this.gpu = d ? String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)) : '';
    let ms = 0; try { const f = gl.getInternalformatParameter(gl.RENDERBUFFER, this.hdr ? gl.RGBA16F : gl.RGBA8, gl.SAMPLES); if (f && f.length) ms = f[0]; } catch (e) { } this.maxMS = ms;
    return true;
  },
  // cria programa; uniforms acessados por nome com set()
  prog(name, vs, fs, defs) {
    const D = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;\n' + (defs || []).map(d => '#define ' + d + '\n').join('');
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, D + s); gl.compileShader(o); return o; };
    const p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fs); gl.attachShader(p, a); gl.attachShader(p, b);
    ['aP', 'aN', 'aUV', 'aC', 'aM', 'iA', 'iB', 'iC', 'iD'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p);
    const o = { p, name, a, b, u: null, ready: false };
    GLX.all.push(o); return o;
  }, all: [],
  finish(o) {
    if (o.ready) return; const p = o.p;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const num = s => (gl.getShaderSource(s) || '').split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n');
      const la = gl.getShaderInfoLog(o.a), lb = gl.getShaderInfoLog(o.b); const m = 'Shader ' + o.name + ': ' + (la || '') + (lb || '') + (gl.getProgramInfoLog(p) || '');
      console.error(m); if (G.debug) { const ln = /0:(\d+)/.exec(la || lb || ''); if (ln) { const L = num(la ? o.a : o.b).split('\n'); console.error(L.slice(Math.max(0, ln[1] - 4), +ln[1] + 3).join('\n')); } } throw new Error(m.slice(0, 300));
    }
    o.u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); let unit = 0; gl.useProgram(p);
    for (let i = 0; i < n; i++) {
      const f = gl.getActiveUniform(p, i); const nm = f.name.replace('[0]', ''), loc = gl.getUniformLocation(p, f.name); if (!loc) continue;
      const e = { loc, t: f.type, n: f.size }; if (f.type === gl.SAMPLER_2D || f.type === gl.SAMPLER_2D_SHADOW) { e.unit = unit++; gl.uniform1i(loc, e.unit); } o.u[nm] = e;
    }
    const bi = gl.getUniformBlockIndex(p, 'Frame'); if (bi !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, bi, 0);
    gl.deleteShader(o.a); gl.deleteShader(o.b); o.ready = true;
  },
  use(o, vals) { if (!o.ready) this.finish(o); gl.useProgram(o.p); this.cur = o; if (vals) this.set(vals); return o; },
  set(vals) {
    const U = this.cur.u;
    for (const k in vals) {
      const e = U[k]; if (!e) continue; const v = vals[k];
      switch (e.t) {
        case gl.FLOAT: e.n > 1 ? gl.uniform1fv(e.loc, v) : gl.uniform1f(e.loc, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(e.loc, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(e.loc, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(e.loc, v); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(e.loc, false, v); break; case gl.INT: case gl.BOOL: gl.uniform1i(e.loc, v); break;
        case gl.SAMPLER_2D: case gl.SAMPLER_2D_SHADOW: gl.activeTexture(gl.TEXTURE0 + e.unit); gl.bindTexture(gl.TEXTURE_2D, v); break;
      }
    }
  },
  tex(w, h, ifmt, fmt, type, data, o) {
    o = o || {}; const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    if (data && data.nodeName || (typeof ImageBitmap !== 'undefined' && data instanceof ImageBitmap)) gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, fmt, type, data); else gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data || null);
    const mag = o.near ? gl.NEAREST : gl.LINEAR; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : mag);
    const wr = o.rep ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, o.repS ? gl.REPEAT : wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
    if (o.mip) gl.generateMipmap(gl.TEXTURE_2D); if (o.aniso && this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(o.aniso, this.maxAniso));
    if (o.cmp) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
    t.w = w; t.h = h; return t;
  },
  img(im, o) { return this.tex(im.width, im.height, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im, Object.assign({ mip: true, rep: true }, o)); },
  fbo(colors, depth) {
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    colors.forEach((c, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c, 0));
    if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    if (!colors.length) { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); } f.w = (colors[0] || depth).w; f.h = (colors[0] || depth).h;
    return f;
  },
  buf(data, target, usage) { const b = gl.createBuffer(); target = target || gl.ARRAY_BUFFER; gl.bindVertexArray(null); gl.bindBuffer(target, b); gl.bufferData(target, data, usage || gl.STATIC_DRAW); return b; }
};
