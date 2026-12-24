# Rua da Aurora: a porta que esconde o carregamento

Data: 24/12/2026. Situação: **aguardando a aprovação do Dellanio.**

Primeira parte da etapa 3 do [desenho da cena](2026-12-24-rua-da-aurora-design.md) (o passeio). Onde os dois
discordarem, vale este. As marcas dizem de onde vem cada decisão: **[Dellanio]** foi pedido ou escolhido por ele;
**[proposta]** é minha e pode ser trocada.

## 1. Intenção

A rua só é carregada quando o visitante clica na janela do escritório. Uma porta cobre a espera, como nos jogos em que
uma porta se abrindo esconde o carregamento da cena seguinte. O site principal não pode ficar mais pesado. **[Dellanio]**

**Deu certo se:** a saída parecer parte do lugar, e não uma tela de espera; e quem nunca clica na janela não baixa nada
da rua.

**Deu errado se:** o escritório ficar mais lento ou mudar de aparência; se a tela travar ou piscar no meio da porta; ou
se o visitante ficar preso sem saber o que está acontecendo.

## 2. O que já se sabe

| Medida (24/12/2026) | Valor |
|---|---|
| O escritório baixa na primeira visita | 8,5 MB, nada da rua |
| A rua: modelos e texturas | 7,4 MB |
| Tempo só de download da rua | 1 s a 50 Mb/s, 6 s a 10 Mb/s, 15 s a 4 Mb/s |
| Limite combinado para celular | 6 MB |
| Reduzindo à metade os mapas de desgaste e de relevo | a rua cai para cerca de 4,9 MB |

- O tempo que o aparelho leva para preparar a cena depois do download não foi medido; depende da placa de vídeo.
- **A rua muda peças internas do three.js que o escritório também usa** (`THREE.ShaderChunk`, `onBeforeCompile` dos
  materiais e os valores de `office` em `src/scene/render/shading.js`). Na mesma página, um lado estraga o outro.
- A janela é `Window()`, em `src/scene/Room.jsx`; não é clicável e só existe de dia. Os objetos clicáveis usam
  `Hotspot`, em `src/scene/primitives.jsx`; o menu vem de `content/site.json`.
- `rua.html` já funciona sozinha, só no servidor local, com três vistas e textos só em português.

## 3. O que o visitante vive

1. **No escritório**, a janela ganha o mesmo cristal dos outros objetos, com o nome "Rua da Aurora" ("Aurora Street"),
   e o menu de baixo ganha um item igual. No boteco não há janela, então também não há o item.
2. **Ao clicar**, a câmera vai até a janela e a tela escurece, em cerca de 1 segundo. **Só aí o download começa**, nem
   antes, nem ao passar o mouse. **[Dellanio]**
3. **A porta** surge no escuro, de frente: duas folhas de madeira no verde das venezianas do escritório, com uma
   bandeira de vidro em leque por cima. **[proposta]** A luz do amanhecer entra pelo leque e pelas frestas e cresce
   conforme a rua carrega: é a barra de progresso.
4. **A abertura:** quando a rua está pronta, as folhas giram devagar para fora e a claridade toma a tela. A porta fica
   fechada por pelo menos 1,2 s e leva 1,8 s para abrir; um clique ou uma tecla pula a abertura.
5. **A chegada** é na vista "Da outra margem", na mesma direção em que a janela olha, com as três vistas de hoje.
6. **A volta** é pelo botão "← Voltar ao escritório", por Esc ou pelo voltar do navegador. A mesma porta aparece
   fechada e se abre no escritório. A volta leva sempre ao escritório, mesmo à noite, e conta como escolha do visitante.
   Aqui a porta é só uma capa sobre a tela de carregamento que o site já tem: a frase "Carregando o escritório…" e o
   link "Modo texto" continuam à vista, e a luz pulsa sem medir progresso. **[proposta]**

```
 escritório          escuro              porta fechada             porta abrindo           rua
┌───────────┐     ┌───────────┐     ┌──────────────────┐     ┌──────────────────┐     ┌───────────┐
│  janela ◆ │ ──> │           │ ──> │     ╭──────╮     │ ──> │   ╭──────────╮   │ ──> │  casario  │
│           │     │           │     │     │ leque│     │     │  /│  claridade│\  │     │ ~~~ rio ~~│
└───────────┘     └───────────┘     │     │ ▒│▒  │     │     │ / │          │ \ │     └───────────┘
   clique            ~1 s           └──────────────────┘     └──────────────────┘
                                     luz cresce: progresso        1,8 s
```

### Quando algo sai do esperado, na ida

| Situação | O que acontece |
|---|---|
| Demora mais de 6 s | aparece "Carregando a rua… 45%" e "Voltar ao escritório" |
| Um arquivo falha, até o próprio programa da rua | a porta continua fechada, com uma frase curta, "Tentar de novo" (recarrega a página inteira) e "Voltar ao escritório" |
| Aparelho sem WebGL 2, que só chega por endereço direto | o mesmo aviso, com "Ver o site em texto": o escritório também não abriria |
| Movimento reduzido no aparelho | sem voo e sem giro das folhas: a porta clareia e dissolve |
| Voltar do navegador com o escritório ainda na memória | no computador, o escritório aparece na hora, sem porta e sem ficar preso no escuro; no celular a memória dele é liberada na saída e a porta aparece |
| Leitor de tela e teclado | o aviso de carregamento é anunciado; os botões recebem foco na ordem |

