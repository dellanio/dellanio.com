# Rua da Aurora: céu, árvores e o ginásio

**Pedido [Dellanio, 25/12/2026]:** "percebi que faltou ginásio, não achei o prédio dele. E também precisamos aperfeiçoar a
nuvem e as árvores que estão ainda com qualidade baixa."

**Especificação:** `docs/superpowers/specs/2026-12-24-rua-da-aurora-design.md`

## Limites

- three.js 0.169, nenhuma biblioteca nova no site. Fotos só para consulta, nunca em textura nem no git.
- Celular: até 6 MB para a rua abrir. O que passar disso só é baixado quando pedido.
- As 12 casas, a câmera de chegada e o desenho da espera não mudam.
- Os textos dos painéis já foram aprovados: nenhuma palavra muda.

## 1. Céu

- [x] `bake/sky.py` calcula só o ar do amanhecer; `bake/nuvens.py` põe as nuvens nele, raio por raio, sem removedor de ruído.
- [x] Imagem em volta toda de 8192 × 2048 (antes, 3072 × 768) e outra, mais fina, da vista da outra margem.
- [x] Cópias pela metade para o celular.

## 2. Árvores

- [x] Tronco, galhos que se dividem e copa em gomos; folhas em cartões recortados (`trees.js`, `maps/leaves.webp`).
- [x] Sombra suave no chão ao pé de cada uma.
- [x] Menos triângulos que antes em todas as vistas medidas.

## 3. Ginásio Pernambucano

- O prédio fica uns 300 m ao norte das casas, depois da ponte. Vai para o **lugar verdadeiro**, e não para perto das casas.
- O botão "O ginásio" escurece a tela por um instante e abre em frente a ele, com o painel de sempre. Dali se volta às casas.
- O modelo é baixado só depois que a rua abriu, para não pesar na chegada.
- Medido e modelado como as casas, a partir de fotos livres, e conferido por `bake/confere.py`.
- **Sem fotos boas, não se modela:** a etapa para e o Dellanio decide. Nada de prédio inventado com o nome do ginásio.

**Onde parou (25/12/2026):** só uma foto livre chegou, "2022-07-03 - Ginásio Pernambucano - Assembléia Legislativa de
Pernambuco na Rua da Aurora, Recife (PE)", de LeonaardoG (CC BY-SA 4.0). Ela mostra a Assembleia, azul-clara e de cúpula, e
a ponta sul do ginásio: parede vermelha, pilastras e molduras brancas, dois andares de janelas em arco com bandeira em leque
e uma grega na platibanda. Faltam a entrada, o corpo central e a largura da fachada. O servidor da Wikimedia não aceita mais
pedidos automáticos sem contato; as outras fotos precisam ser baixadas por uma pessoa, no navegador.
