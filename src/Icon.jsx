import React from 'react'

// Line icons of the interface, on a 24-unit grid. Places in the rooms use their section's id.
const PATHS = {
  curriculo: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12.5h6M9 16.5h6',
  portfolio: 'M4 4.5h7v6H4zM13.5 4.5H20v9h-6.5zM4 13.5h7v6H4zM13.5 16.5H20v3h-6.5z',
  sobre: 'M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.7-3.7 3.7-5.8 7.5-5.8s6.8 2.1 7.5 5.8',
  templates: 'M4 4.5h16v15H4zM4 9.5h16M10 9.5v10',
  games: 'M7.5 8h9a4.5 4.5 0 0 1 4.4 5.5l-.6 2.9a2.2 2.2 0 0 1-3.9 1L14.7 15.5H9.3l-1.7 1.9a2.2 2.2 0 0 1-3.9-1l-.6-2.9A4.5 4.5 0 0 1 7.5 8zM8 10.2v3M6.5 11.7h3M15 12.8h.01M17.2 10.7h.01',
  contato: 'M4 5h16v11.5H11L6.5 20v-3.5H4zM8 9.3h8M8 12.5h5',
  aurora: 'M3 20.5h18M4.5 20.5V9.5h5.2v11M9.7 20.5v-14l3-2.7 3 2.7v14M15.7 20.5V9.5h3.8v11M7.1 12.5v2M12.7 9.5v2M12.7 14.5v2M17.6 12.5v2',
  cardapio: 'M6 3v5.5a2.5 2.5 0 0 0 5 0V3M8.5 3v18M17.5 13V3.2c-2.3 1-3.5 3.6-3.5 6.6 0 2 1.2 3.2 3.5 3.2zM17.5 13v8',
  sinuca: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 11.8a1.9 1.9 0 1 0 0-3.8 1.9 1.9 0 0 0 0 3.8zM12 16.3a2.25 2.25 0 1 0 0-4.5 2.25 2.25 0 0 0 0 4.5z',
  tv: 'M3.5 8h17v11.5h-17zM8 3.5 12 8l4-4.5M6.5 11h8v5.5h-8zM17.6 12h.01M17.6 15.3h.01',
  fliperama: 'M12 8.5a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4zM12 8.5V14M4 14h16v6H4zM16.5 17h.01',
  mesa: 'M7 3v18M7 5.5h9M7 9h9M16 3v10M7 13h12v8',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4',
  mug: 'M5.5 8.5h9.5V20.5H5.5zM15 11h2.3a1.7 1.7 0 0 1 1.7 1.7v3.6a1.7 1.7 0 0 1-1.7 1.7H15M8.7 12v5M11.8 12v5M5.5 8.5c-1.7-2 0-4.3 2-3.7.8-2 3.7-2.2 4.7-.4 2.3-.8 4.3 1.6 2.8 4.1',
  radio: 'M3.5 8.5h17v11h-17zM7 8.5 17 4M8.5 16.7a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4zM14.5 12h3M14.5 15.5h3',
  muted: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.7l4.5 4.6M20.5 9.7 16 14.3',
  text: 'M4.5 6h15M4.5 10h15M4.5 14h15M4.5 18h9',
  close: 'M6 6l12 12M18 6 6 18',
  out: 'M8 7h9v9M17 7 7 17',
  chat: 'M4 5h16v11.5H11L6.5 20v-3.5H4z',
  down: 'm6.5 9.5 5.5 5.5 5.5-5.5',
  bot: 'M5 8.5h14v10.5H5zM12 8.5V5M12 5h.01M9.3 13h.01M14.7 13h.01M9.5 16h5M2.8 12v3.5M21.2 12v3.5',
}

export const Icon = ({ name }) => PATHS[name] ? (
  <svg className="icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
) : null
