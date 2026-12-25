# Rua da Aurora: os prédios do fundo

**Pedido [Dellanio, 25/12/2026]:** "precisamos dar mais realismo aos prédios que ficam atrás também, pois eles estão destoando da
qualidade gráfica dos prédios principais". **Aprovado no mesmo dia, "sem o abandonado".**

## O que estava errado

Os prédios do fundo eram caixas do mapa da Prefeitura com janelas desenhadas e cor sorteada. As fotos que a cena já usa
mostram dez deles, e nenhum se parecia com o que estava lá.

## Caminhos

| Caminho | Troca |
|---|---|
| Só melhorar o desenho das janelas | leve, mas todos continuariam inventados |
| **Modelar os dez que as fotos mostram e melhorar o desenho dos outros** (escolhido) | mais trabalho; o que se vê de perto passa a ser real |
| Modelar todos | não há foto da maioria: seria inventar, e pesaria no celular |

## Regras

- Vale a foto. O que ela não mostra fica simples e vai para `NOTAS.md`. Sem letreiros, antenas de telefonia nem pichação.
- O prédio abandonado atrás do frontão do ginásio não entra. No lugar dele fica o céu.
- A rua abre com até 6 MB no celular. O que fica ao norte só é baixado com o ginásio.
- As cores já sorteadas dos outros prédios não mudam.
- O fundo fica mais apagado pela distância e não compete com as casas, o palácio e o ginásio.

## Os dez, com as medidas

Fotos 201 e 5 (atrás das casas); 301, 302 e 303 (ao norte). A posição da câmera da foto 201 foi resolvida contra o mapa, com
erro de até 0,5 m; o Caeté, cruzando a 301 com a 303. `x` e `z` são os eixos da cena.

| Nome | Bloco do mapa | Lugar e altura | O que a foto mostra |
|---|---|---|---|
| `laje` | 61 | quina em (−81; −76), 51 m para trás, 35 m | pilastras claras a cada 6 m, com duas janelas entre elas, aparelhos de ar |
| `faixas` | 66 | x −86 a −73, z −179, 47 m | frente cega, escura de mofo; no lado norte, filetes brancos entre janelas |
| `torre` | 63 e 73 | x −92 a −67, z −228, 71 m | ocre; varandas verdes recuadas no meio, 2 janelas à esquerda e 3 à direita; andares de 2,83 m |
| `meio` | 15 | x 9,9 a 19, z −115, 24 m | rosa; três vãos largos entre pilastras |
| `amarelo` | 16 | x 71 a 96, z −66, 37,5 m | amarelo-claro remendado; pilastra laranja; andares de 2,72 m |
| `caete` | não está | canto norte do fundo em (167,6; −68,6), de lado para o rio, 64 m | peitoris de concreto salientes, fitas de janelas, faixa cega clara na ponta; andares de 3,09 m |
| `rosa` | 21 | x 240 a 247,4, z −56, 25,5 m | cinza, com recuo rosa na frente e faixas rosa no lado |
| `bege` | 23 | x 308,8 a 318,8, z −54, 33 m | frente cega; volume mais largo atrás, com cobogós; caixa d'água que abre para cima, até 36,7 m |
| `branco` | não está | x 321 a 333, z −58, 24 a 27 m | claro, com fitas de janelas; andar de cima recuado e manchado |
| `cinza` | 20 | x 204 a 221, z −60, 27 m | parede cega roxo-acinzentada, caixas vermelha e verde no telhado |

## Como

1. **Janelas com profundidade, sem peso** (`shading.js`, `materials.js`): o vão recuado, a sombra do sol dentro dele, cortinas,
   caixilhos e vidros que refletem o céu são calculados na superfície. Vale para todos os prédios do fundo.
2. **Volumes de verdade** (`bake/fundo.py`): o que muda a silhueta ou faz sombra. Os cinco de trás das casas vão em
   `vizinhas.glb`; os cinco do norte, em `fundo.glb`, que vem com o ginásio.
3. **Conferência:** medidas em `confere.py`, vistas ao lado das fotos, peso do celular e custo por quadro.
