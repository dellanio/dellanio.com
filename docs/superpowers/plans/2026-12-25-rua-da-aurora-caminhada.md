# Rua da Aurora: atravessar o rio e caminhar em linha

**Goal:** da outra margem, o visitante atravessa o rio até a calçada e caminha em linha, da casa 1 à 11, olhando em volta.

**Architecture:** as regras (para onde uma tecla leva, o passo, a travessia) são funções puras em `walk.js`, testadas sem
página. `Visitor.jsx` liga essas regras à câmera e aos comandos. Os botões ficam em `Street.jsx`.

**Tech Stack:** three 0.169, @react-three/fiber 8; `node --test`. Nenhuma biblioteca nova.

**Spec:** `docs/superpowers/specs/2026-12-24-rua-da-aurora-design.md`, seção 3, itens 2 a 4, e o "em linha pela calçada"
**[Dellanio]**. Liberado pelo "Ficou fluida" dele, depois de testar a rua parada no aparelho dele.

**Execução:** direto nesta sessão; para e mostra na página privada. Os painéis ficam para depois: dependem de fontes lidas
por inteiro e da aprovação dele em cada texto.

## Decisões [proposta]

- A chegada continua na vista da outra margem, que é a do desenho. A travessia começa quando ele quiser: botão, roda ou setas.
- Linha a 19 m das fachadas, 1,4 m para dentro dos postes, de x = −53 a 56. Altura dos olhos 1,65 m; até 3,2 m/s.
- Na calçada ele gira por inteiro, para ver o sol nascer no rio. "Direita" é a da tela: de costas para as casas, inverte.
- "De frente" e "Ao longo da rua" saem: agora ele anda e olha.
- Com o rio fora da vista, o reflexo não é calculado: é o que paga a conta de andar.

## Review Focus

1. Soltar o botão fora dele, trocar de aba ou perder o toque: para de andar.
2. Fim da linha: para sem tremer e a seta mostra que acabou.
3. Girar enquanto segura a seta: não muda de sentido no meio.
4. Celular em pé: a casa inteira não cabe; dá para olhar para cima até o telhado da casa 3 (20 m).
5. Movimento reduzido: a travessia vira um escurecer rápido.

### Task 1: Regras
**Files:** Create `src/street/walk.js`, `src/street/walk.test.js`
**Produces:** `LINE`, `heading(kind, sign, turn) -> -1 | 1`, `stride(walk, push, dt) -> { x, v, roll, end }`, `crossing(t, from, to) -> { x, y, z, slope, yaw, pitch }`
- [x] Testes escritos antes.

### Task 2: Câmera, comandos e botões
**Files:** Create `src/street/Visitor.jsx`; Modify `src/street/Street.jsx`, `words.js`, `street.css`, `StreetRenderer.jsx`

### Task 3: Árvores vistas da calçada
**Files:** Modify `src/street/plants.js`

### Task 4: Conferência e página privada

## Resultado (25/12/2026)

- Triângulos por quadro no nível baixo: 1,16 milhão da outra margem; 0,64 de frente para as casas; 1,25 ao longo da rua.
- Nesta máquina, sem placa de vídeo, o quadro mais caro (ao longo da rua) leva 60% mais tempo que o da outra margem.
- As árvores das pontas ganharam folhas: tinham sido feitas para a vista de longe.
- **Só em aparelho de verdade:** a fluidez andando.
