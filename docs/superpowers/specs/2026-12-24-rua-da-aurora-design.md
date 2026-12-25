# Rua da Aurora: a cena que se abre pela janela do escritório

Data: 24/12/2026. Situação: **aprovado pelo Dellanio em 24/12/2026**, junto com a paleta. Etapa 1 (amostra) mostrada em 24/12/2026; a etapa 2, as outras dez casas, começa em seguida.

As marcas dizem de onde vem cada decisão: **[Dellanio]** foi pedido ou escolhido por ele; **[proposta]** é minha e pode ser trocada.

## 1. Intenção

Ao clicar na janela com vista do Recife, o visitante vai para a rua onde ficam aqueles prédios, numa visão o mais realista possível, para conhecer a cidade. **[Dellanio]**

Leitura do porquê **[proposta]**: o site já conta quem é o Dellanio por meio de lugares (o escritório e o boteco). A rua conta de onde ele é.

**Deu certo se:** quem é do Recife reconhece a rua na hora; quem não é sai sabendo duas ou três coisas sobre a cidade; e ninguém percebe o escritório mais lento.

**Deu errado se:** parecer maquete ou cartão-postal genérico, se contar história inventada, ou se pesar para quem só quer ver o currículo.

## 2. O que já se sabe

- **É a Rua da Aurora**, no trecho de 12 casas em frente ao Capibaribe, logo ao sul da Ponte Princesa Isabel. Fotos livres mostram a mesma fileira da janela. O código chama a vista de "Recife Antigo", que é outro bairro.
- **A janela olha da margem oposta.** O percurso natural da câmera é atravessar o rio, de cerca de 120 m.
- **As fachadas olham para o leste.** O sol dourado nelas é o do amanhecer; à tarde ficam na sombra. A luz da cena é a do nascer do sol, que também dá nome à rua. Da calçada, o visitante vê o sol nascer do outro lado do rio.
- **As fotos livres são quase todas da outra margem.** A melhor tem uns 30 a 37 pixels por metro de fachada: mostra bem janelas, frisos, frontões e cores, mas não a textura da parede nem os detalhes das portas do térreo.
- **A imagem da janela é uma versão embelezada da rua**: tem palmeiras em primeiro plano, a casa ao lado da vermelha é diferente da real, e a luz vem de trás das casas. Ela não encaixa ponto a ponto com a cena 3D.
- **A janela de hoje** são três imagens planas (céu, nuvens e casas) e não é clicável (`Window()` em `src/scene/Room.jsx`).

### As 12 casas, do sul para o norte

A largura e o ponto mais alto vêm da base "Edificações 3D" da Prefeitura (levantamento de 2013). A altura da fachada foi medida na melhor foto frontal, com erro de uns 0,5 m. Onde está "medir", ela ainda precisa ser tirada das fotos: **usar o ponto mais alto como fachada deixaria a casa alta demais.** As cores mudam conforme a pintura de cada época: **vale a de 2022**, a mais recente nas fotos livres. O código é o da tinta, medido na foto e corrigido pela moldura branca.

| Nº | Frente (m) | Ponto mais alto (m) | Fachada (m) | Aparência nas fotos |
|---|---|---|---|---|
| 1 | 8,2 | 12,8 | medir | pêssego `#D3A798` e branca, de esquina, linhas modernas |
| 2 | 7,7 | 19,1 | medir | reboco envelhecido `#B3ABA2`, três andares, três vãos por andar |
| 3 | 8,2 | 18,9 | medir | creme acinzentada `#C0C4B9`, quatro andares, frontão trabalhado no alto |
| 4 | 13,1 | 15,5 | medir | azul bem clara `#C0D9E0` com venezianas azul-escuras, três andares, cinco vãos |
| 5 | 20,3 | 14,2 | 10,3 até a cornija; o frontão chega ao topo | pedra-creme `#CCC7BA`, frontão triangular, madeira escura |
| 6 | 17,5 | 12,7 | 11 | **vermelha `#8F3A45`, sete janelas em arco** (a da janela do escritório) |
| 7 | 9,2 | 10,9 | 11 | azul `#7B9ABA`, três vãos |
| 8 | 7,6 | 11,1 | 11 | azulejo lilás `#B5B9C4`, três vãos |
| 9 | 9,7 | 13,0 | 11 | rosa `#C1A9AC`, quatro vãos, telha à vista |
| 10 | 8,1 | 18,4 | 15 | amarela `#D2BE6A`, três andares, telha à vista |
| 11 | 7,7 | 20,3 | 15 | menta `#C3D8B8`, três andares, telha à vista |
| 12 | 25,3 | 17,4 | 17,4 | azul-acinzentada `#A6BCC2`, linhas retas, quina arredondada |

