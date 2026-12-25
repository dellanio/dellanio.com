# Rua da Aurora: o amanhecer que esconde o carregamento

Data: 25/12/2026. Situação: **transição escolhida pelo Dellanio em 25/12/2026** entre duas ideias mostradas em imagem. Depois de
vê-la em movimento, no mesmo dia, ele liberou o resto da seção 7: ligar na rua e na janela do escritório.

Primeira parte da etapa 3 do [desenho da cena](2026-12-24-rua-da-aurora-design.md) (o passeio). Onde os dois
discordarem, vale este. As marcas dizem de onde vem cada decisão: **[Dellanio]** foi pedido ou escolhido por ele;
**[proposta]** é minha e pode ser trocada.

## 1. Intenção

A rua só é carregada quando o visitante clica na janela do escritório. Enquanto ela carrega, uma transição o entretém: a
rua se desenha e amanhece. O site principal não pode ficar mais pesado. **[Dellanio]**

**Deu certo se:** a espera parecer parte do passeio; e quem nunca clica na janela não baixa nada
da rua.

**Deu errado se:** o escritório ficar mais lento ou mudar de aparência; se a tela travar ou piscar no meio da transição; ou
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
2. **Ao clicar**, a câmera vai até a janela e a tela anoitece, em cerca de 1 segundo. **Só aí o download começa**, nem
   antes, nem ao passar o mouse. **[Dellanio]**
3. **O desenho:** no escuro, traços claros desenham as casas, da vermelha para as pontas, com o reflexo no rio. A câmera
   se aproxima devagar o tempo todo.
4. **A cor:** cada casa desenhada ganha cor quando o arquivo dela chega.
5. **O amanhecer:** o céu clareia conforme o carregamento avança. A frase "Amanhecendo na Rua da Aurora… 45%" acompanha.
6. **A chegada:** com tudo pronto, o sol entra pela direita e o desenho se dissolve na cena 3D, na vista "Da outra
   margem" e no mesmo enquadramento, sem corte. A transição dura pelo menos 3 segundos; um clique ou uma tecla pula o
   final.
7. **A volta** é pelo botão "← Voltar ao escritório", por Esc ou pelo voltar do navegador, e usa a tela de carregamento
   que o site já tem. Leva sempre ao escritório, mesmo à noite, e conta como escolha do visitante. **[proposta]**

### Quando algo sai do esperado, na ida

| Situação | O que acontece |
|---|---|
| Demora mais de 6 s | a frase com o percentual continua e aparece "Voltar ao escritório" |
| Um arquivo falha, até o próprio programa da rua | o desenho para onde está, com uma frase curta, "Tentar de novo" (recarrega a página inteira) e "Voltar ao escritório" |
| Aparelho sem WebGL 2, que só chega por endereço direto | o mesmo aviso, com "Ver o site em texto": o escritório também não abriria |
| Movimento reduzido no aparelho | sem voo nem desenho: um carregamento igual ao inicial do site, com "Carregando a Rua da Aurora…" **[Dellanio]** |
| Voltar do navegador com o escritório ainda na memória | no computador, o escritório aparece na hora, sem ficar preso no escuro; no celular a memória dele é liberada na saída e ele carrega de novo |
| Leitor de tela e teclado | o aviso de carregamento é anunciado; os botões recebem foco na ordem |

## 4. Caminhos considerados

**A transição**

| Caminho | A favor | Contra |
|---|---|---|
| **O amanhecer** (escolhido **[Dellanio]**) | o progresso é de verdade; combina com o nome da rua e com o traço do carregamento inicial | pede uma imagem e um desenho a mais |
| A travessia do rio, com as imagens da janela | começa na hora, quase sem peso | a imagem da janela é mais enfeitada que a rua: a chegada decepciona |
| Uma porta se abrindo | esconde bem | era só exemplo do conceito, não o efeito desejado |
| O carregamento inicial do site | pronto e simples | não entretém; fica para movimento reduzido |

**Onde a rua mora**

| Caminho | A favor | Contra |
|---|---|---|
| **Página separada** (escolhido **[proposta]**) | o escritório não corre risco; no celular a memória dele é liberada; endereço próprio e voltar do navegador funcionam sozinhos | na volta o escritório se prepara de novo |
| Mesma página, a rua carregada por cima | volta instantânea | duas cenas na memória; exige separar as peças internas que os dois lados mudam, mexendo no escritório inteiro |
| Mesma página, a rua dentro de um quadro (`iframe`) | isola as peças | duas cenas na memória; teclado, voltar e tela cheia ficam frágeis no celular |

O desenho é uma imagem leve e uma lista de traços, tirados dos modelos das casas pela mesma câmera da vista de chegada:
por isso ele encaixa na cena 3D em qualquer tela. Não é 3D ao vivo. **[proposta]**

## 5. Regras

- **Peso do site principal:** a primeira visita ao escritório cresce no máximo 10 KB, e não pede nenhum arquivo da rua
  nem da transição.
- **Peso da rua:** até 12 MB no computador e 6 MB no celular, com a transição. O desenho pesa até 150 KB e
  chega antes do resto.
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
- **O escritório e o boteco não mudam** em nada além do cristal na janela e do item no menu.
- **three.js 0.169 e nenhuma biblioteca nova.** Nada em `deploy/`.
- **Esta etapa precisa mexer** no que a anterior proibia: `src/scene/` (cristal e voo até a janela), `src/App.jsx`,
  `src/Hud.jsx`, `content/site.json`, `index.html`, `vite.config.js` (a rua passa a entrar em `dist/`) e `seo.js`, que
  hoje escreve o currículo em toda página gerada e não pode fazer isso na rua.

## 6. Fora desta entrega

- A caminhada **em linha pela calçada** **[Dellanio]**, os quatro painéis e a travessia do rio: vêm depois, como no
  desenho aprovado.
- Tratar falhas de carregamento do próprio escritório, que hoje não existe.
- Som na transição e entrada pelo boteco.
- Baixar a qualidade sozinha durante o passeio: depende do teste de fluidez no computador do Dellanio.
- Publicar, juntar branches ou mexer na main: só a pedido.

## 7. Ordem

1. **A transição sozinha**, com um carregamento de mentira, numa página à parte que ele abre no computador e no celular.
   **Para e mostra; segue só com o sim do Dellanio.**
2. A transição ligada ao carregamento de verdade na rua, com as falhas, os idiomas, os créditos e a versão de celular.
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

- Como contar o progresso (por bytes ou por arquivos) e quanto dele cabe ao preparo da cena.
- O enquadramento da câmera na janela, o ícone do menu e a posição exata do cristal, no estilo que o site já tem.
- O desenho dos botões e da lista de créditos.
