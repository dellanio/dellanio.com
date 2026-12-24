# Rua da Aurora, etapa 1 (amostra) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** mostrar, numa página de teste que só existe no computador do Dellanio, as casas 5 e 6 com a rua, a beira do rio, a água e o amanhecer, em três vistas.

**Architecture:** scripts do Blender montam cada peça a partir de medidas (`src/street/bake/`), calculam com o Cycles a luz do céu e a que rebate, e gravam GLBs. A página `rua.html` carrega essas peças e usa o motor de imagem do site (`OfficePipeline`: suavização no tempo, sombra de contato, brilho, AgX), com sol em tempo real, água própria e céu próprio. Nada em `src/scene/` é alterado.

**Tech Stack:** three 0.169, @react-three/fiber 8, Vite 6, Blender 5.2 (Cycles/OptiX), Python com numpy, Pillow e scipy.

**Spec:** `docs/superpowers/specs/2026-12-24-rua-da-aurora-design.md`

**Execução:** direto nesta sessão, já autorizada pelo "aprovado" do Dellanio. Sem commits: ele pede quando quiser.

## Global Constraints

- Mantém o three.js 0.169 e não acrescenta bibliotecas; nada de serviço externo.
- O escritório e o boteco não mudam; nada em `src/scene/`, `public/`, `index.html` ou `vite.config.js` é editado.
- `npm run build` não pode levar nada da rua para `dist/` nesta etapa.
- Fotos CC BY-SA e imagens geradas por IA: só consulta. Texturas desta etapa são todas desenhadas por script.
- Sem pessoas, placas de carro ou marcas (a placa da agência na casa 6 e o abrigo de ônibus ficam de fora).
- Peso final da rua inteira: até 12 MB no computador e 6 MB no celular. A amostra tem 2 de 12 casas: meta de até 5 MB.
- 60 quadros por segundo na RTX 3060 e 30 na placa integrada AMD, em `low`, `medium` e `high`.
- Cores da tabela da spec e da paleta aprovada. O que for deduzido vai para `src/street/NOTAS.md`.
- Comentários de código em inglês, como no resto do projeto.

## Review Focus

1. Redimensionar a janela ou girar o celular: a imagem do reflexo e as do motor acompanham o tamanho novo (Tarefa 5).
2. Olhar rente à água ou para fora do que o reflexo gravou: aparece céu, nunca borda preta ou repetida (Tarefa 5).
3. Um arquivo da rua não carregar: a página diz qual, em vez de ficar escura (Tarefa 1).
4. Voltar a uma aba escondida: a água e a exposição continuam sem salto (Tarefa 5).
5. Nível `low`, sem suavização no tempo: sombras e água sem granulado (Tarefas 1 e 5).

## Sistema de medidas

Site: `x` cresce para o norte (direita de quem olha do rio), `y` para cima, `z` para o rio; a parede das fachadas é `z = 0`, o chão da rua `y = 0`. Casa 5 em `x` de −20,3 a 0; casa 6 de 0 a 17,5. No Blender: `(x, −z, y)`. Calçada das casas até `z = 3,2`; asfalto até 16,2; meio-fio; terra até 22; água em `y = −1,5`; margem oposta em `z = 142`. Sol a 13° de altura, vindo 38° à direita da perpendicular das fachadas (nascer do sol de abril ou agosto, com relevo visível).

Alturas tiradas da foto 46 no tamanho original (erro de uns 0,3 m):

| Casa 5 | m | Casa 6 | m |
|---|---|---|---|
| peitoril do térreo | 0,93 | janelas do térreo | 0,67 a 2,68 |
| arcos pequenos / grandes | 3,42 / 3,62 | porta central | até 2,80 |
| laje das sacadas | 4,33 a 4,58 | laje da sacada | 4,50 a 4,72 |
| janelas de cima | 4,58 a 8,50 | janelas de cima | 4,72 a 7,56 |
| colunas | 3,10 a 8,76 | topo do arco sobre a janela | 8,44 |
| arquitrave, friso, cornija | 8,76 / 9,18 / 9,80 a 10,40 | faixa, cornija | 8,93 a 9,28 / 9,42 a 9,75 |
| platibanda lateral | 11,25 | platibanda / pináculos | 10,90 / 12,15 |
| frontão | 14,3 | cumeeira | 12,45 |

Casa 5: colunas a cada 2,55 m, centradas; frontão com 13,96 m; sacadas de 1,68 m (centro) e 2,72 m (lados). Casa 6: sete vãos iguais, o do meio com porta embaixo e moldura quebrada em cima.

---

### Task 1: Página de teste e motor