A fileira tem cerca de 143 m, com as casas coladas umas nas outras. Das fachadas à margem são de 20 a 27 m, com a rua e a beira do rio.

**Na beira do rio não há calçada nem mureta.** Há o meio-fio, uma faixa estreita de terra e grama e a borda baixa do rio, manchada, com limo e furos de drenagem. Os postes são finos, com dois globos brancos, presos em blocos de concreto. Onde este documento diz "calçada", leia essa faixa: é por ela que o visitante anda.

**Imagens de referência:** paleta e oito imagens geradas por IA a partir das fotos livres, em `conceitos/rua-da-aurora/`. Servem só para consulta: não entram no site nem no repositório. Quando a imagem e a foto real discordarem, vale a foto.

## 3. O que o visitante vive

1. **No escritório**, a janela ganha o mesmo cristal dos outros objetos clicáveis, com o nome "Rua da Aurora" ("Aurora Street" em inglês). O menu de baixo ganha um item igual, para celular e teclado. **[proposta]**
2. **Ao clicar**, a câmera vai até a janela, a imagem se dissolve na cena 3D, e a câmera cruza o rio até a calçada, na altura dos olhos (1,65 m). A travessia dura uns 5 segundos e pode ser pulada com um clique. As casas ficam na mesma direção e em tamanho parecido, mas a troca é visível: a imagem da janela e a rua real são diferentes, e o sol muda de lado. **[proposta]**
3. **Na calçada**, amanhece: sol baixo nas fachadas, o rio brilhando do outro lado e copas das árvores balançando de leve. O visitante arrasta para olhar em volta. O reflexo das casas na água aparece durante a travessia; da calçada, a água reflete o céu e a outra margem.
4. **Para andar**, usa a roda do mouse, as setas ou dois botões na tela, no celular também. A caminhada segue uma linha pela calçada, da casa 1 à 11; não há como se perder nem atravessar paredes. O visitante fica entre 15 e 25 m das fachadas, distância que define o nível de detalhe. **[proposta]**
5. **Quatro cristais** abrem painéis curtos, iguais aos do escritório, em português e inglês (seção 4).
6. **Para voltar**, há o botão "← Voltar ao escritório", a tecla Esc e o botão voltar do navegador. Com um painel aberto, Esc fecha primeiro o painel.

```
   casas     1   2   3   4  [ 5 ] [ 6 ]  7   8   9  10  11  [ 12 ]
   rua       -----------------------------------------------------
   calçada   ◆A      ·    ◆B    você →    ·    ◆D       ◆C |fim      Ponte Princesa Isabel (uns 30 m adiante)
   ~~~~~~~~~~~~~~~~~~~~~~~~~ rio Capibaribe ~~~~~~~~~~~~~~~~~~~~~~~~~~~
   margem oposta: de onde a janela do escritório olha, e onde o sol nasce
```

Os quatro cristais ficam na calçada do rio.

## 4. Os painéis

Cada painel tem até 60 palavras por idioma. **Toda afirmação precisa de uma fonte confiável lida por inteiro (jornal, universidade ou órgão público), anotada junto do texto; só a Wikipédia não basta, e sem fonte não entra.** O Dellanio aprova os textos antes da publicação: **aprovou os cinco em 25/12/2026**; mudança neles pede novo sim. Os textos e as fontes ficam em `content/rua.json`; o que segue é o que a pesquisa de 25/12/2026 mostrou.

