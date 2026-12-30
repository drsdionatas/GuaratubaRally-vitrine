# Como o trailer foi feito

Cada quadro é desenhado pelo motor do próprio jogo, sem captura de tela. Precisa de Node com Playwright, ffmpeg e Python com numpy, scipy, numba e Pillow. Se o Chrome não for encontrado, informe o caminho em `CHROME`.

```
node filma.js previa previa.jpg          # folha com quatro quadros de cada cena
node filma.js filme filme voo,paz,...    # filma as cenas (sem lista, filma todas)
node cartao.js                           # cartão final
python3 mixa.py                          # narração, trilha, impactos e motores
python3 junta.py                         # trailer.mp4
```

- `cenas.js` tem o roteiro: carros, câmera, velocidade e letreiros de cada cena. `som.py` tem a ordem e a duração em quadros (24 por segundo).
- `cenas_site.js`, `fotos_site.js`, `recorta.py` e `laco.sh` fazem as fotos, os recortes e os vídeos de abertura da vitrine.
- `monta_site.py` escreve o `index.html` da vitrine.
- `voz/` tem as falas, com voz sintética que não imita nenhuma pessoa real.
