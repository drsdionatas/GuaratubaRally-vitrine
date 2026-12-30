'use strict';
// ============================================================
// Inicialização e laço principal
// ============================================================
G.time = 0;
const Boot = {
  bar(p, t) { document.querySelector('#bar i').style.width = Math.round(p * 100) + '%'; if (t) $('ldt').textContent = t; return new Promise(r => { let ok = false; const f = () => { if (!ok) { ok = true; r(); } }; requestAnimationFrame(() => setTimeout(f, 0)); setTimeout(f, 120); }); },
  fail(m) { $('bar').hidden = true; $('ldt').hidden = true; const e = $('erro'); e.hidden = false; e.textContent = m; document.body.dataset.st = 'load'; }
};
async function boot() {
  const cv = $('c'), Q = new URLSearchParams(location.search); G.debug = Q.has('dbg'); G.manual = Q.has('manual');
  if (!R.init(cv)) { Boot.fail('Este navegador não abriu o modo 3D (WebGL 2). Atualize o navegador ou abra o jogo em outro aparelho.'); throw new Error('webgl2'); }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); Boot.fail('O vídeo do aparelho foi reiniciado. Recarregando o jogo…'); setTimeout(() => location.reload(), 1200); });
  // 1) imagens
  const A = 'assets/', names = { sky: 'ceu.jpg', serra: 'serra.jpg', env: 'ambiente.png', s1: 'areia1.jpg', s2: 'areia2.jpg', ss: 'areias.jpg', wave: 'ondas.jpg', foam: 'espuma.jpg' }, im = {}, K = Object.keys(names); let n = 0;
  await Promise.all(K.map(async k => { im[k] = await loadImg(A + names[k]); n++; Boot.bar(.04 + .30 * n / K.length, 'Trazendo céu, areia e mar'); }));
  const t = R.tex; t.sky = GLX.img(im.sky, { rep: false, repS: true, mip: true }); t.serra = GLX.img(im.serra, { rep: false, mip: false }); t.env = GLX.img(im.env, { rep: false, repS: true, mip: false }); for (const k of ['s1', 's2', 'ss']) t[k] = GLX.img(im[k], { aniso: 8 }); t.wave = GLX.img(im.wave, { aniso: 4 }); t.foam = GLX.img(im.foam, { aniso: 4 });
  if (document.fonts && document.fonts.load) await Promise.race([Promise.all(['500 20px RCond', '700 20px RCond', 'italic 800 20px RCond', '20px Anton'].map(f => document.fonts.load(f, 'AÁç0'))), new Promise(r => setTimeout(r, 2500))]);
  // 2) mundo
  const q0 = Q.get('q') || (Qual.want === 'auto' ? Qual.guess() : Qual.want), hi = QUAL[q0].det; R.small = q0 === 'leve'; await Boot.bar(.36, 'Modelando as dunas do Brejatuba'); buildWorld(); await Boot.bar(.46); Terrain.init(); buildLine();
  await Boot.bar(.52, 'Chamando o público'); Scene.build(QUAL[q0]); await Boot.bar(.64, 'Montando os carros'); CarView.init(); for (let i = 0; i < 4; i++) { CarView.add(i, i === 0 || (hi && q0 !== 'medio')); await Boot.bar(.64 + .045 * (i + 1)); } Cockpit.init(TEAM[0]); FX.init();
  R.shadow.push((i, F, c) => CarView.shadow(i, F, c), (i, F, c) => Scene.shadow(i, F, c)); R.opaque.push((c, F, C) => CarView.opaque(c, F, C), (c, F, C) => { Scene.update(G.time); Scene.opaque(c, F, C); }); R.decal.push((c, F, C) => Tracks.draw(c, F, C)); R.trans.push((c, F, C) => CarView.glass(c, F, C), (c, F, C) => FX.draw(c, F, C));
  // 3) shaders
  await Boot.bar(.84, 'Ajustando a luz da manhã'); G.cam = { p: [0, 3, -20], F: [1, 0, 0], R: [0, 0, 1], U: [0, 1, 0], fy: 1, n: .22, f: 9000 }; R.setQuality(q0); Qual.cur = q0; const P = Object.values(R.P); for (let i = 0; i < P.length; i++) { GLX.finish(P[i]); if (i % 4 === 3) await Boot.bar(.84 + .15 * i / P.length); }
  // 4) jogo
  Input.init(); Hud.init(); Cam.mode = clamp(Store.get('cam', 0), 0, 2); Som.mute = !!Store.get('mudo', false); document.body.classList.toggle('mudo', Som.mute); if (matchMedia('(prefers-reduced-motion:reduce)').matches) R.blur = 0; Game.init(); UI();
  addEventListener('resize', () => R.resize()); document.addEventListener('visibilitychange', () => { if (document.hidden && (Game.st === 'race' || Game.st === 'count')) Game.togglePause(); }); await Boot.bar(1);
  if (G.debug) console.log('tris', CarView.geo.map(g => g.hi.body.tris + '/' + g.lo.body.tris + ' roda ' + g.wheel.tris + '/' + g.wl.tris).join(' | '), Scene.sets.map(s => s.prog + ':' + s.list.length + 'x' + (s.geo.length ? s.geo.map(g => g.tris).join('/') : s.geo.tris)).join(' '));
  window.__ready = true; if (!G.manual) requestAnimationFrame(loop);
}
function UI() {
  const ac = { som: () => { Som.start(); Game.toggleMute(); }, comp: async () => { const url = location.href.split(/[?#]/)[0]; try { if (navigator.share) await navigator.share({ title: 'Guaratuba Rally', text: 'Rali 3D na praia de Guaratuba, para jogar no navegador', url }); else { await navigator.clipboard.writeText(url); Game.msg('Link copiado', 1.6, 'peq'); } } catch (e) { } }, cam: () => Game.nextCam(), volta: () => Game.respawn(0), pausa: () => Game.togglePause(), larga: () => { Game.st = 'menu'; Game.start(); }, menu: () => { if (Som.on) Som.x.resume(); Game.menu(); }, cheia: () => { const d = document, e = d.documentElement; if (d.fullscreenElement) d.exitFullscreen(); else if (e.requestFullscreen) e.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => { })).catch(() => { }); } };
  document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.ac) ac[b.dataset.ac](); else if (b.id === 'largar') Game.start(); else if (b.dataset.voltas) { Game.laps = +b.dataset.voltas; Store.set('voltas', Game.laps); Hud.menu(); } else if (b.dataset.q) Qual.apply(b.dataset.q); else if (b.dataset.auto) { Game.auto = !Game.auto; Store.set('auto', Game.auto); Hud.menu(); } if (e.detail) b.blur(); }); $('cheia').hidden = !document.fullscreenEnabled;
}
let last = 0;
function loop(now) {
  requestAnimationFrame(loop); const raw = Math.min((now - last) / 1000, .25); last = now; if (Game.st === 'pause') return; const dt = Math.min(raw, .066); if (raw < .2) Qual.tick(raw); step(dt, now); R.render(G.cam);
}
function step(dt, now) { if (Game.st !== 'pause') G.time += dt; Game.update(dt); Hud.update(now); Som.update(G.cars, G.cam, G.time, Game.st); }
G.setCam = (p, yaw, pitch, fov) => { const c = G.cam, cp = Math.cos(pitch); c.p = p; c.F = [Math.cos(yaw) * cp, Math.sin(pitch), -Math.sin(yaw) * cp]; c.R = v3.norm(v3.cross(c.F, [0, 1, 0])); c.U = v3.cross(c.R, c.F); if (fov) c.fy = fov * PI / 180; };
// avança a simulação sem desenhar (testes)
G.run = (s, f) => { const n = Math.round(s * 60); for (let i = 0; i < n; i++) { if (f) f(i / 60); step(1 / 60, performance.now()); } };
boot().catch(e => { console.error(e); window.__err = String(e && e.message || e); if (window.__err !== 'webgl2') Boot.fail('Não consegui montar a praia neste aparelho. Recarregue a página para tentar de novo.'); });