| Ponto | Assunto | O que as fontes dizem |
|---|---|---|
| A | O nome | A rua é voltada para o leste e a primeira a receber o sol (Lúcia Gaspar, da Fundação Joaquim Nabuco, na revista Algomais). O terreno alagado foi aforado em **1820**, e não em 1806: a dissertação de Milena Silva (UFPE, 2020) mostra que a data de 1806, repetida até no processo de tombamento, não bate com a planta de 1821, em que a rua ainda não existe |
| B | O palacete, **casa 5** | Presente dos comerciantes ao futuro Conde da Boa Vista, que morou nele de 1843 a 1870; depois, Senado do Estado e Secretaria de Segurança Pública. O trecho é tombado pelo estado desde 1985 (decreto 10.714) (Silva, 2020) |
| C | O Ginásio Pernambucano | Fundado em 1825, na rua desde 1866, tombado pelo Iphan em 1984; estudaram nele Clarice Lispector, Ariano Suassuna e Celso Furtado (Diario de Pernambuco, 10/03/2025; Silva, 2020) |
| E | O Palácio Joaquim Nabuco | Projeto do engenheiro José Tibúrcio Pereira de Magalhães (Alepe, 01/07/2026); inaugurado em 1º de março de 1875 e sede do Legislativo até 2017 (Diario de Pernambuco, 02/12/2026); era azul e voltou ao amarelo original no restauro (Movimento Econômico, 26/11/2024; Alepe, 10/12/2026); reaberto como museu em 09/12/2026. O nº é 631 |
| D | A ponte ao lado | A primeira, de ferro, é da década de 1860 (as fontes divergem entre 1863 e 1864) e levava água encanada. Chamava-se Santa Isabel; "Princesa Isabel" aparece nos jornais a partir de 1930. A atual é da década de 1940 (Diario de Pernambuco, 31/12/2024) |

**Que casa é qual.** A lista do tombamento para o trecho entre as ruas do Riachuelo e Princesa Isabel tem as mesmas 12 posições da cena: a construção nova da esquina, de 1996 (casa 1); os números 371, 379 e 387 (2 a 4); o 415, da Secretaria de Segurança Pública (5); 425, 439, 447, 457, 463 e 469 (6 a 11); e o prédio da esquina com a Princesa Isabel, antiga sede da Celpe (12).

**Sem o DOPS [Dellanio, 25/12/2026].** O prédio da Polícia Civil ligado à memória da ditadura é a **casa 5**, o palacete, e não a 12, como este documento dizia. Um trabalho de Jornalismo da UFPE (Lima e Bahé, 2025) diz que ali funcionou o Departamento de Ordem Política e Social. O painel B conta só até a Secretaria de Segurança Pública: ele preferiu não tratar do tema.

## 5. Fora desta entrega

- Rua à noite, chuva, som ambiente, pessoas e carros em movimento.
- Entrar nos prédios, atravessar a rua ou ir além do trecho. **Exceção [Dellanio, 25/12/2026]:** o Ginásio Pernambucano e o Palácio Joaquim Nabuco, uns 300 m adiante, a que se chega pelo painel C.
- Entrada pelo boteco: à noite a janela não existe na cena.
- Trocar a imagem da janela do escritório.

Edifícios altos ao fundo, a outra margem e as pontes aparecem só como volumes simples, à distância. **Mudou em 25/12/2026 [Dellanio]:** dez prédios que as fotos mostram foram modelados (ver `2026-12-25-rua-da-aurora-predios-do-fundo-design.md`). A cabeceira da Ponte Princesa Isabel, mais próxima, ganha também guarda-corpo e postes.

## 6. Caminhos considerados

| Caminho | A favor | Contra |
|---|---|---|
| Gravar a rua e reconstruir em 3D | o mais real | exige ir ao local e atualizar o three.js |
| Fotos 360° no local | real e leve | exige ir ao local; não se caminha |
| **Modelar com fotos livres** (escolhido) **[Dellanio]** | não depende de ir ao local; combina com o site; leve | fica no nível do escritório, não no de uma foto |

Dentro do escolhido, duas formas:

- **Colar as fotos em caixas:** rápido, mas borrado e chapado de perto, e com sombras de outra hora do dia.
- **Modelar cada fachada, com relevo de verdade (escolhida) [proposta]:** portas, janelas, sacadas, frisos e telhados são geometria, com materiais próprios de reboco, madeira, ferro e telha. As fotos servem de referência de forma, proporção e cor.

## 7. Regras

### Fotos e dados
- Fotos **CC BY-SA**: só para consulta. Nenhum pedaço delas entra em textura.
- Fotos **CC0, domínio público ou CC BY**: podem entrar em textura, se ajudar, com crédito.
- Nada do Google (Street View, Maps, Places) nem de foto sem licença declarada.
- Um link "Créditos" na cena lista as fotos usadas (autor, licença, endereço) e a Prefeitura do Recife (ODbL). Se a base de medidas for publicada, ela segue a ODbL.
- Sem pessoas, placas de carro ou marcas comerciais reconhecíveis.
- **As casas 1 a 4 têm fotos piores** que as demais, então terão mais partes deduzidas. Antes de modelá-las, procurar mais fotos livres.
- O que for deduzido, como as portas do térreo, fica anotado num arquivo do projeto. A cena não é apresentada como registro exato.

