# Rua da Aurora, o amanhecer: ligado na rua e na janela do escritório

**Goal:** um clique na janela do escritório leva à rua de verdade, com o amanhecer cobrindo o carregamento, e há volta.

**Architecture:** `rua.html` passa a entrar no site como segunda página. Um começo leve, sem three.js, põe o amanhecer na
tela, baixa os arquivos contando os bytes e só então chama o programa da rua. O preparo da cena é fatiado, e o fim do
amanhecer (céu, sol, aproximação) é entregue ao navegador como transição de CSS, que continua mesmo se a página travar.

**Tech Stack:** three 0.169, @react-three/fiber 8, Vite 6, Python com Pillow; `node --test`. Nenhuma biblioteca nova.

**Spec:** `docs/superpowers/specs/2026-12-24-rua-da-aurora-amanhecer-design.md`, seção 7, itens 2 a 4.

**Execução:** direto nesta sessão. O Dellanio liberou os itens 2 e 3 com "pode ligar", depois de ver a transição.

## Medido antes de começar

Na nuvem, sem placa de vídeo, a primeira imagem da cena trava a página por 6,8 s (`high`) e 7,4 s (`low`) de uma vez, logo
depois do último arquivo. Do lado do programa são 0,7 s enviando texturas e 0,4 a 1 s ligando os materiais; o resto é a
placa simulada. Em aparelho de verdade é menos, mas é um bloco só. É isso que o preparo fatiado ataca.

## Global Constraints

- O escritório cresce até 10 KB e não pede nada da rua nem do desenho antes do clique; fora o cristal e o item do menu,
  a imagem dele não muda.
- Rua com a transição: até 12 MB no computador e 6 MB no celular.
- Nada em `deploy/`; sem merge, sem publicar.
- Textos em português e inglês. `noindex` na rua, que fica fora do mapa do site.
- Sem os créditos das fotos e da Prefeitura a rua não vai ao ar.

## Review Focus

1. Voltar do navegador com o escritório ainda na memória: aparece claro e na posição de sempre, nunca escuro.
2. Escritório aberto à noite e trocado para o dia: a volta leva ao escritório, não ao boteco.
3. Um arquivo falha no meio, ou o próprio programa da rua: frase curta e dois botões, nunca tela parada.
4. Clique na janela com um painel aberto: só fecha o painel, não tira o visitante da página.
5. Tela girada ou aba escondida durante o preparo: segue de onde estava.

### Task 1: Arquivos e versão leve
**Files:** Create `src/street/files.js`, `src/street/files.test.js`; Modify `src/street/assets.js`, `src/street/bake/maps.py`,
`vite.config.js`; `src/street/maps/low/`
**Produces:** `fetchStreet({ light, sizes, onBytes(share), onFile(name) }) -> Promise<Map<name, Blob>>`, seis arquivos por
vez, casas na ordem do desenho, uma segunda tentativa por arquivo; `MissingFile`.
- [x] Testes: a soma chega a 1 só no fim e nunca volta; falha duas vezes derruba tudo e diz o arquivo; falha uma vez não.

### Task 2: Preparo fatiado
**Files:** Create `src/street/prepare.js`; Modify `src/street/Street.jsx`, `src/street/main.jsx`
**Produces:** `prepare({ gl, scene, camera, world, tier, onStep(share) }) -> Promise`: texturas, materiais e modelos aos
poucos, esperando a placa de vídeo acabar cada parte.
- [x] Medir de novo com o mesmo script: o maior bloco cai e a imagem final não muda.

### Task 3: A chegada
**Files:** Create `src/street/arrive.js`, `src/street/words.js`, `src/tier.js`; Modify `rua.html`, `src/street/dawn/*`,
`src/street/street.css`, `src/App.jsx`
- [x] `timeline.js`: casa só ganha cor desenhada **e** com o arquivo na mão (teste).
- [x] Voltar depois de 6 s; falha; sem WebGL 2; movimento reduzido igual ao carregamento inicial.

### Task 4: Créditos e idiomas
**Files:** Create `src/street/Credits.jsx`, `src/street/credits.js`; Modify `src/street/Street.jsx`
- [x] Todas as fotos da tabela de `NOTAS.md`, com autor, licença e endereço, e a base da Prefeitura (ODbL).

### Task 5: O escritório
**Files:** Modify `src/scene/Room.jsx`, `src/scene/Experience.jsx`, `src/App.jsx`, `src/Icon.jsx`, `src/content.js`,
`content/site.json`, `src/styles.css`, `vite.config.js`, `seo.js`; Create `src/street-link.js`
- [x] Cristal, item do menu, voo de cerca de 1 s com anoitecer, endereço com a versão, volta.

### Task 6: Conferência
- [x] A seção 8 da spec, linha por linha, no site compilado.
- [x] Página privada com a rua de verdade, para o Dellanio medir a fluidez no computador e no celular.

## Resultado (25/12/2026)

- Preparo: o bloco único de 7 s da primeira imagem virou passos de até 0,13 s, na mesma máquina sem placa de vídeo.
- Escritório: 3 KB a mais, mesmo tempo de abertura, nenhum pedido da rua antes do clique.
- Celular: 5,6 MB com os programas. Imagem da rua igual à de antes nos níveis baixo e alto; no baixo os fios ficaram leves.
- **Só em aparelho de verdade:** fluidez, tempo de preparo e a volta instantânea (o navegador de teste não guarda páginas).
