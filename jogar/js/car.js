'use strict';
// ============================================================
// Carros: modelos originais (picape e perua 4x4), pintura, chassi e rodas
// Eixos locais: +X frente, +Y cima, +Z direita. Origem no chão, no centro do entre-eixos.
// ============================================================
const CAR = { wb: 1.45, tw: .86, R: .43, W: .33 };
const FONT = '"RCond","Roboto Condensed","Arial Narrow",sans-serif', FONTD = '"Anton","Impact","Arial Narrow",sans-serif';
const TEAM = [
  { id: 'guara', nome: 'GUARÁ', num: '41', tipo: 'pickup', cor: '#c4170f', cor2: '#f1ece0', cor3: '#141414', hud: '#ff4a35', cage: [.92, .90, .85], placa: 'GUA4R41', bicho: 'guara' },
  { id: 'siri', nome: 'SIRI-AZUL', num: '27', tipo: 'pickup', cor: '#1457a8', cor2: '#e9eef2', cor3: '#0c1b33', hud: '#4aa3ff', cage: [.10, .10, .11], placa: 'SIR1A27', bicho: 'siri' },
  { id: 'papagaio', nome: 'PAPAGAIO', num: '77', tipo: 'perua', cor: '#2c7a34', cor2: '#e8d9a8', cor3: '#a3202b', hud: '#4fd06a', cage: [.12, .12, .12], placa: 'PAP4G77', bicho: 'papagaio' },
  { id: 'bemtevi', nome: 'BEM-TE-VI', num: '53', tipo: 'perua', cor: '#e2a90c', cor2: '#3a2a1a', cor3: '#f4efe2', hud: '#ffd03a', cage: [.12, .12, .12], placa: 'BTV5E53', bicho: 'bemtevi' }
];
// ---------- atlas da pintura (2048x2048 lógico): regiões em px ----------
const LV = { S: 400, X0: -2.60, Y0: .52, side: [[0, 0], [0, 390]], top: [0, 790, 440], roof: [800, 790, 440], rear: [1460, 790, 340], front: [1460, 1080, 340], misc: [0, 1600] };
const uvPx = (x, y) => [x / 2048, y / 2048];
const uvSide = r => (p) => uvPx((r ? (p[0] - LV.X0) : (2.52 - p[0])) * LV.S + 4, LV.side[r ? 1 : 0][1] + (1.46 - p[1]) * LV.S); // lateral esq(0)/dir(1): texto sempre legível
const uvTop = p => uvPx(LV.top[0] + 10 + (p[2] + .92) * LV.top[2], LV.top[1] + 10 + (2.35 - p[0]) * LV.top[2]);
const uvRoof = p => uvPx(LV.roof[0] + 10 + (p[2] + .72) * 440, LV.roof[1] + 10 + (.40 - p[0]) * 260);
const uvRear = p => uvPx(LV.rear[0] + 10 + (p[2] + .84) * LV.rear[2], LV.rear[1] + 10 + (1.42 - p[1]) * LV.rear[2]);
const uvFront = p => uvPx(LV.front[0] + 10 + (.84 - p[2]) * LV.front[2], LV.front[1] + 10 + (1.42 - p[1]) * LV.front[2]);