Referências principais, na Wikimedia Commons:

| Foto | Licença | Serve para |
|---|---|---|
| [Rua da Aurora seen across the Capibaribe River](https://commons.wikimedia.org/wiki/File:Rua_da_Aurora_seen_across_the_Capibaribe_River,_Recife.jpg), Wilfredo Rodríguez | CC BY-SA 4.0 | detalhes das casas 5 a 12 |
| [RuaAuroraRecife-CCBY](https://commons.wikimedia.org/wiki/File:RuaAuroraRecife-CCBY.jpg), Pernambucanidade | CC BY 2.0 | a fileira inteira, de frente |
| [2015-06-15 Rua da Aurora](https://commons.wikimedia.org/wiki/File:2015-06-15_Rua_da_Aurora,_Recife_-_Pernambuco.jpg), Guilherme Jófili | CC BY 2.0 | luz do amanhecer e reflexo |
| [(10) Rua da Aurora](https://commons.wikimedia.org/wiki/File:%2810%29_Rua_da_Aurora.jpg), Osvaldo Barreto | CC BY-SA 2.0 | casas 1 a 5, em baixa resolução |
| [Rua da Aurora com rio Capibaribe](https://commons.wikimedia.org/wiki/File:Rua_da_Aurora_com_rio_Capibaribe1x.jpg), Hansfotos | CC BY-SA 4.0 | a fileira vista de lado |

### Site
- **O escritório e o boteco não mudam**, fora o cristal na janela e o item do menu.
- **Nada da rua é baixado antes** de o visitante clicar, ou de passar o mouse na janela ou no item do menu. Com economia de dados ligada, só no clique.
- **Peso [proposta]:** até 12 MB no computador e 6 MB no celular, contados na primeira visita à rua.
- **Fluidez [proposta]:** 60 quadros por segundo na RTX 3060 e 30 na placa integrada e no celular, nos três níveis de qualidade que o site já tem (`low`, `medium`, `high`). A placa integrada de referência é a AMD do notebook do projeto; o celular de referência é o do Dellanio, num teste feito por ele. Hoje o site baixa a qualidade abaixo de 57 quadros; na rua, esse limite precisa ser próprio. Escritório e rua nunca são desenhados juntos, fora a passagem pela janela.
- **Tudo hospedado no próprio site**, sem serviço externo nem mudança na segurança do servidor. Mantém o three.js 0.169 e não acrescenta bibliotecas.
- **Enquanto carrega**, a câmera espera na janela, com aviso e opção de desistir. Se falhar, uma mensagem curta explica e o visitante continua no escritório.
- **Na rua, a troca automática das 18h fica suspensa.** Quem entrou pelo escritório volta a tê-la no retorno. O botão Escritório/Boteco some durante o passeio.
- **Endereço direto:** `?lugar=aurora` abre na calçada, sem a travessia, e serve para compartilhar. A volta leva sempre ao escritório, mesmo à noite, e conta como escolha do visitante; o rádio do boteco não toca.
- **Movimento reduzido** no aparelho: a travessia vira uma transição simples, e as árvores ficam paradas.
- **Modo texto:** os quatro painéis e os créditos também aparecem lá.

## 8. Etapas

1. **Amostra.** Casas 5 e 6, com calçada, rio e luz do amanhecer, numa página de teste local. O Dellanio vê imagens da outra margem, da calçada olhando de frente e da calçada olhando ao longo da rua. **As outras dez casas só começam depois do sim dele.**
2. **A fileira.** As 12 casas, a outra margem, as pontes, as árvores e os postes.
3. **O passeio.** Clique na janela, travessia, caminhada, painéis, créditos, volta, menu e endereço direto.
4. **Conferência.** Computador, placa integrada e celular; português e inglês; escritório e boteco comparados com os de antes.

Publicar é um passo à parte, só a pedido.

## 9. Fica com quem constrói

- Como a rua convive com os dois ambientes no código (`App.jsx`, `Experience.jsx` e `objects/index.jsx` hoje conhecem só `day` e `night`; a câmera enxerga até 60 m, pouco para esta cena).
- Ferramenta de modelagem, técnica do reflexo na água, das árvores e da luz pré-calculada.
- Velocidade da caminhada, posição exata dos cristais e desenho dos botões, no estilo que o site já tem.
