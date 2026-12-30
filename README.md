<p align="center"><a href="https://drsdionatas.github.io/GuaratubaRally-vitrine/jogar/"><img src="img/capa.webp" alt="Guaratuba Rally: a picape vermelha Guará e a azul Siri-Azul lado a lado na areia molhada, com o Morro do Cristo ao fundo" width="820"></a></p>

# Guaratuba Rally

Jogo 3D de rali na areia, para jogar no navegador do computador ou do celular. Quatro 4x4, uma pista de 2,3 km e a Praia do Brejatuba, em Guaratuba, litoral do Paraná: beira d'água, dunas com saltos e restinga.

- **Jogar no navegador:** https://drsdionatas.github.io/GuaratubaRally-vitrine/jogar/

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

O modo Auto escolhe a qualidade e ajusta a resolução sozinho. Se travar, use Leve. Em Alto e Ultra, a areia molhada reflete a cena com traçado de raios na tela.

O motor 3D foi escrito para este jogo em JavaScript e WebGL 2, sem bibliotecas. Céu, nuvens, Serra do Mar, areia, ondas e espuma foram calculados pelos programas da pasta `ferramentas/`, e o som é gerado na hora.

## Rodar no seu computador

```
cd jogar
python3 -m http.server 8000
```

Depois abra http://localhost:8000. Abrir o arquivo direto, sem servidor, não funciona: o navegador bloqueia as imagens.

## Avisos

Pista, carros, equipes e patrocinadores são inventados. O jogo não tem ligação com a Prefeitura de Guaratuba.

Fontes Roboto e Anton, sob a licença SIL Open Font (textos em `jogar/licencas/`).