function paintLivery(t, size) {
  const c = document.createElement('canvas'); c.width = c.height = 2048; const g = c.getContext('2d', { willReadFrequently: false }), R = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
  R(0, 0, 2048, 2048, t.cor); const rnd = RNG(t.num.charCodeAt(0) * 77 + 5);
  const text = (s, x, y, px, f, o) => { o = o || {}; g.save(); g.translate(x, y); if (o.r) g.rotate(o.r); if (o.sk) g.transform(1, 0, o.sk, 1, 0, 0); g.font = (o.st || '') + ' ' + px + 'px ' + (o.font || FONTD); g.textAlign = o.a || 'center'; g.textBaseline = 'middle'; g.fillStyle = f; if (o.sx) g.scale(o.sx, 1); if (o.ls) g.letterSpacing = o.ls; g.fillText(s, 0, 0); g.restore(); };
  const poly = (P, f) => { g.fillStyle = f; g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); };
  const line = (P, w, f) => { g.strokeStyle = f; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); };
  for (const r of [0, 1]) {
    g.save(); const oy = LV.side[r][1]; g.beginPath(); g.rect(0, oy, 2048, 388); g.clip(); g.translate(0, oy); // x(m)->px: lado dir: frente à direita; lado esq: frente à esquerda
    const X = m => r ? (m - LV.X0) * LV.S + 4 : (2.52 - m) * LV.S + 4, Y = m => (1.46 - m) * LV.S, d = r ? 1 : -1;
    // faixas diagonais em "revoada"
    poly([[X(-2.6), Y(1.5)], [X(-1.25), Y(1.5)], [X(-1.85), Y(.5)], [X(-2.6), Y(.5)]], t.cor2);
    for (let k = 0; k < 7; k++) { const a = -1.22 + k * .115, w = .062 - k * .007; poly([[X(a), Y(1.5)], [X(a + w), Y(1.5)], [X(a + w - .6), Y(.5)], [X(a - .6), Y(.5)]], t.cor2); }
    poly([[X(-2.6), Y(1.5)], [X(-1.86), Y(1.5)], [X(-2.46), Y(.5)], [X(-2.6), Y(.5)]], t.cor3);
    R(0, Y(.735), 2048, 5, t.cor2); poly([[X(.98), Y(1.32)], [X(2.6), Y(1.20)], [X(2.6), Y(1.155)], [X(.98), Y(1.265)]], t.cor2);
    // placa de número
    const nx = X(.18), ny = Y(.985); g.save(); g.fillStyle = '#f6f3ea'; g.strokeStyle = '#121212'; g.lineWidth = 5; g.beginPath(); g.roundRect(nx - 112, ny - 98, 224, 190, 12); g.fill(); g.stroke(); g.restore();
    R(nx - 109, ny - 95, 218, 36, t.cor3); text('RALLY GUARATUBA', nx, ny - 76, 27, '#fff', { font: FONT, st: '700', sx: .98 }); text(t.num, nx, ny + 20, 138, '#141414', { sx: 1.05 }); text('PARANÁ · BRASIL', nx, ny + 81, 15, '#141414', { font: FONT, st: '600' });
    text(t.nome, X(-1.47), Y(1.135), t.nome.length > 7 ? 52 : 66, t.cor3 === '#141414' ? '#141414' : t.cor3, { sk: -.18 * d }); text('BREJATUBA', X(1.62), Y(1.180), 25, t.cor2, { sk: -.18 * d, ls: '3px' });
    // recortes: porta, tampa do tanque, dobradiças, sujeira das juntas
    const J = 'rgba(8,8,8,.93)', H = 'rgba(255,255,255,.20)', dr = [[X(.76), Y(1.5)], [X(.76), Y(.66)], [X(-.44), Y(.66)], [X(-.44), Y(1.5)]];
    line(dr.map(p => [p[0] + 3, p[1] + 3]), 3, H); line(dr, 5, J); g.strokeStyle = J; g.lineWidth = 3; g.beginPath(); g.arc(X(-.92), Y(1.12), 32, 0, TAU); g.stroke();
    text('4X4', X(-2.18), Y(.80), 40, '#fff', { sk: -.18 * d }); text('LITORAL DO PARANÁ', X(-.02), Y(.70), 18, t.cor2, { font: FONT, st: '700', ls: '2px' });
    const pat = ['MARESIA', 'CAIÇARA', 'RESTINGA', 'SAMBAQUI']; for (let k = 0; k < 3; k++) { const x = X(.905), y = Y(1.150) + k * 30; R(x - 46, y - 12, 92, 25, k === 1 ? '#f2c230' : '#f5f2ea'); text(pat[(k + +t.num) % 4], x, y + 1, 20, '#161616'); }
    // riscos e poeira
    g.globalAlpha = .10; for (let k = 0; k < 160; k++) { const x = rnd() * 2048, y = rnd() * 388; line([[x, y], [x + (rnd() - .5) * 60, y + (rnd() - .5) * 9]], .6 + rnd(), rnd() > .5 ? '#fff' : '#000'); } g.restore();
  }
  // capô
  { const [ox, oy, s] = LV.top; const X = z => ox + 10 + (z + .92) * s, Y = x => oy + 10 + (2.35 - x) * s; R(X(-.92), Y(2.35), 1.84 * s, 1.75 * s, t.cor); poly([[X(-.34), Y(2.35)], [X(.34), Y(2.35)], [X(.50), Y(.6)], [X(-.50), Y(.6)]], t.cor3); poly([[X(-.42), Y(2.35)], [X(-.37), Y(2.35)], [X(-.53), Y(.6)], [X(-.58), Y(.6)]], t.cor2); poly([[X(.42), Y(2.35)], [X(.37), Y(2.35)], [X(.53), Y(.6)], [X(.58), Y(.6)]], t.cor2); drawBird(g, X(0), Y(1.42), 150, t.cor === '#c4170f' ? '#e4281c' : t.cor, t.cor2); text(t.num, X(0), Y(.90), 120, '#f6f3ea'); g.strokeStyle = 'rgba(8,8,8,.9)'; g.lineWidth = 5; g.strokeRect(X(-.80), Y(2.23), 1.60 * s, 1.50 * s); }
  // teto
  { const [ox, oy] = LV.roof; R(ox, oy, 650, 780, t.cor2 === '#3a2a1a' ? '#f4efe2' : t.cor2); text(t.num, ox + 326, oy + 210, 300, '#141414'); text('GUARATUBA', ox + 326, oy + 400, 92, t.cor === '#e2a90c' ? '#3a2a1a' : t.cor); R(ox, oy + 455, 650, 16, t.cor); }
  // traseira
  { const [ox, oy, s] = LV.rear, X = z => ox + 10 + (z + .84) * s, Y = y => oy + 10 + (1.42 - y) * s; R(ox, oy, 588, 285, t.cor); text(t.nome, X(0), Y(1.085), t.nome.length > 7 ? 66 : 84, t.cor2 === '#3a2a1a' ? '#3a2a1a' : t.cor2, { ls: '5px' }); text('GUARATUBA', X(.45), Y(.862), 25, t.cor2, { font: FONT, st: 'italic 800', ls: '1px' }); text('4x4', X(-.56), Y(.862), 33, t.cor2, { font: FONT, st: 'italic 800' }); }
  // frente
  { const [ox, oy] = LV.front; R(ox, oy, 588, 260, t.cor); }
  // etiquetas: placa Mercosul, faixa do para-brisa
  { const [ox, oy] = LV.misc; g.save(); g.translate(ox, oy); R(0, 0, 420, 136, '#f4f4f0'); R(0, 0, 420, 30, '#16429a'); text('BRASIL', 210, 16, 24, '#fff', { font: FONT, st: '700', ls: '3px' }); text(t.placa, 210, 84, 92, '#0d0d0d', { font: FONT, st: '800', ls: '3px' }); g.strokeStyle = '#0d0d0d'; g.lineWidth = 6; g.strokeRect(3, 3, 414, 130); R(440, 0, 1100, 110, t.cor3); text('GUARATUBA · PR', 990, 58, 82, '#fff', { ls: '10px' }); R(1560, 0, 200, 200, '#ffffff'); R(1780, 0, 200, 200, t.cor); g.restore(); }
  let o = c; if (size && size !== 2048) { o = document.createElement('canvas'); o.width = o.height = size; const q = o.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, size, size); }
  return GLX.img(o, { rep: false, aniso: 8 });
}
// guará em voo (desenho próprio)
function drawBird(g, x, y, s, c, c2) {
  g.save(); g.translate(x, y); g.scale(s / 100, s / 100); const w = (m) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, -4); g.bezierCurveTo(m * 30, -46, m * 74, -52, m * 118, -26); g.bezierCurveTo(m * 90, -24, m * 74, -14, m * 60, -2); g.bezierCurveTo(m * 42, 8, m * 20, 14, 0, 16); g.fill(); g.fillStyle = '#17120f'; g.beginPath(); g.moveTo(m * 118, -26); g.bezierCurveTo(m * 98, -37, m * 88, -40, m * 80, -42); g.bezierCurveTo(m * 84, -32, m * 90, -26, m * 96, -23); g.fill(); g.strokeStyle = c2; g.lineWidth = 1.6; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(m * (22 + k * 15), -22 - k * 3); g.quadraticCurveTo(m * (28 + k * 14), -6, m * (16 + k * 11), 6 - k * 2.4); g.stroke(); } }; w(-1); w(1);
  g.fillStyle = c; g.beginPath(); g.ellipse(0, 10, 11, 36, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(0, -32, 7, 17, 0, 0, TAU); g.fill(); g.strokeStyle = c2; g.lineWidth = 3.4; g.beginPath(); g.moveTo(0, -48); g.quadraticCurveTo(3, -64, 12, -72); g.stroke(); g.restore();
}
// ============================================================ GEOMETRIA
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const MT = {
  plas: { c: [.055, .055, .058], r: .66 }, plas2: { c: [.10, .10, .105], r: .55 }, rub: { c: [.035, .034, .033], r: .9 }, dark: { c: [.02, .02, .021], r: .9 }, steel: { c: [.24, .24, .25], r: .42, m: .85 }, frame: { c: [.05, .05, .052], r: .6, m: .3 }, chrome: { c: [.80, .80, .81], r: .16, m: 1 }, alu: { c: [.58, .59, .60], r: .38, m: .9 }, red: { c: [.70, .05, .03], r: .4, k: .5 }, lensR: { c: [.45, .01, .01], r: .15, k: 1, id: 10 }, lensW: { c: [.75, .78, .80], r: .08, m: .4, k: 1, id: 11 }, lensA: { c: [.85, .32, .03], r: .2, k: 1, id: 13 }, seat: { c: [.09, .09, .10], r: .92 }, glass: { c: [.02, .03, .03], r: .03, id: 2 }
};
// barra orientada (caixa chanfrada de a até b)
Mesh.prototype.bar = function (a, b, w, h, bev, up) { const d = v3.sub(b, a), L = v3.len(d), X = v3.mul(d, 1 / L); let Z = v3.norm(v3.cross(X, up || [0, 1, 0])); const Y = v3.cross(Z, X), c = v3.mul(v3.add(a, b), .5); return this.push().mulT(new Float32Array([X[0], X[1], X[2], 0, Y[0], Y[1], Y[2], 0, Z[0], Z[1], Z[2], 0, c[0], c[1], c[2], 1])).box(0, 0, 0, L, h, w, bev).pop(); };
const ARCH = { y: .46, r: .57 };
const zSide = (x, y) => { let z = .885 - .020 * sq((y - 1.0) / .32) + .011 * Math.exp(-sq((y - 1.155) / .028)) - .006 * Math.exp(-sq((y - .80) / .02)); if (x > 1.55) z -= .055 * sq((x - 1.55) / .70); if (x < -1.95) z -= .022 * sq((x + 1.95) / .5); return z; };
function skin(m, x0, x1, top, sill, hi) {
  // colunas: bordas chanfradas + arco de roda denso
  const X = [], ed = [0, .004, .014]; for (const e of ed) X.push(x0 + e); const n = hi ? 26 : 12; for (let i = 1; i < n; i++) X.push(lerp(x0 + .014, x1 - .014, i / n)); for (const a of [CAR.wb, -CAR.wb]) { const hw = Math.sqrt(sq(ARCH.r) - sq(sill - ARCH.y)); if (a > x0 && a < x1) { for (const s of [-1, 1]) for (const k of [0, .002, .03, .07, .12, .2, .3]) { const q = a + s * (hw - k); if (q > x0 + .015 && q < x1 - .015) X.push(q); } for (let k = -4; k <= 4; k++) X.push(a + k * .055); } } for (const e of ed) X.push(x1 - e);
  X.sort((a, b) => a - b); const U = X.filter((x, i) => !i || x - X[i - 1] > 7e-4), bot = x => { for (const a of [CAR.wb, -CAR.wb]) { const d = Math.abs(x - a); if (d < ARCH.r) { const y = ARCH.y + Math.sqrt(sq(ARCH.r) - d * d); if (y > sill) return y; } } return x > 2.0 ? sill + sq((x - 2.0) / .22) * .10 : sill; };
  const K = hi ? 9 : 5, rows = []; for (const e of [[0, .06], [0, .012], [.004, .004], [.014, 0]]) rows.push([0, e[0], e[1]]); for (let k = 1; k < K; k++) rows.push([k / K, 0, 0]); for (const e of [[.014, 0], [.004, .004], [0, .012], [0, .06]]) rows.push([1, -e[0], e[1]]);
  const fn = (i, j) => { const x = U[i], b = bot(x), t = top(x), r = rows[j], y = lerp(b, t, r[0]) + r[1]; const de = Math.min(x - x0, x1 - x), q = de < .014 ? .014 - Math.sqrt(Math.max(0, sq(.014) - sq(.014 - de))) : 0; return [x, y, zSide(x, y) - r[2] - q]; };
  m.grid(fn, U.length - 1, rows.length - 1, { us: U.map((_, i) => i), vs: rows.map((_, i) => i) });
}
function flare(m, ax, hi) { const cs = [[.560, .84], [.556, .985], [.566, 1.010], [.592, 1.014], [.640, .965], [.668, .890]], a0 = 13 * PI / 180, a1 = 167 * PI / 180; m.mat(MT.plas).grid((u, v) => { const a = lerp(a0, a1, u), k = v * 5, i = Math.min(4, k | 0), f = k - i, r = lerp(cs[i][0], cs[i + 1][0], f), z = lerp(cs[i][1], cs[i + 1][1], f); return [ax - Math.cos(a) * r, ARCH.y + Math.sin(a) * r, z]; }, hi ? 28 : 14, 5, { inv: true }); if (hi) { m.mat(MT.steel); for (let k = 0; k < 9; k++) { const a = lerp(a0 + .08, a1 - .08, k / 8); m.push().move(ax - Math.cos(a) * .632, ARCH.y + Math.sin(a) * .632, .985).rot([0, 0, 1], a).box(0, 0, 0, .015, .015, .012, .003).pop(); } } }
function lamp(m, x, y, z, r, hi) { // farol auxiliar redondo voltado para +X
  const s = hi ? 20 : 10; m.push().move(x, y, z).rot([0, 0, 1], -PI / 2); m.mat(MT.plas).lathe([[.001, -.085], [r * .45, -.080], [r * .85, -.045], [r, -.005], [r * 1.05, .012], [r * 1.05, .024], [r * .97, .027]], s); m.mat(MT.chrome).lathe([[r * .97, .022], [r * .9, .006], [r * .55, -.03], [.001, -.045]], s); m.mat(MT.lensW).lathe([[r * .97, .020], [r * .6, .030], [.001, .034]], s); m.pop();
}
function tireMesh(m, hi, lugs) { // eixo Z, centro na origem
  const s = hi ? 40 : 20; m.push().rot([1, 0, 0], PI / 2); m.mat(MT.rub).lathe([[.222, -.128], [.245, -.146], [.300, -.166], [.350, -.168], [.392, -.156], [.411, -.136], [.416, -.10], [.417, 0], [.416, .10], [.411, .136], [.392, .156], [.350, .168], [.300, .166], [.245, .146], [.222, .128]], s); m.pop();
  if (lugs) { const n = hi ? 25 : 16; for (let k = 0; k < n; k++) for (const q of [-1, 1]) { const a = (k + (q > 0 ? .5 : 0)) / n * TAU; m.push().rot([0, 0, 1], a); m.push().move(.419, 0, q * .118).rot([1, 0, 0], q * .16).box(0, 0, 0, .030, .056, .078, 0).pop(); m.push().move(.392, 0, q * .160).box(0, 0, 0, .046, .040, .016, 0).pop(); m.push().rot([0, 0, 1], .5 / n * TAU).move(.420, 0, q * .040).rot([1, 0, 0], -q * .42).box(0, 0, 0, .026, .044, .066, 0).pop(); m.pop(); } }
}
function buildWheel(t, hi) {
  const m = new Mesh(), rc = t.id === 'guara' ? [.86, .84, .78] : t.id === 'bemtevi' ? [.62, .60, .56] : t.id === 'siri' ? [.72, .74, .76] : [.10, .10, .11], RM = { c: rc, r: .38, m: .25, k: .5 }, s = hi ? 32 : 16; tireMesh(m, hi, true);
  m.push().rot([1, 0, 0], PI / 2); m.mat(RM).lathe([[.222, .128], [.226, .140], [.212, .142], [.204, .118], [.198, .06], [.196, .015]], s, { inv: 1 }); m.mat(MT.frame).lathe([[.222, -.128], [.205, -.135], [.198, -.05], [.196, .02]], s); m.mat(MT.steel).lathe([[.001, -.035], [.150, -.035], [.150, -.022], [.001, -.022]], hi ? 24 : 12, { sharp: true }); m.mat(MT.dark).lathe([[.196, -.03], [.001, -.032]], s);
  m.mat(MT.plas2).lathe([[.214, .137], [.236, .150], [.250, .148], [.252, .134]], s); m.mat(RM).lathe([[.075, .012], [.078, .050], [.066, .066], [.040, .074], [.036, .100], [.001, .104]], hi ? 20 : 10); m.pop();
  m.mat(RM); for (let k = 0; k < 8; k++) m.push().rot([0, 0, 1], k / 8 * TAU).grid((u, v) => { const r = lerp(.060, .200, u), w = lerp(.030, .040, u) * (1 + .15 * Math.cos(u * TAU)); const y = (v - .5) * 2 * w, e = Math.abs(v - .5) * 2; return [r, y, lerp(.052, .020, u) - .016 * e * e * e]; }, 4, 4).pop();
  if (hi) { m.mat(MT.chrome); for (let k = 0; k < 20; k++) m.push().rot([0, 0, 1], (k + .5) / 20 * TAU).move(.236, 0, .150).box(0, 0, 0, .013, .013, .012, .003).pop(); for (let k = 0; k < 6; k++) m.push().rot([0, 0, 1], k / 6 * TAU).move(.056, 0, .066).box(0, 0, 0, .016, .016, .018, .004).pop(); }
  m.ao(.035, hi ? 26 : 14, .30, { pow: 1.0 }); return m.build();
}
function buildAxle() { const m = new Mesh(); m.mat(MT.frame).tube([[0, 0, -.74], [0, 0, .74]], .046, 10); m.sphere([.02, 0, .10], [.155, .15, .13], 14); m.mat(MT.steel).push().move(-.13, 0, .10).rot([0, 0, 1], PI / 2).lathe([[.115, .0], [.115, .03], [.07, .05], [.001, .055]], 14).pop(); for (const s of [-1, 1]) { m.mat(MT.frame).box(0, .07, s * .50, .14, .05, .14, .012); m.mat(MT.steel).push().move(0, 0, s * .70).rot([1, 0, 0], PI / 2).lathe([[.001, -.05], [.13, -.05], [.14, -.03], [.14, .04], [.001, .05]], 16).pop(); m.mat(MT.frame).tube([[0, -.03, s * .44], [.55, .10, s * .40]], .026, 6); } m.ao(.04, 16, .25); return m.build(); }
function buildSpring() { const m = new Mesh(); m.mat({ c: [.86, .72, .10], r: .4, k: .4 }).tube(Array.from({ length: 66 }, (_, i) => { const a = i / 11 * TAU; return [Math.cos(a) * .055, i / 65, Math.sin(a) * .055]; }), .0095, 5); m.mat(MT.steel).tube([[0, 0, 0], [0, 1, 0]], .018, 6); m.mat(MT.red).tube([[0, 0, 0], [0, .55, 0]], .030, 8); return m.build(); }
const AOC = {};
function driver(m, t, hi) { // piloto do lado esquerdo (z negativo)
  const z = -.38, st = { c: hex(t.cor).map(v => v * .8), r: .85 }; m.mat(st).push().move(-.20, 1.22, z).box(0, 0, 0, .24, .50, .40, .09).pop(); m.sphere([-.18, 1.40, z], [.13, .10, .22], 12); for (const s of [-1, 1]) { m.mat(st).tube([[-.17, 1.40, z + s * .19], [.05, 1.24, z + s * .26], [.27, 1.27, z + s * .15]], .052, 8, { smooth: 4 }); m.mat(MT.dark).sphere([.29, 1.28, z + s * .14], [.05, .045, .04], 8); }
  m.mat({ c: [.92, .91, .88], r: .25, k: 1 }).sphere([-.17, 1.625, z], [.150, .152, .130], hi ? 22 : 12); m.mat({ c: [.03, .03, .035], r: .08, k: 1 }).sphere([-.115, 1.635, z], [.112, .062, .112], hi ? 18 : 10); m.mat({ c: hex(t.cor), r: .3, k: 1 }).box(-.18, 1.772, z, .20, .014, .05, .005);
}
const BANNER_INV = true;
function buildCar(t, hi) {
  const m = new Mesh(), g = new Mesh(), d = new Mesh(), pk = t.tipo === 'pickup', PC = { c: hex(t.cor), r: .34, k: 1 }, CG = { c: t.cage, r: .34, k: .7, m: t.id === 'guara' ? 0 : .3 }, top = x => x > .74 ? 1.275 - .035 * (x - .74) / 1.5 : 1.287, sill = .665, xr = -2.42;
  for (const s of [1, -1]) {
    const lv = { c: [1, 1, 1], r: .34, k: 1, id: 1, uv: uvSide(s > 0 ? 1 : 0) }; m.push().scale(1, 1, s);
    m.mat(lv); skin(m, .768, 2.235, top, sill, hi); skin(m, -.442, .760, top, sill, hi); skin(m, xr, -.450, top, sill, hi);
    for (const a of [CAR.wb, -CAR.wb]) { flare(m, a, hi); m.mat(MT.dark).grid((u, v) => { const A = lerp(-.1, PI + .1, u); return [a - Math.cos(A) * .60, ARCH.y + Math.sin(A) * .60, lerp(.42, .87, v)]; }, 14, 1, {}); m.mat(MT.dark).box(a, .90, .43, 1.24, .62, .03, .0); }
    // soleira e estribo tubular
    m.mat(MT.plas).box(-.02, .63, .82, 1.86, .10, .10, .02); m.mat(CG).tube([[.90, .60, .74], [.86, .565, .93], [.70, .56, .955], [-.72, .56, .955], [-.88, .565, .93], [-.92, .60, .74]], .030, 8, { smooth: hi ? 4 : 2 }); if (hi) for (const x of [.45, 0, -.45]) m.tube([[x, .62, .80], [x, .565, .95]], .018, 6);
    // retrovisor
    m.mat(MT.plas).tube([[.66, 1.30, .83], [.62, 1.37, .95]], .016, 6); m.box(.60, 1.43, 1.02, .11, .19, .23, .035); m.mat(MT.chrome).box(.542, 1.43, 1.02, .008, .15, .19, .003); m.mat(PC).box(.625, 1.485, 1.02, .085, .085, .236, .03);
    // colunas e moldura das janelas
    m.mat(PC).bar([.745, 1.27, .815], [.325, 1.945, .705], .062, .075, .018, [0, 0, 1]); m.bar([.34, 1.925, .715], [pk ? -.70 : -2.25, 1.925, .715], .06, .055, .016);
    if (pk) { m.mat(PC).prism([[-.47, 1.27], [-.52, 1.94], [-.73, 1.94], [-.76, 1.27]].map(p => [p[0], p[1]]), -.02, .02, .008, {}); for (let k = m.p.length - 1; k >= 0; k -= 3) { } }
    m.mat(MT.dark).bar([.72, 1.292, .855], [pk ? -.46 : -2.25, 1.292, .855], .03, .014, .004); // borracha do vidro
    // maçaneta, dobradiças
    m.mat(MT.plas).box(-.30, 1.165, .905, .15, .032, .030, .010); if (hi) { m.mat(MT.plas2); for (const y of [.86, 1.12]) m.box(.775, y, .890, .05, .055, .022, .006); if (!pk) m.mat(MT.plas).box(-1.22, 1.165, .903, .15, .032, .030, .010); }
    // farol dianteiro redondo com aro, pisca, canto
    m.mat(PC).box(2.215, 1.03, .800, .07, .39, .085, .025); m.push().move(2.222, 1.035, .615).rot([0, 0, 1], -PI / 2); const sg = hi ? 28 : 14; m.mat(MT.plas).lathe([[.150, -.05], [.155, .005], [.146, .022], [.130, .024], [.126, .008]], sg); m.mat(MT.chrome).lathe([[.126, .010], [.115, -.012], [.070, -.045], [.001, -.055]], sg); m.mat(MT.lensW).lathe([[.127, .008], [.09, .026], [.045, .034], [.001, .036]], sg); m.pop(); m.mat(MT.lensA).box(2.232, .872, .66, .03, .042, .19, .010); m.mat(MT.lensA).box(2.05, 1.16, .868, .06, .03, .012, .004);
    // lanterna traseira
    m.mat(MT.plas).box(-2.405, 1.045, .770, .055, .385, .165, .016); m.mat(MT.lensR).box(-2.432, 1.105, .770, .03, .225, .125, .012); m.mat({ c: [.8, .8, .8], r: .2, k: 1, id: 0 }).box(-2.432, .945, .770, .028, .055, .125, .010); m.mat(PC).box(-2.395, 1.265, .765, .05, .05, .19, .015); m.box(-2.395, .80, .765, .05, .10, .19, .015);
    // para-barro, gancho de reboque, escapamento
    m.mat(MT.rub).box(-2.055, .455, .87, .014, .37, .30, .004); m.mat(MT.red).tube([[2.44, .66, .50], [2.53, .67, .50], [2.545, .615, .50], [2.50, .575, .50], [2.42, .60, .50]], .015, 6, { smooth: 3 }); m.tube([[-2.54, .62, .60], [-2.62, .62, .60], [-2.63, .57, .60], [-2.56, .54, .60]], .015, 6, { smooth: 3 });
    m.mat(MT.alu).push().move(-2.10, .515, .36).rot([0, 0, 1], PI / 2).lathe([[.034, 0], [.036, .50], [.041, .52], [.041, .545], [.033, .545], [.032, .40]], 14).pop(); m.mat(MT.dark).push().move(-2.50, .515, .36).rot([0, 0, 1], PI / 2).lathe([[.032, 0], [.001, 0]], 10).pop();
    // chassi
    m.mat(MT.frame).box(-.05, .60, .40, 4.70, .13, .075, .012); m.mat(MT.frame).box(CAR.wb, .80, .50, .16, .30, .10, .02); m.box(-CAR.wb, .80, .50, .16, .30, .10, .02);
    // santantônio
    if (pk) { const q = hi ? 5 : 3; m.mat(CG); m.tube([[-.86, .93, .72], [-.86, 1.60, .71], [-.87, 1.93, .68], [-.88, 2.005, .60], [-.88, 2.02, .40], [-.88, 2.02, 0]], .030, 9, { smooth: q }); m.tube([[-.87, 1.90, .69], [-1.50, 1.62, .72], [-2.14, 1.33, .76], [-2.20, 1.27, .77], [-2.20, .95, .77]], .027, 8, { smooth: q }); m.tube([[-.86, 1.42, .71], [-1.52, 1.30, .755]], .020, 7); m.tube([[-1.50, 1.61, .72], [-1.52, 1.0, .755]], .022, 7); m.mat(MT.plas).box(-1.56, 1.302, .846, 1.66, .026, .095, .010); m.mat(MT.dark).box(-1.56, 1.10, .795, 1.64, .36, .03, 0); m.mat(MT.dark).box(-CAR.wb, 1.00, .66, 1.0, .20, .26, .04); }
    else { m.mat(PC).bar([-.46, 1.28, .845], [-.50, 1.92, .715], .035, .075, .012, [0, 0, 1]); m.bar([-1.36, 1.28, .845], [-1.38, 1.92, .715], .035, .085, .012, [0, 0, 1]); m.bar([-2.24, 1.28, .840], [-2.14, 1.92, .715], .045, .20, .018, [0, 0, 1]); if (hi) { m.mat(MT.dark).bar([-.60, 1.292, .855], [-1.30, 1.292, .855], .03, .014, .004); } }
    // vidros laterais (na malha de vidro)
    g.push().scale(1, 1, s).mat(MT.glass); const W_ = (a, b, c, e) => g.grid((u, v) => { const p = v3.mix(v3.mix(a, b, u), v3.mix(e, c, u), v); p[2] += .012 * Math.sin(v * PI); return p; }, 4, 3); W_([.66, 1.295, .838], [pk ? -.47 : -.46, 1.295, .838], [-.50, 1.905, .722], [.35, 1.905, .722]); if (!pk) { W_([-.53, 1.295, .838], [-1.31, 1.295, .838], [-1.34, 1.905, .722], [-.55, 1.905, .722]); W_([-1.42, 1.295, .838], [-2.14, 1.295, .838], [-2.06, 1.905, .722], [-1.43, 1.905, .722]); } g.pop();
    m.pop();
  }
  // ---------- capô (superfície única com ressalto central) ----------
  m.mat({ c: [1, 1, 1], r: .34, k: 1, id: 1, uv: uvTop }); { const Z = [-.812, -.808, -.795, -.76, -.62, -.46, -.42, -.37, -.18, 0, .18, .37, .42, .46, .62, .76, .795, .808, .812], X = [.775, .779, .79, .95, 1.2, 1.5, 1.8, 2.0, 2.10, 2.16, 2.20, 2.225, 2.235, 2.235]; const yf = [0, 0, 0, 0, 0, 0, 0, 0, -.004, -.014, -.032, -.062, -.10, -.135]; m.grid((i, j) => { const x = X[i], z = Z[j], a = Math.abs(z); let y = 1.292 - .035 * (x - .74) / 1.5 - .018 * sq(z / .8) + .036 * sstep(.46, .37, a) * sstep(.80, .98, x) * sstep(2.2, 1.9, x) + yf[i]; if (a > .79) y -= (a - .79) * .7 + (a > .805 ? .02 : 0); if (i === 0) y -= .02; else if (i === 1) y -= .005; return [x, y, z * (x > 1.55 ? 1 - .055 / .81 * sq((x - 1.55) / .7) : 1)]; }, X.length - 1, Z.length - 1, { us: X.map((_, i) => i), vs: Z.map((_, i) => i), inv: true }); }
  m.mat(MT.plas).box(1.28, 1.322, 0, .34, .030, .40, .012); if (hi) { m.mat(MT.dark); for (let k = 0; k < 5; k++) m.box(1.16 + k * .06, 1.340, 0, .022, .010, .34, .003); for (const s of [-1, 1]) { m.mat(MT.steel).box(2.02, 1.268, s * .70, .05, .018, .04, .006); m.mat(MT.plas).push().move(1.02, 1.292, s * .60); for (let k = 0; k < 4; k++) m.box(k * .055, 0, 0, .028, .016, .17, .004); m.pop(); } }
  m.mat(MT.plas).box(.755, 1.285, 0, .10, .045, 1.60, .015); if (hi) for (const s of [-1, 1]) m.mat(MT.dark).tube([[.75, 1.315, s * .10 + .25], [.60, 1.50, s * .10 + .02]], .008, 5);
  // ---------- teto ----------
  const rx0 = pk ? -.745 : -2.30; m.mat({ c: [1, 1, 1], r: .36, k: 1, id: 1, uv: uvRoof }); if (!pk) m.M.uv = p => uvRoof([lerp(.36, -1.1, (.36 - p[0]) / 2.66), p[1], p[2]]);
  m.grid((u, v) => { const x = lerp(.372, rx0, u), z = lerp(-.755, .755, v), a = Math.abs(z) / .755, ex = Math.min((.372 - x), (x - rx0)); let y = 1.985 - .028 * a * a; y -= .052 * Math.pow(sstep(.88, 1, a), 1.4) + .045 * Math.pow(1 - clamp(ex / .06, 0, 1), 2); return [x, y, z]; }, hi ? 22 : 12, hi ? 20 : 10, { vs: null, inv: false });
  m.mat(MT.seat).box((.33 + rx0) / 2, 1.918, 0, .33 - rx0 - .06, .02, 1.36, .008); m.mat(PC).bar([.335, 1.932, -.70], [.335, 1.932, .70], .07, .05, .016);
  // para-brisa com faixa
  g.mat(MT.glass).grid((u, v) => { const z = lerp(-.775, .775, u) * lerp(1, .885, v), b = 1 - sq(z / .8); return [lerp(.735, .345, v) + .028 * b, lerp(1.30, 1.915, v), z]; }, 10, 5); m.mat({ c: [1, 1, 1], r: .4, id: 3, uv: (q, w, u) => uvPx(LV.misc[0] + 444 + (1 - u[0]) * 1092, LV.misc[1] + 4 + (1 - u[1]) * 102) }).grid((u, v) => { const k = lerp(.83, .985, v), z = lerp(-.74, .74, u) * lerp(1, .885, k), b = 1 - sq(z / .8); return [lerp(.735, .345, k) + .028 * b + .006, lerp(1.30, 1.915, k), z]; }, 10, 1, { inv: BANNER_INV });
  // ---------- traseira da cabine / tampa ----------
  const rw = pk ? -.748 : -2.375, wz = pk ? .56 : .62; m.mat(PC);
  if (pk) { m.box(-.735, 1.10, 0, .05, .42, 1.62, .012); m.box(-.735, 1.33, 0, .05, .08, 1.52, .012); m.box(-.725, 1.90, 0, .05, .085, 1.42, .015); for (const s of [-1, 1]) { m.bar([-.740, 1.30, s * .71], [-.730, 1.90, s * .655], .19, .05, .014, [1, 0, 0]); } g.mat(MT.glass).grid((u, v) => [-.748, lerp(1.365, 1.862, v), lerp(-wz, wz, u)], 6, 3); m.mat(MT.dark).tube([[-.762, 1.365, -wz], [-.762, 1.365, wz], [-.762, 1.862, wz], [-.762, 1.862, -wz], [-.762, 1.365, -wz]], .010, 5); }
  else { for (const s of [-1, 1]) m.bar([-2.375, 1.28, s * .74], [-2.255, 1.92, s * .665], .15, .06, .016, [1, 0, 0]); m.bar([-2.262, 1.915, -.70], [-2.262, 1.915, .70], .09, .07, .018); m.bar([-2.372, 1.315, -.72], [-2.372, 1.315, .72], .06, .07, .015); g.mat(MT.glass).grid((u, v) => [lerp(-2.385, -2.285, v), lerp(1.345, 1.888, v), lerp(-.665, .665, u) * lerp(1, .93, v)], 6, 3); m.mat(MT.plas).bar([-2.30, 1.98, -.55], [-2.30, 1.98, .55], .14, .025, .01); m.mat(MT.lensR).box(-2.385, 1.965, 0, .02, .022, .30, .006); m.mat(MT.dark).tube([[-2.40, 1.35, .10], [-2.37, 1.55, .32]], .008, 5); }
  // tampa traseira
  m.mat({ c: [1, 1, 1], r: .35, k: 1, id: 1, uv: uvRear }); { const Z = [-.672, -.668, -.655, -.5, -.25, 0, .25, .5, .655, .668, .672], Y = [.745, .749, .762, .80, .86, .925, .94, .95, 1.03, 1.12, 1.22, 1.272, 1.283, 1.288]; m.grid((i, j) => { const z = Z[i], y = Y[j], a = Math.min(.672 - Math.abs(z), y - .745, 1.288 - y), q = a < .013 ? .013 - Math.sqrt(Math.max(0, sq(.013) - sq(.013 - a))) : 0; return [-2.418 + q * 1.4 + (y < .93 ? .012 : 0) + (a < .001 ? .05 : 0) + .010 * sq(z / .67), y, z]; }, Z.length - 1, Y.length - 1, { us: Z.map((_, i) => i), vs: Y.map((_, i) => i), inv: false }); }
  m.mat(MT.plas).box(-2.424, 1.262, 0, .022, .030, .26, .008);
  // placa
  m.mat(MT.plas).box(-2.418, .845, 0, .02, .165, .46, .008); m.mat({ c: [1, 1, 1], r: .45, id: 3, uv: (q, w, u) => uvPx(LV.misc[0] + u[0] * 420, LV.misc[1] + (1 - u[1]) * 136) }).grid((u, v) => [-2.430, lerp(.779, .911, v), lerp(-.204, .204, u)], 1, 1); m.mat(MT.chrome).box(-2.428, .934, 0, .024, .018, .20, .005);
  // para-choque traseiro e engate
  m.mat(MT.plas2).box(-2.475, .640, 0, .15, .155, 1.62, .030); m.mat(MT.dark); if (hi) for (const s of [-1, 1]) for (let k = 0; k < 5; k++) m.box(-2.505 + k * .018, .720, s * .56, .008, .006, .34, .002); m.mat(MT.steel).box(-2.565, .595, 0, .12, .075, .075, .010); m.sphere([-2.625, .655, 0], .030, 10); m.mat(CG).tube([[-2.40, .66, -.78], [-2.545, .665, -.74], [-2.575, .67, -.60], [-2.575, .67, .60], [-2.545, .665, .74], [-2.40, .66, .78]], .024, 8, { smooth: hi ? 4 : 2 });
  // ---------- frente: grade, para-choque, guincho, quebra-mato ----------
  m.mat(MT.dark).box(2.165, 1.02, 0, .05, .33, 1.52, .0); m.mat(MT.plas); for (let k = 0; k < 6; k++) m.box(2.212, .905 + k * .049, 0, .030, .017, .90, .005); m.box(2.205, 1.03, .455, .05, .31, .03, .008); m.box(2.205, 1.03, -.455, .05, .31, .03, .008); m.mat(PC).box(2.215, .848, 0, .06, .05, 1.52, .018); m.box(2.212, 1.178, 0, .05, .035, 1.52, .014); m.mat(MT.chrome).box(2.236, 1.03, 0, .014, .045, .30, .006);
  m.mat(MT.plas2).box(2.345, .690, 0, .22, .185, 1.70, .035); for (const s of [-1, 1]) m.push().move(2.255, .69, s * .90).rot([0, 1, 0], s * -.55).box(0, 0, 0, .30, .17, .10, .03).pop(); m.mat(MT.steel).push().move(2.36, .795, -.16).rot([1, 0, 0], PI / 2).lathe([[.001, 0], [.052, 0], [.052, .32], [.001, .32]], 14, { sharp: true }).pop(); m.mat(MT.dark).box(2.458, .70, 0, .016, .06, .26, .006); m.mat(MT.alu).bar([2.40, .585, 0], [1.92, .415, 0], .86, .012, .004);
  m.mat(CG); const q = hi ? 5 : 3; m.tube([[2.36, .76, -.50], [2.46, .92, -.48], [2.475, 1.10, -.42], [2.47, 1.155, -.32], [2.47, 1.16, 0], [2.47, 1.155, .32], [2.475, 1.10, .42], [2.46, .92, .48], [2.36, .76, .50]], .027, 9, { smooth: q }); m.tube([[2.468, .96, -.47], [2.468, .96, .47]], .020, 7); for (const s of [-1, 1]) m.tube([[2.45, .92, s * .48], [2.44, .93, s * .70], [2.34, .92, s * .86], [2.22, .80, s * .90]], .022, 7, { smooth: q });
  for (const z of [-.20, .20]) lamp(m, 2.44, 1.245, z, .088, hi);
  // ---------- barra de luz do teto ----------
  m.mat(pk ? CG : MT.plas).tube([[.02, 1.96, -.70], [.03, 2.045, -.68], [.03, 2.055, 0], [.03, 2.045, .68], [.02, 1.96, .70]], .018, 7, { smooth: 4 }); for (const z of [-.51, -.17, .17, .51]) lamp(m, .06, 2.15, z, .092, hi);
  // snorkel (lado direito)
  m.mat(MT.plas).tube([[1.10, 1.20, .86], [.98, 1.25, .895], [.78, 1.32, .885], [.33, 2.03, .775]], .034, 8, { smooth: 4 }); m.box(.325, 2.085, .775, .15, .13, .10, .03); m.mat(MT.dark).box(.402, 2.09, .775, .008, .10, .075, .004);
  // assoalho, tanque, transmissão
  m.mat(MT.dark).box(.05, .67, 0, 4.3, .03, 1.52, 0); m.mat(MT.frame).box(.1, .54, .10, .50, .20, .30, .05); m.box(-.75, .54, -.30, .85, .18, .32, .04); m.tube([[.35, .54, .10], [1.40, .48, .10]], .035, 8); m.tube([[-.15, .54, .10], [-1.38, .48, .10]], .040, 8); for (const x of [2.0, .75, -.4, -2.2]) m.box(x, .60, 0, .09, .09, .80, .01);
  // cofre do motor fechado
  m.mat(MT.dark).box(1.45, .95, 0, 1.40, .52, .84, 0); m.box(.78, 1.0, 0, .03, .58, 1.62, 0);
  // interior visível de fora
  for (const s of [-1, 1]) { m.mat(MT.seat).box(-.08, .92, s * .38, .50, .16, .46, .06); m.push().move(-.36, 1.28, s * .38).rot([0, 0, 1], .16).box(0, 0, 0, .13, .66, .47, .055).pop(); m.mat(MT.red).box(-.30, 1.46, s * .38 - .08, .10, .02, .04, .005); } m.mat(MT.plas).box(.56, 1.19, 0, .30, .20, 1.50, .06); m.mat(MT.dark).box(-.05, .78, 0, 1.3, .12, 1.55, 0); m.mat(CG).tube([[.55, .8, -.70], [.50, 1.30, -.70], [.28, 1.88, -.62], [.26, 1.90, 0], [.28, 1.88, .62], [.50, 1.30, .70], [.55, .8, .70]], .022, 7, { smooth: 3 });
  if (pk) {
    // caçamba: estepe, galões, caixa térmica, cruzeta
    m.mat(MT.dark).box(-1.57, .925, 0, 1.62, .03, 1.58, 0); m.mat(CG).tube([[-.87, 1.30, -.70], [-.88, 1.94, .64]], .021, 7); m.tube([[-.87, 1.30, .70], [-.88, 1.94, -.64]], .021, 7); m.tube([[-.87, 1.62, -.71], [-.87, 1.62, .71]], .021, 7); m.tube([[-2.20, 1.29, -.77], [-2.20, 1.29, .77]], .023, 7);
    m.push().move(-1.16, 1.22, 0).rot([0, 0, 1], -.52).rot([0, 1, 0], PI / 2); tireMesh(m, false, true); m.push().rot([1, 0, 0], PI / 2); m.mat({ c: t.id === 'guara' ? [.86, .84, .78] : [.7, .7, .72], r: .4, k: .4 }).lathe([[.222, -.13], [.21, -.12], [.198, -.02], [.06, -.03], [.001, -.03]], 18); m.pop(); m.pop(); m.mat({ c: [.95, .55, .06], r: .85 }).bar([-1.02, 1.62, -.10], [-1.70, .97, -.36], .05, .006, .002); m.bar([-1.02, 1.62, .10], [-1.70, .97, .36], .05, .006, .002);
    for (const s of [-1, 1]) { m.mat({ c: s > 0 ? [.62, .06, .04] : [.12, .24, .12], r: .5, k: .3 }).box(-1.92, 1.125, s * .54, .18, .40, .33, .045); m.mat(MT.dark).box(-1.92, 1.335, s * .54, .03, .035, .20, .010); m.mat(MT.steel).box(-1.825, 1.13, s * .54, .008, .25, .20, .002); } m.mat({ c: [.90, .92, .93], r: .5, k: .2 }).box(-1.95, 1.10, 0, .30, .28, .58, .035); m.mat({ c: [.08, .30, .62], r: .45, k: .3 }).box(-1.95, 1.262, 0, .32, .065, .60, .025);
  } else {
    // bagageiro: trilhos, estepe, caixas, prancha
    m.mat(MT.dark).box(-1.55, 1.10, 0, 1.55, .36, 1.50, 0); m.mat(CG); for (const s of [-1, 1]) { m.tube([[.00, 2.075, s * .64], [-2.05, 2.075, s * .64]], .018, 7); m.tube([[-.05, 2.17, s * .66], [-2.10, 2.17, s * .66]], .018, 7); for (const x of [-.1, -.75, -1.4, -2.05]) m.tube([[x, 1.965, s * .66], [x, 2.17, s * .66]], .014, 6); } for (let k = 0; k < 8; k++) m.tube([[-.08 - k * .28, 2.075, -.64], [-.08 - k * .28, 2.075, .64]], .012, 5); m.tube([[-2.10, 2.17, -.66], [-2.10, 2.17, .66]], .018, 7);
    m.push().move(-1.55, 2.27, .06).rot([1, 0, 0], PI / 2); tireMesh(m, false, true); m.mat({ c: [.6, .6, .6], r: .45, m: .4 }).push().rot([1, 0, 0], PI / 2).lathe([[.222, -.13], [.20, -.10], [.06, -.06], [.001, -.06]], 18).pop(); m.pop(); for (const s of [-1, 1]) { m.mat({ c: s > 0 ? [.55, .07, .05] : [.13, .20, .10], r: .5, k: .3 }).box(-.42, 2.27, s * .20 - .1, .33, .36, .17, .045); } m.mat({ c: [.16, .16, .17], r: .6 }).box(-.80, 2.20, .30, .36, .22, .56, .03);
    m.mat({ c: [.95, .93, .86], r: .3, k: .8 }).push().move(-1.05, 2.15, -.42).scale(1, 1, 1).grid((u, v) => { const x = lerp(1.02, -1.02, u), w = .235 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u * 2 - 1), 2.6)), .55), a = v * TAU; return [x, .028 * Math.sin(a) + .06 * sq(u * 2 - 1) * (u < .5 ? 1 : .3), w * Math.cos(a)]; }, 16, 12, { cv: true }).pop();
  }
  driver(d, t, hi);
  // número do vértice é igual para carros do mesmo tipo: reaproveita a oclusão
  const key = t.tipo + (hi ? 1 : 0); const total = m.p.length / 3; if (AOC[key] && AOC[key].length === total) { for (let i = 0; i < total; i++) m.c[i * 4 + 3] = AOC[key][i]; } else { m.ao(hi ? .05 : .08, hi ? 34 : 16, .95, { floor: 0, pow: .95 }); AOC[key] = new Float32Array(total); for (let i = 0; i < total; i++) AOC[key][i] = m.c[i * 4 + 3]; }
  d.ao(.05, 12, .3); return { body: m.build(), glass: g.build(), driver: d.build() };
}

