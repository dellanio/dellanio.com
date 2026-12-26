# Rua da Aurora: de onde vem cada coisa

Etapa 1 (amostra aprovada): casas 5 (o palácio creme) e 6 (a vermelha), rua, beira do rio, água e amanhecer.
Etapa 2: as outras dez casas, modeladas uma a uma com o mesmo nível de detalhe. As doze estão prontas.
Etapa 3, em andamento: a página `rua.html` entra no site e se chega a ela pela janela do escritório, com o amanhecer
cobrindo o carregamento ([desenho](../../docs/superpowers/specs/2026-12-24-rua-da-aurora-amanhecer-design.md)). Da outra
margem se atravessa o rio e se caminha em linha, da casa 1 à 11 (`walk.js` tem as regras, `Visitor.jsx` os comandos).
Quatro cristais contam histórias da rua: textos e fontes em `content/rua.json`, lugares em `stops.js`. Os textos
foram aprovados pelo Dellanio em 25/12/2026. A página segue fora dos buscadores até ele pedir para publicar.

## Fotos consultadas

Fotos de licença livre (Wikimedia Commons), usadas só para medir e comparar. Nenhum pedaço delas está no site: todas
as texturas são desenhadas por script e todos os volumes são modelados. O botão "Créditos" da rua mostra esta tabela, a
partir de `credits.js`: **foto nova entra nos dois lugares**.

