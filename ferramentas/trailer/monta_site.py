import json,os
AQ=os.path.dirname(os.path.abspath(__file__));P=json.load(open(os.path.join(AQ,'pista.json')));R=os.path.join(AQ,'..','..','');U='https://drsdionatas.github.io/GuaratubaRally-vitrine/'
D='Quatro 4x4, uma praia e nenhum juízo. Jogo de rali 3D na Praia do Brejatuba, em Guaratuba, para jogar de graça no navegador do computador ou do celular.'
carros=[('guara','Guará','41','Picape. Esta é a sua.','Tem a aerodinâmica de um guarda-roupa e a delicadeza de uma bigorna. Leva o nome da ave vermelha do litoral, que voa bem melhor.','#d4241a'),
('siri','Siri-Azul','27','Picape. O mais rápido dos três rivais.','Não freia. Nunca freou. Na areia fofa anda de lado, como todo siri, e chama isso de técnica.','#2f7fd6'),
('papagaio','Papagaio','77','Perua. Fica no seu retrovisor até deixar de ficar.','Fala muito e corre mais. Leva estepe no teto porque já aprendeu, e bagagem porque não aprendeu tudo.','#2f9a4a'),
('bemtevi','Bem-te-vi','53','Perua. O mais lento dos três.','Isso nunca impediu ninguém de bater. Aparece pintado de amarelo, para você ter tempo de se arrepender.','#e9b21a')]
paradas=[(420,'Largada','Maré baixa, quatro carros e o Morro do Cristo lá na frente. Neste ponto tudo ainda parece uma boa ideia.','largada','Os quatro carros alinhados na largada, com os faróis refletidos na areia molhada'),
(610,"Beira d'água",'Areia molhada agarra mais que qualquer outra. Água segura o carro. A diferença entre as duas é de um metro para a direita.','beira','A Guará levantando água na beira do mar'),
(862,'Curva do fim da praia','Você chega a 150 por hora, com o morro crescendo no para-brisa. Freie antes. É um conselho.','curva','Dois carros lado a lado na freada da curva, com o morro ao fundo'),
(1344,'Dunas','Três saltos. O primeiro surpreende, o segundo assusta e o terceiro vira hábito.','dunas','A Guará no ar, saltando uma duna'),
(1966,'Costelas','Três lombadas em fila, feitas para testar a suspensão e as obturações.','costelas','A perua Papagaio saindo do chão nas lombadas de areia'),
(2190,'Restinga','Mato dos dois lados, curva fechada e a praia de novo. Faltam duas voltas.','restinga','Os carros levantando poeira entre a restinga e as dunas')]
LARG=dict(guara=2.777,siri=3.996,papagaio=4.185,bemtevi=4.246)  # largura do nome em "em"
def lazy(i): return '' if i==0 else ' loading="lazy"'
car_fig='\n'.join(f'''      <figure class="cena quadro q-{c[0]}{' ativa' if i==0 else ''}" style="--w:{LARG[c[0]]}">
        <picture><source media="(orientation:portrait)" srcset="img/carro-{c[0]}-p.webp"><img src="img/carro-{c[0]}.webp" alt="{c[1]} número {c[2]}, parada na areia molhada com os faróis acesos" width="1600" height="800"{lazy(i)} decoding="async"></picture>
        <div class="letras" aria-hidden="true"><p class="nome">{c[1]}</p></div><div class="letras reflexo" aria-hidden="true"><div class="vira"><p class="nome">{c[1]}</p></div></div>
        <picture><source media="(orientation:portrait)" srcset="img/carro-{c[0]}-p-r.webp"><img src="img/carro-{c[0]}-r.webp" alt="" width="1600" height="800"{lazy(i)} decoding="async"></picture>
      </figure>''' for i,c in enumerate(carros))