// silhueta simplificada para as sombras
function buildCarShadow(t) {
  const m = new Mesh(), pk = t.tipo === 'pickup', w = (x, z) => { m.push().move(x, .43, z).rot([1, 0, 0], PI / 2).lathe([[.001, -.16], [.42, -.15], [.42, .15], [.001, .16]], 14, { sharp: true }).pop(); };
  m.box(-.02, .95, 0, 4.5, .56, 1.74, 0); m.box(1.48, 1.24, 0, 1.45, .08, 1.6, 0); m.box(0, .60, 0, 4.4, .14, .9, 0); m.box(2.36, .70, 0, .24, .20, 1.75, 0); m.box(-2.48, .64, 0, .16, .16, 1.6, 0); const xr = pk ? -.74 : -2.28; m.box((.33 + xr) / 2, 1.95, 0, .33 - xr, .07, 1.46, 0); for (const s of [-1, 1]) { m.bar([.74, 1.27, s * .81], [.33, 1.94, s * .70], .07, .07, 0, [0, 0, 1]); m.bar([xr, 1.27, s * .81], [xr, 1.94, s * .70], .12, pk ? .22 : .16, 0, [0, 0, 1]); if (!pk) for (const x of [-.48, -1.37]) m.bar([x, 1.27, s * .83], [x, 1.94, s * .71], .05, .08, 0, [0, 0, 1]); m.box(.60, 1.43, s * 1.02, .11, .19, .23, 0); m.tube([[.86, .565, s * .93], [-.88, .565, s * .93]], .035, 5); m.box(-2.055, .455, s * .87, .02, .37, .30, 0); for (const x of [CAR.wb, -CAR.wb]) m.box(x, 1.02, s * .95, 1.05, .09, .14, 0); }
  m.tube([[.03, 2.05, -.68], [.03, 2.05, .68]], .02, 4); for (const z of [-.51, -.17, .17, .51]) m.sphere([.06, 2.15, z], .095, 8); m.tube([[2.36, .76, -.5], [2.47, 1.1, -.42], [2.47, 1.16, 0], [2.47, 1.1, .42], [2.36, .76, .5]], .03, 5); for (const z of [-.2, .2]) m.sphere([2.44, 1.245, z], .09, 8); m.tube([[.98, 1.25, .895], [.33, 2.03, .775]], .04, 5); m.box(-.2, 1.45, -.38, .3, .6, .4, 0);
  if (pk) { for (const s of [-1, 1]) { m.tube([[-.87, 1.25, s * .70], [-.87, 2.02, s * .62], [-.88, 2.02, 0]], .03, 5); m.tube([[-.87, 1.90, s * .69], [-2.14, 1.33, s * .76]], .028, 5); m.tube([[-.87, 1.30, s * .7], [-.88, 1.94, -s * .64]], .021, 4); } m.push().move(-1.16, 1.22, 0).rot([0, 0, 1], -.52).rot([0, 1, 0], PI / 2).rot([1, 0, 0], PI / 2).lathe([[.001, -.16], [.42, -.15], [.42, .15], [.001, .16]], 14).pop(); }
  else { m.box(-1.05, 2.12, 0, 2.0, .05, 1.30, 0); m.push().move(-1.55, 2.27, .06).lathe([[.001, -.16], [.42, -.15], [.42, .15], [.001, .16]], 14, { sharp: true }).pop(); m.box(-.42, 2.27, -.1, .33, .36, .55, 0); m.box(-.80, 2.20, .30, .36, .22, .56, 0); }
  const b = m.build(), q = new Mesh(); q.push().rot([1, 0, 0], PI / 2).lathe([[.001, -.17], [.42, -.15], [.432, 0], [.42, .15], [.001, .17]], 18).pop(); return { b, w: q.build() };
}
