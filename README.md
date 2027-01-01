<p align="center"><a href="https://drsdionatas.github.io/GuaratubaRally-vitrine/"><img src="img/og.jpg" alt="Guaratuba Rally: quatro 4x4 de faróis acesos na areia molhada, com o nome do jogo atrás deles" width="820"></a></p>

# Guaratuba Rally

Jogo 3D de rali na areia, para jogar no navegador do computador ou do celular. Quatro 4x4, uma pista de 2,3 km e a Praia do Brejatuba, em Guaratuba, litoral do Paraná: beira d'água, dunas com saltos e restinga.

- **Conhecer e ver o trailer:** https://drsdionatas.github.io/GuaratubaRally-vitrine/
- **Jogar direto:** https://drsdionatas.github.io/GuaratubaRally-vitrine/jogar/

## Controles

| | Teclado | Celular | Controle |
| --- | --- | --- | --- |
| Acelerar e frear | W e S ou setas | pedais à direita | gatilhos |
| Virar | A e D ou setas | volante à esquerda | alavanca esquerda |
| Freio de mão | Espaço | MÃO | B |
| Câmera (perto, longe, cabine) | V | botão da câmera | Y |
| Voltar à pista | R | botão da seta | Select |
| Pausa | Esc | botão de pausa | Start |

No celular dá para ligar o acelerador automático no menu. Deitado, a visão da pista é maior.

## Gráficos

O modo Auto escolhe a qualidade e ajusta a resolução sozinho. Se travar, use Leve. A areia molhada reflete o céu em todos os níveis. Em Alto ela reflete também os carros, com traçado de raios na tela. No Ultra a cena é desenhada uma segunda vez, vista de baixo, e a praia vira espelho.

O motor 3D foi escrito para este jogo em JavaScript e WebGL 2, sem bibliotecas. Céu, nuvens, Serra do Mar, areia, ondas e espuma foram calculados pelos programas da pasta `ferramentas/`, e o som é gerado na hora.

Os pneus cavam sulcos reais na areia, que duram a corrida inteira e são alisados pelas ondas (`jogar/js/sulcos.js`).

## Trailer

Um minuto e vinte e dois segundos, desenhados quadro a quadro pelo motor do jogo. Trilha, impactos e motores foram gerados por programa. A narração usa voz sintética e não imita nenhuma pessoa real. O roteiro e as cenas estão em `ferramentas/trailer/`.

## Rodar no seu computador

```
python3 -m http.server 8000
```

Na pasta do projeto, rode o comando e abra http://localhost:8000. Abrir o arquivo direto, sem servidor, não funciona: o navegador bloqueia as imagens.

## Avisos

Pista, carros, equipes e patrocinadores são inventados. O jogo não tem ligação com a Prefeitura de Guaratuba.

Fontes Roboto, Anton e Bitter, sob a licença SIL Open Font (textos em `jogar/licencas/` e `site/`).