placas='\n'.join(f'''      <button role="tab" id="aba-{c[0]}" aria-controls="ficha" aria-selected="{'true' if i==0 else 'false'}" tabindex="{0 if i==0 else -1}" style="--cor:{c[5]}"><b>{c[2]}</b><span>{c[1]}</span></button>''' for i,c in enumerate(carros))
stops='\n'.join(f'''      <li data-s="{s}"><img src="img/pista-{im}.webp" alt="{alt}" width="1200" height="640" loading="lazy" decoding="async"><h3>{n}</h3><p>{t}</p></li>''' for s,n,t,im,alt in paradas)
marcos=[(420,1),(610,2),(862,3),(1344,4),(1966,5),(2190,6)]
html=f'''<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Guaratuba Rally: quatro 4x4, uma praia e nenhum juízo</title>
<meta name="description" content="{D}">
<link rel="canonical" href="{U}">
<meta property="og:type" content="website"><meta property="og:locale" content="pt_BR"><meta property="og:site_name" content="Guaratuba Rally"><meta property="og:url" content="{U}">
<meta property="og:title" content="Guaratuba Rally: quatro 4x4, uma praia e nenhum juízo"><meta property="og:description" content="Jogo de rali 3D na areia, de graça, no navegador do computador ou do celular. Veja o trailer.">
<meta property="og:image" content="{U}img/og.jpg?v=2"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#10303f">
<link rel="icon" type="image/png" href="jogar/icone-192.png"><link rel="apple-touch-icon" href="jogar/icone-180.png">
<link rel="preload" as="font" type="font/woff" href="site/rcond-i800.woff" crossorigin>
<link rel="stylesheet" href="site/estilo.css?v=1">
</head>
<body>
<header class="abre quadro" id="topo">
  <video id="capa" muted loop playsinline aria-hidden="true" tabindex="-1" data-l="video/capa.mp4" data-p="video/capa_pe.mp4"></video>
  <div class="letras"><h1 class="nome" aria-label="Guaratuba Rally"><span>Guara</span><span>tuba</span><small>Rally</small></h1></div>
  <div class="letras reflexo" aria-hidden="true"><div class="vira"><p class="nome"><span>Guara</span><span>tuba</span><small>Rally</small></p></div></div>
  <picture><source media="(orientation:portrait)" srcset="img/capa_pe-r.webp"><img src="img/capa-r.webp" alt="" width="1600" height="900" decoding="async"></picture>
  <div class="chamada">
    <p>Quatro 4x4, uma praia e nenhum juízo.</p>
    <a class="b cheio" href="jogar/">Jogar agora</a><a class="b vazado" href="#trailer">Ver o trailer</a>
    <p class="mini">De graça, no computador ou no celular</p>
  </div>
</header>

<main>
<section id="trailer" aria-labelledby="t-trailer">
  <div class="tela">
    <video id="filme" playsinline preload="none" poster="img/trailer.webp" src="video/trailer.mp4" aria-label="Trailer do Guaratuba Rally, com 1 minuto e 22 segundos"><track kind="captions" srclang="pt-BR" label="Português" src="video/trailer.vtt"></video>
    <button id="tocar"><span class="b cheio"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 2l17 10L5 22z"/></svg>Assistir ao trailer</span></button>
  </div>
  <div class="legenda"><h2 id="t-trailer">Ligue o som</h2><p>Um minuto e vinte e dois segundos de câmera lenta, areia espelhada e más decisões, filmados quadro a quadro dentro do próprio jogo.</p></div>
</section>

<section id="carros" aria-labelledby="t-carros">
  <div class="cabeca"><h2 id="t-carros">Quatro carros, nenhum deles sensato</h2><p>Todos têm 379 cavalos, 1.850 quilos e tração nas quatro rodas. O que muda é quem está ao volante.</p></div>
  <div class="palco" id="palco">
{car_fig}
  </div>
  <div class="garagem">
    <div class="placas" role="tablist" aria-label="Escolha um carro">
{placas}
    </div>
    <div id="ficha" role="tabpanel" aria-labelledby="aba-guara" tabindex="0"><p class="papel">{carros[0][3]}</p><p>{carros[0][4]}</p></div>
  </div>
</section>

<section id="pista" aria-labelledby="t-pista">
  <div class="cabeca"><h2 id="t-pista">2,3 quilômetros para se arrepender</h2><p>A volta sai da beira do mar, corta as dunas e volta pela restinga. Um piloto bom leva um minuto e meio. Os outros levam um banco de areia para casa.</p></div>
  <div class="roteiro">
    <div class="mapa"><svg viewBox="0 0 1100 440" role="img" aria-label="Mapa da pista, com o mar embaixo e as dunas em cima"><path class="mar" d="{P['mar']}"/><ellipse class="morro" cx="1258" cy="288" rx="150" ry="122"/><path class="terra" d="{P['d']}"/><path id="traco" d="{P['d']}"/><path id="feito" d="{P['d']}"/><g id="marcos">{''.join(f'<g data-s="{s}"><circle r="21"/><text y="9">{n}</text></g>' for s,n in marcos)}</g><g id="carrinho"><circle r="15"/></g><text class="rot" x="60" y="412">Oceano Atlântico</text></svg></div>
    <ol class="paradas">
{stops}
    </ol>
  </div>
</section>

<section id="espelho" aria-labelledby="t-espelho">
  <div class="compara" id="compara" style="--x:50%">
    <picture><source media="(orientation:portrait)" srcset="img/espelho-com-p.webp"><img src="img/espelho-com.webp" alt="Os três rivais vindo de frente, com carros e faróis refletidos na areia molhada" width="1600" height="800" loading="lazy" decoding="async"></picture>
    <picture class="sem"><source media="(orientation:portrait)" srcset="img/espelho-sem-p.webp"><img src="img/espelho-sem.webp" alt="A mesma cena sem o reflexo" width="1600" height="800" loading="lazy" decoding="async"></picture>
    <input type="range" min="0" max="100" value="50" aria-label="Arraste para comparar a areia sem e com espelho">
    <i aria-hidden="true"></i>
  </div>
  <div class="legenda"><h2 id="t-espelho">A areia molhada devolve tudo</h2><p>No nível Ultra a cena é desenhada duas vezes: uma para você e outra para a praia. Arraste para ver a diferença. Celular mais simples usa o reflexo do céu, que já engana bem.</p></div>
</section>

<section id="salto" aria-labelledby="t-salto">
  <div class="voo"><canvas id="quadros" width="960" height="402" role="img" aria-label="A Guará saltando uma duna em câmera lenta"></canvas></div>
  <input id="tempo" type="range" min="0" max="1000" value="400" aria-label="Posição do salto">
  <div class="legenda"><h2 id="t-salto">Segure a Guará no ar</h2><p>Os engenheiros foram claros: ela não deveria sair do chão. Arraste a barra. Ela só desce quando você deixar.</p></div>
</section>

<section id="dirige" aria-labelledby="t-dirige">
  <h2 id="t-dirige">Como se dirige</h2>
  <div class="modos">
    <div><h3>No celular</h3><dl><dt>Virar</dt><dd>Volante à esquerda</dd><dt>Acelerar e frear</dt><dd>Pedais à direita</dd><dt>Freio de mão</dt><dd>Botão Mão</dd><dt>Câmera</dt><dd>Botão no alto</dd></dl><p>Deitado, o celular mostra mais pista. Dá para deixar o acelerador no automático.</p></div>
    <div><h3>No teclado</h3><dl><dt>Virar</dt><dd><kbd>A</kbd> <kbd>D</kbd> ou setas</dd><dt>Acelerar e frear</dt><dd><kbd>W</kbd> <kbd>S</kbd> ou setas</dd><dt>Freio de mão</dt><dd><kbd>Espaço</kbd></dd><dt>Câmera</dt><dd><kbd>V</kbd></dd></dl><p>Atolou? <kbd>R</kbd> devolve o carro à pista. A dignidade, não.</p></div>
    <div><h3>No controle</h3><dl><dt>Virar</dt><dd>Alavanca esquerda</dd><dt>Acelerar e frear</dt><dd>Gatilhos</dd><dt>Freio de mão</dt><dd>Botão B</dd><dt>Câmera</dt><dd>Botão Y</dd></dl><p>Conecte antes de abrir o jogo ou aperte qualquer botão para ele aparecer.</p></div>
  </div>
  <p class="nota">Roda em navegador atualizado com 3D ligado. O modo Auto escolhe a qualidade sozinho. Se travar, use Leve.</p>
</section>

<section id="fim" aria-label="Jogar">
  <picture><source media="(orientation:portrait)" srcset="img/fim-p.webp"><img src="img/fim.webp" alt="A Guará parada na beira do mar, de costas, inteira refletida na areia molhada" width="1600" height="900" loading="lazy" decoding="async"></picture>
  <div><p class="frase">O protetor solar fica por sua conta.</p><a class="b cheio" href="jogar/">Jogar agora</a><button class="b vazado" id="mandar">Mandar para alguém</button><p class="mini" id="mandou" role="status"></p></div>
</section>
</main>

<footer>
  <p>Pista, carros, pilotos e patrocinadores são inventados. O jogo não tem ligação com a Prefeitura de Guaratuba.</p>
  <p>As imagens e o trailer saíram do próprio jogo. A narração usa voz sintética, sem imitar nenhuma pessoa real. <a href="https://github.com/drsdionatas/GuaratubaRally-vitrine">Código no GitHub</a></p>
  <p>© 2026 Guaratuba Rally, por <a href="https://instagram.com/drsdionatas">@drsdionatas</a></p>
</footer>
<script>const CARROS={json.dumps([dict(nome=c[1],papel=c[3],texto=c[4]) for c in carros],ensure_ascii=False)};</script>
<script src="site/pagina.js?v=1"></script>
</body>
</html>
'''
open(R+'index.html','w').write(html);print(len(html))