**Files:** Create `rua.html`, `src/street/main.jsx`, `src/street/Street.jsx`, `src/street/StreetRenderer.jsx`, `src/street/shading.js`, `src/street/street.css`

**Interfaces — Produces:**
- `street` (uniforms) e os defines `STREET` (luz gravada por vértice no atributo `light`), `STREET_WALL`, em `shading.js`; importado depois de `../scene/render/shading`.
- `<StreetRenderer tier reflect />`: `StreetPipeline extends OfficePipeline`, com `air` desligado e aparência própria.
- Vistas `?vista=margem|frente|longo`, qualidade `?quality=low|medium|high`; `window.__view`, `window.__stats` como no escritório; arrastar para olhar em volta.

- [ ] Página abre com uma caixa de teste, sol e sombra, nos três níveis, sem erro no console.
- [ ] Trocar o nome de um GLB por um inexistente: a página mostra "Não consegui carregar: <arquivo>". Desfazer.
- [ ] `npm run build` e busca por `street`/`rua` em `dist/`: nada.

### Task 2: Kit de peças e casa 6

**Files:** Create `src/street/bake/kit.py`, `src/street/bake/houses.py`, `src/street/bake/light.py`, `src/street/models/casa6.glb`

**Interfaces — Produces (kit.py):** `Kit.wall(mat, outline, holes, z, cell, lines)`, `Kit.mould(mat, path, profile, closed)`, `Kit.block(mat, lo, hi, bevel)`, `Kit.tube(mat, path, radius, sides)`, `Kit.lathe(mat, profile, at, sides)`, `opening(cx, y0, spring, half, rise)`; `light.bake(objects, samples)`; `python houses.py casa5|casa6 [--view pasta] [--draft]`.

Luz gravada: irradiância do céu mais a rebatida (sem sol direto), por vértice, com vértices enterrados em outra peça preenchidos pelos vizinhos.

- [ ] `confere.py casa6`: largura 17,5 ± 0,05; pináculos 12,15 ± 0,1; 7 vãos em cima, 6 janelas e 1 porta embaixo; até 90 mil vértices e 900 KB.
- [ ] Render de conferência ao lado da foto 46: vãos, frisos e pináculos coincidem.

### Task 3: Casa 5

**Files:** Modify `src/street/bake/houses.py`; Create `src/street/models/casa5.glb`

- [ ] `confere.py casa5`: largura 20,3 ± 0,05; frontão 14,3 ± 0,1; 5 + 2 + 2 janelas em cima, 7 vãos embaixo, 6 colunas; até 110 mil vértices e 1,1 MB.
- [ ] Render ao lado da foto 46.

### Task 4: Materiais e desgaste

**Files:** Create `src/street/bake/surfaces.py`, `src/street/materials.js`, `src/street/maps/*`

Texturas que se repetem (reboco, madeira, telha, asfalto, terra, pedra) e, por casa, um mapa de desgaste do tamanho da fachada: escorrido escuro sob cornijas e sacadas, reboco descascado, sujeira na base, juntas da pedra no térreo da casa 5.

- [ ] Cor média da parede em luz neutra: casa 5 `#CCC7BA` e casa 6 `#8F3A45`, com diferença de até 8 por canal.

### Task 5: Rua, beira, rio e amanhecer

**Files:** Create `src/street/bake/ground.py`, `src/street/bake/sky.py`, `src/street/Water.jsx`, `src/street/Sky.jsx`, `src/street/models/rua.glb`

Reflexo da água: segunda imagem da cena vista de cabeça para baixo, em resolução menor, lida na direção que cada onda reflete; fora dela, o céu. Céu com nuvens calculado uma vez no Blender. Fundo: prédios altos, vizinhas e margem oposta como volumes simples nas medidas da Prefeitura.

- [ ] Redimensionar de 1600×900 para 412×915 e voltar: sem distorção.
- [ ] Câmera a 0,3 m da água, olhando para o lado: céu até a borda.
- [ ] Esconder a aba 30 s e voltar: sem salto.
- [ ] `low`: sem granulado em parede, sombra ou água.

### Task 6: Conferência

- [ ] As três vistas ao lado das fotos 46, 39 e 12; corrigir o que destoar em forma, cor ou luz.
- [ ] Quadros por segundo nas três vistas, nos três níveis, na RTX 3060 e na AMD.
- [ ] Peso baixado pela página; console sem erro; `dist/` igual ao de antes; escritório e boteco abrindo como antes.
- [ ] `src/street/NOTAS.md` com fotos consultadas e partes deduzidas.

### Task 7: Mostrar

- [ ] Três imagens e o endereço local para o Dellanio, com o que é deduzido e o que ainda é volume simples. As outras dez casas só começam depois do sim dele.
