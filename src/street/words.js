// What the street says, in the site's two languages.
export const WORDS = {
  pt: {
    title: 'Rua da Aurora · Dellanio Alencar',
    dawning: (p) => `Amanhecendo na Rua da Aurora… ${p}%`, loading: (p) => `Carregando a Rua da Aurora… ${p}%`,
    back: 'Voltar ao escritório', again: 'Tentar de novo', text: 'Ver o site em texto',
    failed: 'A rua não carregou por completo.', offline: 'Parece que a internet caiu no caminho.',
    unable: 'Este aparelho não consegue mostrar cenas 3D.',
    move: 'Passeio', cross: 'Atravessar o rio', across: 'Outra margem', home: 'Voltar às casas', left: 'Andar para a esquerda', right: 'Andar para a direita',
    hint: 'Segure uma seta para andar. Arraste para olhar em volta.',
    credits: 'Créditos', close: 'Fechar', sources: 'Fontes: ',
    photos: 'As casas foram modeladas a partir destas fotos, usadas só para medir e comparar. Nenhum pedaço delas aparece na cena.',
    city: ['A posição e a altura dos prédios do fundo e a largura das casas vêm da base', 'Edificações 3D', 'da Prefeitura do Recife, licença', 'ODbL'],
  },
  en: {
    title: 'Aurora Street · Dellanio Alencar',
    dawning: (p) => `Dawn is breaking on Aurora Street… ${p}%`, loading: (p) => `Loading Aurora Street… ${p}%`,
    back: 'Back to the office', again: 'Try again', text: 'Read the site as text',
    failed: 'The street did not load completely.', offline: 'It looks like the connection dropped.',
    unable: 'This device cannot show 3D scenes.',
    move: 'Walk', cross: 'Cross the river', across: 'Other bank', home: 'Back to the houses', left: 'Walk left', right: 'Walk right',
    hint: 'Hold an arrow to walk. Drag to look around.',
    credits: 'Credits', close: 'Close', sources: 'Sources: ',
    photos: 'The houses were modelled after these photographs, used only to measure and compare. No part of them appears in the scene.',
    city: ['The position and height of the buildings behind and the width of the houses come from', 'Edificações 3D', 'by the City of Recife, licensed under', 'ODbL'],
  },
}