| Nº | Foto | Autor | Licença | Serve para |
|---|---|---|---|---|
| 46 | [Rua da Aurora seen across the Capibaribe River, Recife](https://commons.wikimedia.org/wiki/File:Rua_da_Aurora_seen_across_the_Capibaribe_River,_Recife.jpg) | Wilfredo Rodríguez (Wilfredor) | CC BY-SA 4.0 | casas 5 a 12, a mais nítida. Em x: casa 5 de 3% a 27%, casa 6 de 25% a 45%, casas 7 a 9 de 43% a 73%, casas 10 a 12 de 71% ao fim |
| 5 | ["Teatro de Santa Isabel - Rua da Aurora, Recife - PE"](https://commons.wikimedia.org/wiki/File:%22Teatro_de_Santa_Isabel_-_Rua_da_Aurora,_Recife_-_PE%22.jpg) | Leonaardog | CC0 | as cores de 2022 e a fileira inteira, de frente (entre 48% e 63% da altura): é a que mostra melhor as casas 1 a 4 e a 12 inteira |
| 8 | [(10) Rua da Aurora](https://commons.wikimedia.org/wiki/File:%2810%29_Rua_da_Aurora.jpg) | Osvaldo Barreto | CC BY-SA 2.0 | casas 1 a 5, de frente, mas pequena (x de 6% a 86%, y de 10% a 82%) |
| 39 | [Rua da Aurora com rio Capibaribe1x](https://commons.wikimedia.org/wiki/File:Rua_da_Aurora_com_rio_Capibaribe1x.jpg) | Hansfotos | CC BY-SA 4.0 | casas 1 a 6 vistas de lado (metade esquerda, y de 7% a 37%); postes, borda do rio, luz |
| 40 | [RuaAuroraRecife-CCBY](https://commons.wikimedia.org/wiki/File:RuaAuroraRecife-CCBY.jpg) | Pernambucanidade | CC BY 2.0 | a fileira inteira de frente; casas 1 a 5 em x de 3% a 55%, y de 43% a 74% |
| 12 | [2015-06-15 Rua da Aurora, Recife - Pernambuco](https://commons.wikimedia.org/wiki/File:2015-06-15_Rua_da_Aurora,_Recife_-_Pernambuco.jpg) | guilherme jofili | CC BY 2.0 | luz do começo do dia e reflexo na água |
| 201 | [Rua da Aurora (2)](https://commons.wikimedia.org/wiki/File:Rua_da_Aurora_(2).jpg) | guilherme jofili | CC BY 2.0 | as casas 2 a 12 de frente, ao amanhecer, em 2015: a mais nítida para o relevo das casas 2, 3 e 4 |
| 156 | [Ruadaurora](https://commons.wikimedia.org/wiki/File:Ruadaurora.jpg) | Paulo Camelo | CC BY 2.5 | consulta geral |
| 301 | [2022-07-03 - Ginásio Pernambucano - Assembléia Legislativa](https://commons.wikimedia.org/wiki/File:2022-07-03_-_Gin%C3%A1sio_Pernambucano_-_Assembl%C3%A9ia_Legislativa_de_Pernambuco_na_Rua_da_Aurora,_Recife_(PE).jpg) | LeonaardoG | CC BY-SA 4.0 | o palácio de canto e a ponta sul do ginásio, de perto; a praça, os bancos, as cores de 2022; as pessoas que deram a escala |
| 302 | [Ginásio Pernambucano](https://commons.wikimedia.org/wiki/File:Gin%C3%A1sio_Pernambucano.jpg) | na página do arquivo | CC BY-SA 4.0 | o ginásio inteiro, de frente |
| 303 | [AuRora](https://commons.wikimedia.org/wiki/File:AuRora.jpg) | na página do arquivo | CC BY-SA 4.0 | os dois prédios vistos da outra margem |

As imagens geradas por IA serviram só para conversar sobre o clima da cena e não estão no repositório. Onde elas
discordam das fotos, vale a foto.

A posição e a altura dos 75 prédios do fundo (`bake/predios.csv`) e a largura das casas vêm da base aberta
"Edificações 3D" da [Prefeitura do Recife](https://dados.recife.pe.gov.br/dataset/area-urbana), licença ODbL.
`predios.csv` é um recorte dela, girado para os eixos da rua, e segue a mesma licença. Dez prédios do fundo foram modelados pelas
fotos (ver "Prédios do fundo"); nos outros, só o lugar e a altura são reais.

## O que foi medido

Larguras, alturas, número e posição de janelas, portas, colunas e sacadas das casas 5 e 6 (erro de uns 0,3 m na
altura). `python -I src/street/bake/confere.py` confere o arquivo final contra essas medidas.

**Casas 7 a 12**: medidas na foto 46, numa cópia de 3840 pixels de largura (uns 41 por metro), a maior que a Wikimedia
entrega pronta. A escala vem das alturas já conhecidas da casa 6.

**Casa 7**: O que a foto corrigiu no volume antigo: três
sacadas separadas, e não uma corrida; uma porta só, a da direita; a pilastra da esquerda é da casa 6. Na foto a frente
tem uns 8,5 m e na base da Prefeitura 9,2 m: ficou 9,2 m, com janelas e molduras no tamanho da foto e a parede entre
elas uns 8% mais larga.

**Casa 8**: o azulejo tem 13,4 cm, medidos pela repetição do desenho na foto. A foto corrigiu o volume antigo: a sacada é
uma só para as três janelas de cima; no térreo há duas janelas com grade e uma porta de moldura de pedra, à direita. A
pilastra entre as casas 7 e 8 ficou na 7 e tem por cima a mesma cimalha da platibanda da 8.

**Casa 9**: na foto 46 ela ainda era branca; o rosa, as molduras de filete claro e a platibanda acinzentada são da foto 5
(2022). São quatro portas no térreo, e não duas. Os painéis da platibanda são de azulejo assentado na diagonal (o
desenho se repete a cada 19 cm). A profundidade do telhado, 2,6 m até a cumeeira, vem da perspectiva da foto.

**Casa 10**: arco inteiro nos três andares, com leque de vidro. As três portas do térreo aparecem fechadas; a da esquerda
fica sobre um degrau branco de 70 cm. Uma cornija larga, de topo inclinado e escurecido, separa os dois andares de cima.
A cumeeira ficou a 4,8 m da fachada, pela perspectiva da foto, e a 18,5 m do chão.

**Casa 11**: arco abatido nos três andares, entre ombreiras brancas que alargam em cima; a entrada é o vão do meio, aberto.
A platibanda continua a da casa 10, com os mesmos losangos. A cumeeira ficou a 6,7 m da fachada e a 19,9 m do chão.

**Casa 12**: a metade esquerda foi medida na foto 46 e o resto na foto 5, que mostra o prédio inteiro; as duas concordam na
parte em comum. A frente reta tem de 28 a 30 m nas fotos e 25,3 m na base da Prefeitura: ficou 25,3 m, com janelas e
pilastras no tamanho da foto e a parede entre elas uns 9% mais estreita. A quina cortada vai além disso, mais 2,5 m. São
sete colunas de janelas (duas, uma, uma, uma e duas), e não oito. A altura saiu da foto, 18 m, descontando que a calçada
ali está uns 55 cm acima da calçada da casa 6; na cena a rua é plana.

**Casas 1 a 4**: medidas nas fotos 5 e 8, em cópias de 3840 pixels. As duas foram tiradas de lado, então foram antes
endireitadas por script: a foto 5 pelos pontos já conhecidos das casas 5, 6 e 9 (erro de 1 pixel, uns 6 cm) e a foto 8
pelas medidas da casa 4 na foto 5. As larguras assim obtidas batem com as da Prefeitura, menos a da casa 3 (ver abaixo).
A foto 201 chegou depois e serviu de prova: nela o topo da casa 3 dá 20,0 m e o do frontão da casa 5, 14,2 m.

**Casa 4**: três andares e cinco vãos. O relevo é o da foto 8, mais nítida; a pintura é a de 2022, da foto 5: moldura e
frisos quase na cor da parede e só um filete branco em volta dos vãos. O térreo tem quatro janelas e a porta no meio; na
foto 8, mais antiga, eram cinco portas e a casa era vermelha. Só a ponta direita da platibanda tem pedestal (foto 201).

**Casa 3**: quatro andares, três vãos entre pilastras. As formas são das fotos 8 e 201 e a cor é a de 2022, uma só para parede e
relevo, com o alto escurecido pelo tempo. Na foto a frente tem uns 7,4 m e na base da Prefeitura 8,2 m: ficou 8,2 m, com
janelas no tamanho da foto e pilastras uns 10% mais largas. O topo do frontão ficou a 20,3 m, como nas duas fotos; a
Prefeitura registra 18,9 m, que é a altura dos postes das pontas.

**Casa 2**: três andares; em cima, janelas de guilhotina de vidros miúdos; no térreo, um portão largo de enrolar, aberto nas
duas fotos, e uma porta estreita. A cumeeira fica a uns 12 m da fachada e a 19 m do chão: a perspectiva da foto 5 e a
Prefeitura (19,1 m) concordam.

**Casa 1**: a grade branca tem quatro colunas; em cada uma, de cima para baixo, venezianas de cimento, janela funda e faixa
pêssego, duas vezes, e mais uma fileira de venezianas. No térreo, duas lojas com porta de aço baixada, como em 2022.

### O ginásio e o palácio, mais ao norte

As fotos 301, 302 e 303 foram resolvidas juntas: um cálculo achou onde cada câmera estava e, com isso, as medidas em metros.
A escala vem das duas pessoas na calçada da foto 301 (1,73 m). No ginásio, que as três mostram de frente, as fotos concordam
em 1 a 3 pixels. No palácio, os pontos vistos por duas fotos concordam em menos de 40 cm.

- **Ginásio**: 68,3 m de frente e 12,1 m até o alto da platibanda; 19 vãos por andar; frontão a 14,4 m.
- **Palácio**: corpo de 35,4 m; frente recuada 11 m em relação à do ginásio, e as alas, 17 m; frontão a 19,8 m; tambor
  de 9,25 m de raio com 12 janelas, uma delas virada para o rio; 8 óculos; ponta da cúpula a 38,5 m.
- **Lugar**: o canto sul do ginásio fica em x = 262. O palácio é o nº 631 da rua, e a numeração, em metros, o põe em 224; na
  cena, 221. O prédio cinza e rosa que aparece atrás dele está na base da
  prefeitura (altura de 25,5 m; na foto, 26) e dá 260.

## Prédios do fundo

Medidas e nomes na tabela de [`2026-12-25-rua-da-aurora-predios-do-fundo-design.md`](../../docs/superpowers/specs/2026-12-25-rua-da-aurora-predios-do-fundo-design.md).

- **Atrás das casas** (fotos 201 e 5): a posição da câmera da foto 201 foi calculada com quatro prédios do mapa; os cinco ficam
  a menos de meio metro dele. A altura dos andares confirma qual bloco é qual.
- **Ao norte** (fotos 301, 302 e 303): o Edifício Caeté não está no recorte do mapa. O lugar e a altura vêm do cruzamento da 301
  com a 303: a face comprida, de janelas, é voltada para o norte, quase de lado para o rio.
- **Deduzido:** as cores, vistas em fotos de horas diferentes; o comprimento do Caeté para o lado do rio (42 m) e a parede dele que
  dá para o rio, que ficou cega e clara como a outra ponta; a profundidade dos prédios; a posição exata do prédio branco; a sexta
  coluna de janelas do amarelo, que a foto corta; a face da laje que dá para o rio; o que as árvores e os telhados escondem.
- **De fora:** as antenas de telefonia, as pichações e o prédio abandonado atrás do frontão do ginásio, que aparece na foto 302 e
  saiu por escolha do Dellanio (25/12/2026).
- **Mapa e foto discordam:** dois blocos atrás da casa 4 têm 22 m no mapa, mas a foto 201 enxerga por cima deles; ficaram com 19,5 m.
- **Janelas:** o vão recuado, a sombra, as cortinas e o reflexo são calculados na superfície (`STREET_TOWER`, em `shading.js`), com
  as medidas que `bake/fundo.py` grava em `windows.json`. Quais janelas têm cortina ou aparelho de ar é sorteio.

## O que foi deduzido, porque nenhuma foto mostra bem

- **Casa 6**: o desenho dos anéis no alto da grade da sacada; o corredor atrás do portão; a divisão exata dos vidros.
- **Casa 5**: a marcenaria do térreo; o miolo do brasão e das guirlandas; as volutas dos consoles; a inclinação dos
  telhados atrás do frontão e da platibanda.
- **Casa 7**: o miolo do relevo nos frisos sobre os vãos (a foto mostra a palma no meio, uma voluta redonda de cada lado
  e duas folhas que descem até a ponta, sem os detalhes) e do ornamento comprido da platibanda; as pétalas de baixo da
  flor do medalhão, que tem oito; o desenho das barras da sacada; a soleira e o rodapé, escondidos por carros; o interior atrás da porta; o telhado, que não se vê.
- **Casa 8**: o motivo do azulejo (a foto só mostra um ponto azul em cada encontro de quatro peças e o miolo claro); o
  relevo branco sobre as janelas de cima; o desenho da grade da sacada; a porta de madeira, porque na foto há um painel
  pintado no lugar dela; a soleira e o rodapé, escondidos por carros.
- **Casa 9**: o desenho da grade das sacadas, que na foto parece uma renda fechada; o motivo do azulejo da platibanda; o
  pé das portas, escondido por carros; o interior; a água do telhado que dá para os fundos.
- **Casa 10**: o desenho exato do leque dos vidros (cinco gomos de ponta redonda); as almofadas das portas; as barras da
  sacada, quase invisíveis na foto; a parede lateral ocre, que só aparece na foto 5; a água do telhado dos fundos.
- **Casa 11**: as almofadas da porta da esquerda, abaixo da linha dos carros; o corredor atrás da entrada; a faixa branca
  junto da casa 12, que na foto para no meio da altura; a água do telhado dos fundos.
- **Casa 12**: o ângulo da quina (45°) e a largura dela, vistos só de lado na foto 5; a porta da quina, escondida por um
  ônibus; o lado que dá para a ponte, liso; quais janelas estão abertas.
- **Casa 4**: o miolo dos arremates curvos sobre os vãos; o desenho das grades; o vaso do pedestal; a porta do
  meio, sempre atrás do abrigo de ônibus; a posição da cumeeira; quais janelas estão abertas.
- **Casa 3**: o miolo dos relevos (a roseta das pilastras, a guirlanda sob as janelas do alto, o brasão do frontão e a
  concha no meio da sacada de baixo), onde as fotos só mostram o contorno; o ferro da sacada de baixo; as almofadas das portas; a
  primeira janela do térreo, tapada por um painel pintado em 2022, que ficou de fora.
- **Casa 2**: o interior do portão; a divisão dos vidros das portas da sacada, escuras nas duas fotos; os anéis da grade; onde
  cai cada mancha do reboco.
- **Casa 1**: o lado da esquina, que nenhuma das três vistas mostra: ficou liso, sem a grade e as janelas que a foto 8 deixa
  ver; o pedaço de telhado atrás dela, que pode ser de outro prédio; a profundidade das janelas (uns 50 cm).
- **Ginásio**: a face sul, copiada da norte; o fundo; as almofadas da porta. A ala de trás, que aparece ao longe na foto 303,
  ficou de fora.
- **Cor do palácio**: as fotos 301 e 303 o mostram azul, antes do restauro. Ele reabriu em 09/12/2026 de volta ao amarelo
  original (Alepe, 10/12/2026), e é assim que está na cena. O tom é aproximado, porque não há foto livre do prédio restaurado; as
  portas e a cúpula ficaram com a cor das fotos. O desgaste é quase nenhum (`maps.py`).
- **Palácio**: a face sul e o segundo vão da ala esquerda, copiados do outro lado; os fundos; o miolo do brasão e das placas
  da mureta. A escada de serviço da cúpula ficou de fora.
- **Praça**: o tamanho dela, o lugar dos bancos e dos canteiros. A foto 301 foi tirada de lá, a uns 40 m da fachada, e não
  mostra a beira do rio. O guarda-corpo de losangos das fotos 302 e 303, mais antigas, ficou de fora. O Edifício Caeté, ao
  lado do palácio, é um volume simples de lugar aproximado.
- **Entre as casas e o palácio**: há árvores onde ficam os números 533 a 555, de que não há foto livre.
- **Rua**: altura e fiação dos postes, tampas e remendos do asfalto, a grama em cada ponto da beira.
- **Luz**: o sol a 13° de altura e 38° para o norte é uma manhã possível de abril ou agosto, escolhida porque dá
  relevo às fachadas. O céu é calculado, não é fotografia.
- **Texturas de perto** (grão do reboco, veios da madeira) e onde exatamente há mancha ou pintura perdida.
- **Nuvens**: a forma, o lugar e a quantidade. São cúmulos de tempo bom, o tipo comum no litoral, mas não os de um dia
  fotografado.
- **Árvores**: ao norte, ao sul, atrás das casas, em volta do ginásio e na outra margem. A copa redonda e a folha simples e
  escura são de oiti e de mangueira, comuns nas ruas do Recife; quais árvores há em cada ponto não foi conferido.

## O que ainda é volume simples

Fora os dez que as fotos mostram, os prédios do fundo são blocos com janelas, cor e casa de máquinas inventadas. A Ponte Princesa Isabel está no lugar, mas o número de arcos, a
altura e os postes dela não foram conferidos.

Ficaram de fora, de propósito: pessoas, carros, o abrigo de ônibus e, em cada casa:

- **1**: as placas redondas das lojas e a pichação das portas.
- **2, 4 e 11**: letreiros, faixas e o brasão da casa 11. Na 4, também a construção branca atrás do telhado.
- **3**: o painel pintado que tapa a primeira janela do térreo.
- **6**: a placa da agência.
- **7**: o letreiro, a faixa e a luminária da porta.
- **8**: a plaquinha ao lado da porta e o painel pintado que a cobre.
- **9**: a placa de pedra com letras, as duas luminárias e um cartaz.
- **12**: o letreiro do alto e os dois emblemas da quina.

## Árvores

Crescem no navegador, sem baixar nada: `leaves.js` pinta a folhagem (dezesseis ramos numa imagem só, com cópias menores
que guardam a mesma quantidade de folha) e `trees.js` faz tronco, galhos e tufos, e calcula uma vez quanto de sol e de céu
chega a cada ramo através da copa. Lugar e tamanho de cada árvore ficam em `plants.js`. As que se veem de perto têm até
3.000 ramos (as novinhas, menos e menores); as de longe, 950; os aparelhos mais fracos usam 40% disso, com ramos maiores. A brisa move galho e folha
juntos e para se o aparelho pede menos movimento. As árvores não entram na sombra do sol, desenhada uma vez só para as
casas: a do chão é pintada (`treeShade`). As oito em volta do ginásio e do palácio (`northPlants`) nascem uma de cada vez,
depois que a rua abriu, para não dar tranco em quem já está andando.

O crescimento e a técnica das folhas são adaptados da skill `threejs-procedural-vegetation`
([threejs-photoreal](https://github.com/ammosu/claude-threejs-photoreal), de cw.chang), que adapta o
[room-at-dawn](https://github.com/Leonxlnx/room-at-dawn), de Leon Lin. Os dois têm licença MIT, copiada em `leaves.js`.

Em 25/12/2026 houve duas versões das árvores e das nuvens, feitas em sessões separadas. O Dellanio comparou as duas e ficou
com esta. A outra (`nuvens.py` e `maps/leaves.webp`) está no histórico do git, até o commit `da2be54`.

## Como refazer

```
sh src/street/bake/run.sh sky.py  <pasta>/blender/aurora/window.exr --window --width 4096 --samples 2048 --seconds 420
sh src/street/bake/run.sh sky.py  <pasta>/blender/aurora/sky.exr --keep --width 3072 --samples 2048 --seconds 200
sh src/street/bake/run.sh houses.py casa1 casa2 ... casa12 --relief # e de novo sem --relief para gravar os modelos
sh src/street/bake/run.sh ground.py rua                         # um de cada vez: ver abaixo
sh src/street/bake/run.sh ground.py vizinhas
sh src/street/bake/run.sh fundo.py                              # os prédios atrás do ginásio e do palácio
sh src/street/bake/run.sh north.py ginasio palacio praca --relief # o trecho do ginásio (4 minutos em 4 núcleos)
python src/street/bake/maps.py                                 # texturas, desgaste, céu e ondas
```

`clouds.py` dá forma às nuvens (uma malha de volume) e `sky.py` as ilumina. `--keep` aproveita a última forma; `--seed` e
`--cover` mudam o arranjo e a quantidade; `--part esquerda,direita,baixo,alto --width 1100 --seconds 25` faz uma prova em
menos de um minuto.

As 12 casas foram iluminadas com um céu anterior, mais nublado, guardado em `bake/light.webp`; `light.py` ilumina sempre
com ele, e assim uma peça refeita sai igual às vizinhas. O céu que o site mostra dá às fachadas de 82% (vermelho) a 103%
(azul) daquela luz, diferença que não se nota; `maps.py sky` mostra a conta para o chão. Para iluminar com o céu novo,
troque essa cópia e refaça todas as peças, não uma só.

`rua` e `vizinhas` vão em comandos separados: as cores dos prédios do fundo saem de um sorteio, e pedir os dois juntos
muda o sorteio e troca as cores já aprovadas.

`run.sh` dá ao Blender uma pasta de usuário só destes scripts. Sem isso, o Blender apaga as bibliotecas Python das
extensões instaladas no perfil normal (ele as repõe na próxima abertura).

### Em outra máquina (Linux, nuvem)

- Blender 5.2, com o caminho em `BLENDER`: `BLENDER=/opt/blender/blender sh src/street/bake/run.sh houses.py casa7 --relief`.
  Sem placa de vídeo ele calcula pelo processador, só que mais devagar; use `--draft` (sem luz) e `--samples 64` enquanto modela.
- Python com numpy, scipy e Pillow, para `maps.py` e `confere.py`.
- A pasta `blender/aurora/` fica fora do git e nasce sozinha. Não é preciso refazer o céu: a luz das casas sai de
  `bake/light.webp`, que está no git. `maps.py` sem argumentos refaz também o céu e para se `sky.npy` não existir: chame
  pelo nome só o que mudou.
- `confere.py` e o desgaste de `maps.py` leem o relevo gravado por `houses.py --relief`: rode-o antes, para cada casa.
- Sem placa de vídeo, o navegador desenha a página devagar: `?quality=low`, janela pequena e espera longa. A fluidez só
  se mede no computador do Dellanio.
- No console da página, só em desenvolvimento: `window.__view = [[olho], [alvo], abertura]` põe a câmera em qualquer
  lugar, `window.__stats()` conta triângulos e chamadas, e `window.__street.street.sShow.value = 1` mostra a tinta sem luz.

### O desenho da espera

```
sh src/street/bake/run.sh desenho.py      # as 12 casas vistas pela câmera de chegada: pintura e traços (1 minuto)
python src/street/bake/maps.py row        # a pintura vira src/street/dawn/row.webp
node --test src/street/dawn/timeline.test.js
```

Refaça sempre que uma casa mudar de forma ou de cor, ou `BANK`, em `Visitor.jsx`, mudar de lugar: a câmera está
copiada no alto de `desenho.py`, e a abertura no alto de `dawn/dawn.js`. O desenho só some sem corte porque os dois
olham do mesmo ponto. `--redraw` refaz só os traços, sem renderizar.

### As cópias leves

`python src/street/bake/maps.py low` refaz as cópias pela metade do desgaste e do relevo, em `maps/low/`, que o nível baixo
(celular) usa no lugar das inteiras. **Rode sempre que uma dessas texturas mudar**: nada avisa que a cópia ficou velha.

## Como a rua é carregada

`arrive.js` é pequeno e não conhece o three.js: põe o amanhecer na tela, baixa os arquivos de `list.js` contando os bytes e
só então chama `main.jsx`. `prepare.js` entrega a cena à placa de vídeo aos poucos e espera cada parte terminar; de uma vez
só, a página travava por segundos com o desenho parado. O fim do amanhecer são transições de CSS, que o navegador segue
sozinho. O escritório e a rua são páginas separadas porque cada um muda o three.js do seu jeito (`src/street-link.js`).

O ginásio, o palácio e a praça ficam fora dessa conta. `north.js` os traz depois que a rua abriu: no computador, enquanto se
atravessa o rio; no celular, só quando alguém pede "A Assembleia" ou "O ginásio". Até chegarem, o painel aparece com a vista da rua; se a
internet falhar, fica assim, e o próximo toque tenta de novo. A caminhada lá segue outra linha (`SCHOOL`, em `walk.js`), e o
mapa de sombras muda de lugar junto (`shine`, em `Street.jsx`).

## Como acrescentar ou refazer uma casa

1. `bake/houses.py`: uma função `casaN()` com as peças do `Kit`, com `x = 0` no canto esquerdo e a parede em `z = 0`; as
   tintas em `COLOURS`; lugar e largura em `HOUSES`. O último número de `HOUSES` é a altura gravada no
   relevo, igual à de `materials.js`: 14,5 m nas casas baixas, mais nas altas.
2. Se ela tem vão aberto, chamar `backing()`: é a face de dentro da parede, que ninguém vê, mas sem ela o sol atravessa a
   fachada e ilumina o quarto.
3. `bake/light.py`: acertar lugar, altura e cor dela em `ROW`, o volume que faz sombra e rebate luz nas vizinhas.
4. `bake/maps.py`: idade da pintura em `HOUSES`, para o desgaste.
5. `assets.js` (modelo e desgaste), `materials.js` (`HOUSES`: x, base, largura e a mesma altura do relevo; `PARTS`, se
   houver peça nova). `Street.jsx` põe na rua todo modelo listado em `assets.js`.
6. `bake/confere.py`: as medidas esperadas em `PHOTO`, tiradas da foto e não do script.
