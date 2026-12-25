# Rua da Aurora, o amanhecer: a transição sozinha

**Goal:** a transição em movimento, com carregamento de mentira, numa página que o Dellanio abre no computador e no celular.

**Architecture:** um script do Blender olha as 12 casas pela câmera da vista "Da outra margem" e grava uma imagem pintada
da fileira e a lista de traços. Um módulo sem framework anima as duas coisas a partir do progresso. Nada do site muda.

**Tech Stack:** Blender 5.2, Python com numpy, scipy e Pillow; JavaScript, canvas 2D e CSS.

**Spec:** `docs/superpowers/specs/2026-12-24-rua-da-aurora-amanhecer-design.md`, seção 7, item 1.

**Execução:** direto nesta sessão. O Dellanio escolheu o amanhecer sabendo que o passo seguinte era este.

## Global Constraints

- Nada em `src/scene/`, `public/`, `index.html`, `rua.html`, `vite.config.js` ou `deploy/`; nenhuma biblioteca nova.
- `dist/` continua idêntico.
- Imagem e traços somam até 150 KB. Nenhum pedaço de foto.
- Coordenadas da imagem: tangentes a partir do centro da vista (câmera em −1; 1,9; 143,4 olhando para −1; 8,6; 0), para
  encaixar em qualquer tela só com escala.
- Duração mínima de 3 s; ordem das casas pela distância da câmera, da 5 e da 6 para as pontas.

## Review Focus

1. Progresso que chega de uma vez (internet rápida): a transição não pula nem dura menos de 3 s.
2. Progresso que para no meio: a tela continua viva e o percentual não anda sozinho.
3. Progresso que volta para trás: o desenho nunca desfaz.
4. Tela em pé, ultralarga e girar o celular no meio: desenho e cena final continuam alinhados.
5. Movimento reduzido: só o carregamento simples.

### Task 1: O desenho
**Files:** Create `src/street/bake/desenho.py`, `src/street/dawn/row.webp`, `src/street/dawn/row.json`
**Produces:** `row.json` = `{ box: [u0, v0, u1, v1], houses: [{ name, u0, u1, lines: [[u, v, …], …] }] }`, com u e v em
milésimos de milésimo inteiros a partir de `box`; `row.webp` cobre `box`, com fundo transparente.
- [ ] Renderizar pintura, material e normal; extrair bordas, afinar, seguir e simplificar em traços por casa.
- [ ] Conferir por cima de uma captura da página: os cantos das casas batem com erro de até 2 pixels em 1600.

### Task 2: O tempo
**Files:** Create `src/street/dawn/timeline.js`; Test `src/street/dawn/timeline.test.js` (`node --test`)
**Produces:** `advance(shown, target, dt) -> number` e `stage(shown, count) -> { lines: number[], paint: number[], dawn: number }`
- [ ] Testes: alvo 1 desde o início leva ao menos 3 s; alvo parado não anda; alvo menor não recua; em 1 tudo vale 1;
      nenhuma casa ganha cor antes de seus traços acabarem.

### Task 3: A transição
**Files:** Create `src/street/dawn/dawn.js`, `src/street/dawn/dawn.css`
**Consumes:** Tasks 1 e 2. **Produces:** `createDawn(root, { row, image, label, reduced }) -> { progress(p), finish(): Promise, dispose() }`
- [ ] Desenhar os traços aos poucos sem redesenhar o que já está pronto; cor, céu, reflexo e aproximação só com
      opacidade e transformação.
- [ ] Conferir as cinco linhas do Review Focus em imagens.

### Task 4: A página de ver
**Files:** nenhuma no projeto; a página vai como artefato privado.
- [ ] Escritório parado, clique na janela, transição em três velocidades e a cena final parada.
