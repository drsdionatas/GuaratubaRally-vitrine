'use strict';
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], calmo = matchMedia('(prefers-reduced-motion:reduce)').matches, lim = (v, a, b) => Math.max(a, Math.min(b, v));
  // ---------- abertura: filme em pé ou deitado, conforme a tela; economia de dados fica só com a foto
  const capa = $('#capa'), deitada = matchMedia('(orientation:landscape)'), poupa = navigator.connection && navigator.connection.saveData;
  const poeCapa = () => { const u = deitada.matches ? capa.dataset.l : capa.dataset.p; if (capa.dataset.v === u) return; capa.dataset.v = u; capa.poster = deitada.matches ? 'img/capa.webp' : 'img/capa_pe.webp'; if (!calmo && !poupa) { capa.src = u; capa.play().catch(() => { }); } }; poeCapa(); deitada.addEventListener('change', poeCapa);
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { if (!capa.src) return; if (e.isIntersecting) capa.play().catch(() => { }); else capa.pause(); }).observe(capa);
  // ---------- trailer
  const filme = $('#filme'), tela = filme.parentElement, tocar = () => { tela.classList.add('tocando'); filme.controls = true; filme.play().catch(() => { tela.classList.remove('tocando'); filme.controls = false; }); };
  $('#tocar').addEventListener('click', tocar); filme.addEventListener('ended', () => { tela.classList.remove('tocando'); filme.controls = false; filme.load(); });
  $('a[href="#trailer"]').addEventListener('click', () => setTimeout(tocar, 60));
  // ---------- carros: a câmera corre para o lado
  const palco = $('#palco'), cenas = $$('.cena'), abas = $$('.placas button'), ficha = $('#ficha'); let atual = 0, tp = 0;
  const troca = (i, foca) => {
    i = (i + 4) % 4; if (i === atual) return; const dir = (i - atual + 4) % 4 <= 2 ? 'dir' : 'esq', c = CARROS[i]; cenas.forEach(x => x.classList.remove('sai', 'ativa')); cenas[atual].classList.add('sai'); cenas[i].classList.add('ativa'); palco.classList.remove('dir', 'esq'); if (!calmo) { void palco.offsetWidth; palco.classList.add(dir); } clearTimeout(tp); tp = setTimeout(() => { cenas.forEach((x, k) => k !== i && x.classList.remove('sai')); palco.classList.remove('dir', 'esq'); }, 480);
    abas.forEach((a, k) => { a.setAttribute('aria-selected', k === i); a.tabIndex = k === i ? 0 : -1; }); if (foca) abas[i].focus(); ficha.setAttribute('aria-labelledby', abas[i].id); ficha.replaceChildren(...[['papel', c.papel], ['', c.texto]].map(([k, t]) => { const p = document.createElement('p'); if (k) p.className = k; p.textContent = t; return p; })); atual = i;
  };
  abas.forEach((a, i) => { a.addEventListener('click', () => troca(i)); a.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); troca(atual + d, true); } }); });
  let x0 = null, y0 = 0; palco.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true }); palco.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) troca(atual + (dx < 0 ? 1 : -1)); });
  // ---------- pista: o carrinho anda pelo mapa conforme a leitura
  const traco = $('#traco'), feito = $('#feito'), carrinho = $('#carrinho'), L = traco.getTotalLength(), paradas = $$('.paradas li'), marcos = $$('#marcos g'), S = paradas.map(p => +p.dataset.s), VOLTA = 2326, LARG = 420;
  const em = s => traco.getPointAtLength(((s % VOLTA + VOLTA) % VOLTA) / VOLTA * L); marcos.forEach(m => { const p = em(+m.dataset.s); m.setAttribute('transform', `translate(${p.x} ${p.y})`); });
  const anda = () => {
    const meio = innerWidth < 900 ? innerHeight * .62 : innerHeight * .5, C = paradas.map(p => { const r = p.getBoundingClientRect(); return r.top + r.height * .45; }); let s = S[0]; if (meio >= C[C.length - 1]) s = S[S.length - 1]; else for (let i = 0; i < C.length - 1; i++) if (meio >= C[i]) s = S[i] + (S[i + 1] - S[i]) * lim((meio - C[i]) / (C[i + 1] - C[i]), 0, 1);
    const p = em(s); carrinho.setAttribute('transform', `translate(${p.x} ${p.y})`); const a = LARG / VOLTA * L, n = (s - LARG) / VOLTA * L; feito.style.strokeDasharray = `0 ${a} ${Math.max(.1, n)} ${L}`; marcos.forEach(m => m.classList.toggle('foi', +m.dataset.s <= s + 4));
  };
  let pede = 0; const rola = () => { if (!pede) pede = requestAnimationFrame(() => { pede = 0; anda(); }); }; addEventListener('scroll', rola, { passive: true }); addEventListener('resize', rola); anda();
  // ---------- espelho: antes e depois
  const cmp = $('#compara'), ri = cmp.querySelector('input'), poe = () => cmp.style.setProperty('--x', ri.value + '%'); ri.addEventListener('input', poe);
  let arr = false; const segue = e => { const b = cmp.getBoundingClientRect(); ri.value = lim((e.clientX - b.left) / b.width * 100, 0, 100); poe(); }; cmp.addEventListener('pointerdown', e => { arr = true; segue(e); }); addEventListener('pointermove', e => { if (arr) segue(e); }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { arr = false; });
  // ---------- salto: um quadro para cada posição da barra
  const cv = $('#quadros'), g = cv.getContext('2d'), barra = $('#tempo'), QT = 48, qs = []; let pediu = false;
  const mostra = () => { const k = Math.round(barra.value / 1000 * (QT - 1)); let q = null; for (let d = 0; d < QT && !q; d++) q = (qs[k - d] && qs[k - d].ok && qs[k - d]) || (qs[k + d] && qs[k + d].ok && qs[k + d]) || null; if (q) g.drawImage(q, 0, 0, cv.width, cv.height); };
  const carrega = () => { if (pediu) return; pediu = true; const k0 = Math.round(barra.value / 1000 * (QT - 1)), ord = Array.from({ length: QT }, (_, i) => i).sort((a, b) => Math.abs(a - k0) - Math.abs(b - k0)); for (const i of ord) { const m = new Image(); m.onload = () => { m.ok = true; mostra(); }; m.src = `img/salto/${String(i).padStart(2, '0')}.webp`; qs[i] = m; } };
  if ('IntersectionObserver' in window) { const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { carrega(); o.disconnect(); } }, { rootMargin: '900px' }); o.observe(cv); } else carrega(); barra.addEventListener('input', () => { carrega(); mostra(); });
  // ---------- mandar para alguém
  const url = location.origin + location.pathname; $('#mandar').addEventListener('click', async () => { try { if (navigator.share) await navigator.share({ title: 'Guaratuba Rally', text: 'Quatro 4x4, uma praia e nenhum juízo.', url }); else { await navigator.clipboard.writeText(url); $('#mandou').textContent = 'Link copiado'; } } catch (e) { if (e.name !== 'AbortError') $('#mandou').textContent = 'Copie o endereço lá em cima e mande'; } });
})();
