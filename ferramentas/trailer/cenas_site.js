'use strict';
// Fotos da vitrine. H = horizonte no meio do quadro (câmera nivelada), para casar com o letreiro da página
const F = D.cenas;
const nivel = (p, dir, o) => Object.assign({ p, a: [p[0] + dir[0], p[1] + (o && o.sobe || 0), p[2] + dir[2]] }, o);
const POSE = (i, x, up) => { D.farol = 3.2; D.wet = .25; D.dirt = .10; D.longe(...[0, 1, 2, 3].filter(k => k !== i)); D.por(i, x, Z(x, up), 0, 0); const c = G.cars[i], n = [0, 1, 0]; D.por(i, x, Z(x, up), -PI / 2 + .02, 0); D.guia[i] = D.parado(); };
// quatro lado a lado, vistos de frente
const LINHA = x => { D.farol = 5; D.wet = .3; D.dirt = .12; QUATRO(x, 3.15); D.rolar(.4); };
F.s_capa = { d: 5.5, monta() { G.time = 105; LINHA(40); R.esp = [0, .75, 9, 1]; }, cam() { const x = 40, p = D.chao(x + 16.2, Z(x + 16.2, 14.2), .84); return nivel(p, [-16, 0, 0], { fov: 34, foco: [x + 1.5, .8, Z(x, 14.2)], ab: 2, luz: [x + 2, 0, Z(x, 14)] }); } };
F.s_capa_pe = { d: 5.5, monta() { G.time = 105; LINHA(40); R.esp = [0, .75, 9, 1]; }, cam() { const x = 40, p = D.chao(x + 18.4, Z(x + 18.4, 14.2), .84); return nivel(p, [-16, 0, 0], { fov: 63, foco: [x + 1.5, .8, Z(x, 14.2)], ab: 1.5, luz: [x + 2, 0, Z(x, 14)] }); } };
['guara', 'siri', 'papagaio', 'bemtevi'].forEach((n, i) => {
  const X = [112, 112, 126, 126][i], TM = [121, 121, 124, 124][i];
  F['s_' + n] = { d: 1, monta() { G.time = TM; POSE(i, X, 16.4); D.rolar(.5); R.esp = [0, .85, 9, 1]; }, cam() { const p = D.chao(X + 5.9, Z(X, 9.6), .78), d = v3.norm([-.66, 0, -.75]), r = [.75, 0, -.66]; return nivel(p, [d[0] * 10 - r[0] * 3.1, 0, d[2] * 10 - r[2] * 3.1], { fov: 31, foco: G.cars[i].pos, ab: 3.5, luz: G.cars[i].pos }); } };
  F['s_' + n + '_pe'] = { d: 1, monta: F['s_' + n].monta, cam() { const p = D.chao(X + 7.0, Z(X, 8.3), .80), d = v3.norm(v3.sub([G.cars[i].pos[0], 0, G.cars[i].pos[2]], [p[0], 0, p[2]])); return nivel(p, v3.mul(d, 10), { fov: 47, foco: G.cars[i].pos, ab: 3, luz: G.cars[i].pos }); } };
});
F.s_largada = { d: 1, monta() { G.time = 128; D.farol = 4; D.wet = .2; [2, 1, 0, 3].forEach((ci, k) => { const p = T.at(S0 - 8.5 - k * 7.2, k % 2 ? 3.1 : -3.1); D.por(ci, p.x, p.z, Math.atan2(-p.tz, p.tx), 0); D.guia[ci] = D.parado(); }); D.rolar(.4); }, cam() { const p = T.at(S0 - 47, 5.2), q = T.at(S0 + 40, -2); return { p: D.chao(p.x, p.z, 2.6), a: [q.x, 1.2, q.z], fov: 32, luz: [T.at(S0 - 20).x, 0, T.at(S0 - 20).z], foco: [T.at(S0 - 25).x, 1, T.at(S0 - 25).z], ab: 1 }; } };
F.s_curva = { d: 1, monta() { G.time = 171; D.farol = 3; G.lamina = .3; D.pista(0, S0 + 258, -1.2, 138); D.pista(1, S0 + 263, 2.4, 138); D.longe(2, 3); D.guia[0] = D.reto(-1.2, { kmh: 142 }); D.guia[1] = D.reto(2.4, { kmh: 142 }); D.rolar(.7); }, cam() { const q = D.ref(0, .3); return { p: q.at(-7.6, 1.0, -1.7), a: q.at(9, 1.7, 1.4), fov: 40, foco: q.at(1, .8, .5), ab: 1.5, luz: G.cars[0].pos }; } };
F.s_costelas = { d: 1, monta() { G.time = 176; D.dirt = .6; D.wet = 0; const s = T.jumps[3].s; D.pista(2, s - 9, 0, 100); D.guia[2] = D.reto(0, { kmh: 100 }); D.longe(0, 1, 3); D.rolar(.2); }, vel: .5, cam() { const s = T.jumps[4].s, p = T.at(s + 5, -6.4), c = G.cars[2]; return { p: D.chao(p.x, p.z, .75), a: v3.add(c.pos, [0, .1, 0]), fov: 38, foco: c.pos, ab: 3, luz: c.pos }; } };
F.s_restinga = { d: 1, monta() { G.time = 181; D.dirt = .6; D.wet = 0; D.po = 1.1; D.farol = 3; const s = 2120; [0, 1, 3].forEach((i, k) => D.pista(i, s - k * 10, k % 2 ? 1.6 : -1.4, 74)); D.longe(2); D.rolar(1.3); }, cam() { const q = D.ref(0, .3); return { p: q.at(8.6, 1.5, -3.2), a: q.at(-3, .7, .4), fov: 40, foco: q.at(1, .8, 0), ab: 2, luz: G.cars[0].pos }; } };
F.s_beira = { d: 2.4, monta: s => N.bigorna.monta(s), vel: t => t < .5 ? .75 : .24, cam: t => { const v = N.bigorna.cam(t), c = G.cars[0]; return { p: D.chao(XB + 1.2, Z(XB, 7.6), .55), a: v3.add(c.pos, [-.3, .15, 0]), fov: 30, foco: c.pos, ab: 3, luz: c.pos }; } };
const TRES = N.tres;
F.s_espelho = { d: 3, vel: .5, monta(s) { TRES.monta(s); }, cam() { const q = D.ref(1, .6), p = q.at(12.6, .62, .3), a = q.at(0, .62, 0); p[1] = Math.max(p[1], .5); return { p, a: [a[0], p[1], a[2]], fov: 31, foco: q.at(1.6, .9, 0), ab: 2.5, luz: q.at(-1, 0, 0) }; } };
F.s_espelho_pe = { d: 3, vel: .5, monta(s) { TRES.monta(s); }, cam() { const q = D.ref(1, .6), p = q.at(12.6, .62, .3), a = q.at(0, .62, 0); p[1] = Math.max(p[1], .5); return { p, a: [a[0], p[1], a[2]], fov: 58, foco: q.at(1.6, .9, 0), ab: 2, luz: q.at(-1, 0, 0) }; } };
// parada na areia espelhada, de frente para o mar (u = metros para dentro da praia)
const NOMAR = (t, u) => { G.time = t; D.farol = 4; D.wet = .5; D.dirt = .2; D.longe(1, 2, 3); const x = 140; R.esp = [0, .85, 9, 1]; D.por(0, x, Z(x, u), -.62, 0); D.guia[0] = D.parado(); D.rolar(.5); };
const FIM = (u, d, alt) => () => { const x = 140; return { p: D.chao(x - 7.4 * d, Z(x, u + 8.6 * d), alt), a: [x + 1.0, .95, Z(x, u)], fov: 34, foco: G.cars[0].pos, ab: 2, luz: G.cars[0].pos }; };
for (const [k, t, u, d, a] of [['a', 285, 5, 1, 1.0], ['b', 285, 8, 1, .9], ['c', 288, 8, 1.1, .9], ['d', 291, 11, 1.1, .9]]) F['s_fim_' + k] = { d: 5, monta() { NOMAR(t, u); }, cam: FIM(u, d, a) };
F.s_fim = F.s_fim_b; F.s_fim_pe = { d: 5, monta() { NOMAR(285, 8); }, cam() { const v = FIM(8, 1, .9)(); v.fov = 54; v.a = [140, .95, Z(140, 8)]; return v; } };
// recorte dos carros do último quadro, pela distância de cada ponto. Vermelho = carro; verde = reflexo do carro na areia
D.mascara = topo => {
  const cur = R.rt[(R.fr - 1) & 1], w = R.w, h = R.h, P = R.P.masc || (R.P.masc = GLX.prog('masc', SH.fsVS, SH.frame + `in vec2 vU;out vec4 o;uniform sampler2D uD,uE;uniform vec4 uPl,uP;uniform mat4 uIE;
float carro(vec3 p,float s0){float up=dot(p,uPl.xyz)+uPl.w,a=0.;for(int i=0;i<4;i++){vec3 d=p-uCar[i].xyz;float c=cos(uCar[i].w),s=sin(uCar[i].w),x=d.x*c-d.z*s,z=d.x*s+d.z*c;if(abs(x)<2.8&&abs(z)<1.32&&up<uP.x)a=max(a,smoothstep(.03,s0,up));}return a;}
void main(){vec4 q=uInvVP*vec4(vU*2.-1.,textureLod(uD,vU,0.).r*2.-1.,1.),r=uIE*vec4(vU*2.-1.,textureLod(uE,vU,0.).r*2.-1.,1.);o=vec4(carro(q.xyz/q.w,.10),carro(r.xyz/r.w,.06),0.,1.);}`));
  const c = GLX.tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null), f = GLX.fbo([c]); R.bindSlot(0); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); GLX.use(P, { uD: cur.d, uE: R.mir.d, uIE: m4.inv(R.mirVP), uPl: R.pl, uP: [topo || 9, 0, 0, 0] }); R.fsq();
  const b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.DEPTH_TEST); gl.deleteFramebuffer(f); gl.deleteTexture(c);
  const k = document.createElement('canvas'); k.width = w; k.height = h; const g = k.getContext('2d'), I = g.createImageData(w, h); for (let y = 0; y < h; y++) I.data.set(b.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); g.putImageData(I, 0, 0); return k.toDataURL('image/png');
};
