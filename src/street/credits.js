// The photographs the houses were measured on, as listed in NOTAS.md.
const CC = 'https://creativecommons.org/'
const LICENCES = {
  'CC BY-SA 4.0': `${CC}licenses/by-sa/4.0/`, 'CC BY-SA 2.0': `${CC}licenses/by-sa/2.0/`,
  'CC BY 2.0': `${CC}licenses/by/2.0/`, 'CC BY 2.5': `${CC}licenses/by/2.5/`, CC0: `${CC}publicdomain/zero/1.0/`,
}
const photo = (title, file, author, licence) => ({ title, href: `https://commons.wikimedia.org/wiki/File:${file}`, author, licence, terms: LICENCES[licence] })

export const PHOTOS = [
  photo('Rua da Aurora seen across the Capibaribe River, Recife', 'Rua_da_Aurora_seen_across_the_Capibaribe_River,_Recife.jpg', 'Wilfredo Rodríguez (Wilfredor)', 'CC BY-SA 4.0'),
  photo('Teatro de Santa Isabel - Rua da Aurora, Recife - PE', '%22Teatro_de_Santa_Isabel_-_Rua_da_Aurora,_Recife_-_PE%22.jpg', 'Leonaardog', 'CC0'),
  photo('(10) Rua da Aurora', '%2810%29_Rua_da_Aurora.jpg', 'Osvaldo Barreto', 'CC BY-SA 2.0'),
  photo('Rua da Aurora com rio Capibaribe1x', 'Rua_da_Aurora_com_rio_Capibaribe1x.jpg', 'Hansfotos', 'CC BY-SA 4.0'),
  photo('RuaAuroraRecife-CCBY', 'RuaAuroraRecife-CCBY.jpg', 'Pernambucanidade', 'CC BY 2.0'),
  photo('2015-06-15 Rua da Aurora, Recife - Pernambuco', '2015-06-15_Rua_da_Aurora,_Recife_-_Pernambuco.jpg', 'guilherme jofili', 'CC BY 2.0'),
  photo('Rua da Aurora (2)', 'Rua_da_Aurora_(2).jpg', 'guilherme jofili', 'CC BY 2.0'),
  photo('Ruadaurora', 'Ruadaurora.jpg', 'Paulo Camelo', 'CC BY 2.5'),
  photo('2022-07-03 - Ginásio Pernambucano - Assembléia Legislativa de Pernambuco', '2022-07-03_-_Gin%C3%A1sio_Pernambucano_-_Assembl%C3%A9ia_Legislativa_de_Pernambuco_na_Rua_da_Aurora,_Recife_(PE).jpg', 'LeonaardoG', 'CC BY-SA 4.0'),
  photo('Ginásio Pernambucano', 'Gin%C3%A1sio_Pernambucano.jpg', null, 'CC BY-SA 4.0'),
  photo('AuRora', 'AuRora.jpg', null, 'CC BY-SA 4.0'),
]
export const CITY = { data: 'https://dados.recife.pe.gov.br/dataset/area-urbana', terms: 'https://opendatacommons.org/licenses/odbl/1-0/' }
