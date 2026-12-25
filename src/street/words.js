// What the street says, in the site's two languages.
export const WORDS = {
  pt: {
    title: 'Rua da Aurora · Dellanio Alencar',
    dawning: (p) => `Amanhecendo na Rua da Aurora… ${p}%`, loading: (p) => `Carregando a Rua da Aurora… ${p}%`,
    back: 'Voltar ao escritório', again: 'Tentar de novo', text: 'Ver o site em texto',
    failed: 'A rua não carregou por completo.', offline: 'Parece que a internet caiu no caminho.',
    unable: 'Este aparelho não consegue mostrar cenas 3D.',
    look: 'De onde olhar', views: { margem: 'Da outra margem', frente: 'De frente', longo: 'Ao longo da rua' },
    credits: 'Créditos', close: 'Fechar',
    photos: 'As casas foram modeladas a partir destas fotos, usadas só para medir e comparar. Nenhum pedaço delas aparece na cena.',
    city: ['A posição e a altura dos prédios do fundo e a largura das casas vêm da base', 'Edificações 3D', 'da Prefeitura do Recife, licença', 'ODbL'],
  },
  en: {
    title: 'Aurora Street · Dellanio Alencar',
    dawning: (p) => `Dawn is breaking on Aurora Street… ${p}%`, loading: (p) => `Loading Aurora Street… ${p}%`,
    back: 'Back to the office', again: 'Try again', text: 'Read the site as text',
    failed: 'The street did not load completely.', offline: 'It looks like the connection dropped.',
    unable: 'This device cannot show 3D scenes.',
    look: 'Where to look from', views: { margem: 'From across the river', frente: 'Up close', longo: 'Along the street' },
    credits: 'Credits', close: 'Close',
    photos: 'The houses were modelled after these photographs, used only to measure and compare. No part of them appears in the scene.',
    city: ['The position and height of the buildings behind and the width of the houses come from', 'Edificações 3D', 'by the City of Recife, licensed under', 'ODbL'],
  },
}