## 4. Caminhos considerados

| Caminho | A favor | Contra |
|---|---|---|
| **Página separada, com a porta nos dois lados** (escolhido **[proposta]**) | o escritório não corre risco; no celular a memória dele é liberada; endereço próprio e voltar do navegador funcionam sozinhos | na volta o escritório se prepara de novo, atrás da porta |
| Mesma página, a rua carregada por cima | volta instantânea | duas cenas na memória; exige separar as peças internas que os dois lados mudam, mexendo no escritório inteiro |
| Mesma página, a rua dentro de um quadro (`iframe`) | isola as peças | duas cenas na memória; teclado, voltar e tela cheia ficam frágeis no celular |

A porta é imagem parada (as duas folhas, o batente e o leque) girada pelo navegador, e não 3D ao vivo: assim ela
continua lisa enquanto o aparelho prepara a cena. **[proposta]** As imagens saem do Blender, com as mesmas peças das
casas.

## 5. Regras

- **Peso do site principal:** a primeira visita ao escritório cresce no máximo 10 KB, e não pede nenhum arquivo da rua
  nem da porta.
- **Peso da rua:** até 12 MB no computador e 6 MB no celular, com a porta. As imagens da porta somam até 150 KB e
  chegam antes do resto.
- **Celular:** a qualidade baixa usa cópias menores dos mapas de desgaste e de relevo, feitas pelo mesmo script.
- **Qualidade:** a rua começa no nível em que o escritório estava rodando naquele aparelho. Por endereço direto, usa a
  mesma regra do escritório.
- **Idiomas:** textos da rua em português e inglês, no idioma já escolhido no site.
- **Créditos:** a rua ganha um link "Créditos" com autor, licença e endereço de cada foto consultada (a tabela de
  `src/street/NOTAS.md`) e a base da Prefeitura do Recife (ODbL). **Sem ele a rua não pode ir ao ar.**
  Eles entram no modo texto do site só com os painéis, no fim da etapa 3.
- **Endereço:** `/rua.html`, que não exige mudança no servidor. Substitui o `?lugar=aurora` do desenho anterior.
  **[proposta]** Segue fora dos buscadores até a etapa 3 terminar.
- **Versão antiga guardada:** o servidor não manda o navegador revalidar `/rua.html`, como faz com a página inicial.
  Depois de uma publicação, uma cópia velha pediria arquivos que não existem mais. Por isso o escritório chama a rua com
  o número da versão no endereço, e "Tentar de novo" busca a página outra vez. **[proposta]**
- **O escritório e o boteco não mudam** em nada além do cristal na janela, do item no menu e da porta na volta.
- **three.js 0.169 e nenhuma biblioteca nova.** Nada em `deploy/`.
- **Esta etapa precisa mexer** no que a anterior proibia: `src/scene/` (cristal e voo até a janela), `src/App.jsx`,
  `src/Hud.jsx`, `content/site.json`, `index.html`, `vite.config.js` (a rua passa a entrar em `dist/`) e `seo.js`, que
  hoje escreve o currículo em toda página gerada e não pode fazer isso na rua.

## 6. Fora desta entrega

- A caminhada **em linha pela calçada** **[Dellanio]**, os quatro painéis e a travessia do rio: vêm depois, como no
  desenho aprovado.
- Tratar falhas de carregamento do próprio escritório, que hoje não existe.
- Som na porta, porta diferente para o boteco e entrada pela noite.
- Baixar a qualidade sozinha durante o passeio: depende do teste de fluidez no computador do Dellanio.
- Publicar, juntar branches ou mexer na main: só a pedido.

## 7. Ordem

1. **A porta sozinha:** imagens e animação, com um carregamento de mentira. **Para e mostra; segue só com o sim do
   Dellanio.**
2. A porta ligada ao carregamento de verdade na rua, com as falhas, os idiomas, os créditos e a versão de celular.
3. O cristal na janela, o item no menu, a saída e a volta.
4. Conferência.

## 8. Conferência

- Primeira visita ao escritório: peso antes e depois, e a lista de arquivos pedidos sem nada da rua.
- Imagens do escritório e do boteco antes e depois, iguais fora do cristal e do menu.
- A saída e a volta gravadas em imagens, em internet rápida, de 10 Mb/s e de 4 Mb/s.
- Cada linha da tabela "Quando algo sai do esperado", provocada de propósito.
- Os três níveis de qualidade, nos dois idiomas, em tela de computador e de celular, sem erro no console.
- Peso da rua no celular até 6 MB.
- `confere.py` continua passando nas 12 casas.
- A fluidez e o tempo de preparo só se medem em aparelho de verdade: fica com o Dellanio.

## 9. Fica com quem constrói

- Como a porta da volta é pintada antes do escritório, dentro do limite de 10 KB.
- Como contar o progresso (por bytes ou por arquivos) e quanto dele cabe ao preparo da cena.
- O enquadramento da câmera na janela, o ícone do menu e a posição exata do cristal, no estilo que o site já tem.
- O desenho dos botões e da lista de créditos.
