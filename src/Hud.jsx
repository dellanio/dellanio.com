import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { CONTENT, LINKS, NAV, UI } from './content'
import { useLang } from './i18n'
import { useRadio, toggleRadio, setRadioVolume } from './radio'
import { Icon } from './Icon'

// Phones, upright or on their side: must match the narrow bar in styles.css.
const narrow = matchMedia('(max-width: 640px), (max-height: 480px) and (max-width: 940px)')
const onNarrow = (tell) => (narrow.addEventListener('change', tell), () => narrow.removeEventListener('change', tell))
const useNarrow = () => useSyncExternalStore(onNarrow, () => narrow.matches)

// The places of the room. On a phone the ones `under` another wait in a small
// menu that opens upwards from it.
function Nav({ items, selected, onSelect }) {
  const small = useNarrow()
  const [open, setOpen] = useState(null)
  const bar = useRef()
  useEffect(() => setOpen(null), [small, items, selected])
  useEffect(() => {
    if (!open) return
    const away = (e) => { if (!bar.current.contains(e.target)) setOpen(null) }
    const key = (e) => {
      if (e.key !== 'Escape') return
      e.stopPropagation() // closes the menu, not the panel behind it
      setOpen(null)
      bar.current.querySelector('[aria-expanded]').focus()
    }
    addEventListener('pointerdown', away, true)
    addEventListener('keydown', key, true)
    return () => {
      removeEventListener('pointerdown', away, true)
      removeEventListener('keydown', key, true)
    }
  }, [open])
  const place = (item) => (
    <button key={item.id} className={selected === item.id ? 'active' : ''} aria-pressed={selected === item.id} onClick={() => { setOpen(null); onSelect(selected === item.id ? null : item.id) }}>
      <Icon name={item.id} />
      {item.short ? <><span className="long">{item.label}</span><span className="short">{item.short}</span></> : item.label}
    </button>
  )
  return (
    <nav className="nav" ref={bar}>
      {items.filter((item) => !small || !item.under).map((item) => {
        const group = small ? [item, ...items.filter((other) => other.under === item.id)] : [item]
        if (group.length === 1) return place(item)
        return (
          <div className="nav-group" key={item.id}>
            {open === item.id && <div className="nav-menu" id={`nav-${item.id}`}>{group.map(place)}</div>}
            <button
              className={group.some((one) => one.id === selected) ? 'active' : ''}
              aria-expanded={open === item.id}
              aria-controls={`nav-${item.id}`}
              onClick={() => setOpen(open === item.id ? null : item.id)}
            >
              <Icon name={item.id} />
              <span className="nav-more">{item.label}<Icon name="down" /></span>
            </button>
          </div>
        )
      })}
    </nav>
  )
}

export function Hud({ mode, waiting, selected, onSelect, onToggle, onPrepareSwitch }) {
  // the pool table opens the game instead of a text panel
  const lang = useLang()
  const ui = UI[lang]
  const panel = selected && selected !== 'sinuca' && selected !== 'fliperama' && CONTENT[lang][selected]
  return (
    <div className={`hud ${mode}`}>
      <div className="brand">dellanio<i>.</i>com</div>

      <a className="text-mode-link" href="#texto">
        <Icon name="text" />
        {ui.textMode}
      </a>

      {mode === 'night' && <RadioControl ui={ui.radio} />}

      <button className={waiting ? 'toggle waiting' : 'toggle'} aria-busy={waiting} onPointerEnter={onPrepareSwitch} onFocus={onPrepareSwitch} onClick={onToggle} aria-label={ui.toggle}>
        <span className={mode === 'day' ? 'on' : ''}><Icon name="sun" />{ui.office}</span>
        <span className={mode === 'night' ? 'on' : ''}><Icon name="mug" />{ui.bar}</span>
      </button>

      <Nav items={NAV[lang][mode]} selected={selected} onSelect={onSelect} />

      {panel && (
        <aside className="panel" key={`${selected}-${lang}`} aria-label={panel.title}>
          <header className="panel-head">
            <p className="kicker">{panel.kicker}</p>
            <h2>{panel.title}</h2>
            <button className="close" onClick={() => onSelect(null)} aria-label={ui.close}>
              <Icon name="close" />
            </button>
          </header>
          <div className="panel-body">
            {panel.intro ? (
              <>
                <div className="panel-intro">
                  <Blocks body={panel.intro} />
                </div>
                <div className="panel-actions">
                  <button className="panel-button" onClick={() => onSelect('contato')}>
                    <Icon name="chat" />
                    {ui.contactCta}
                  </button>
                  <a className="panel-button secondary" href={LINKS[lang].linkedin.href} target="_blank" rel="noreferrer">
                    LinkedIn
                    <Icon name="out" />
                  </a>
                </div>
                <details className="panel-more">
                  <summary>{ui.fullResume}<Icon name="down" /></summary>
                  <Blocks body={panel.body} />
                </details>
              </>
            ) : (
              <Blocks body={panel.body} />
            )}
          </div>
        </aside>
      )}
    </div>
  )
}

// "Name — what it is" and "Title · sep. 2026" become a title and a quieter second part.
function parts(text) {
  const dated = text.match(/^(.+) · ([^·]*\d{4})$/)
  if (dated) return [dated[1], dated[2]]
  const i = text.indexOf(' — ')
  return i > 0 ? [text.slice(0, i), text.slice(i + 3)] : [text]
}

// A panel's text: paragraphs, short titles, link buttons, rows of links and lists.
function Blocks({ body }) {
  return body.map((block, i) => {
    if (typeof block === 'string') return block.length < 90 && !/[.:!?]$/.test(block) ? <h3 key={i}>{block}</h3> : <p key={i}>{block}</p>
    if (block.button) {
      return (
        <a key={i} className="panel-button" href={block.button.href} target="_blank" rel="noreferrer">
          {block.button.text}
          <Icon name="out" />
        </a>
      )
    }
    const priced = block.every((li) => typeof li === 'string' && li.length < 60 && li.includes(' — '))
    return (
      <ul key={i} className={priced ? 'prices' : typeof block[0] === 'string' ? undefined : 'rows'}>
        {block.map((li, j) => {
          const [title, more] = parts(typeof li === 'string' ? li : li.text)
          if (priced) return <li key={j}><span>{title}</span><i /><b>{more}</b></li>
          if (typeof li === 'string') return <li key={j}>{li}</li>
          return (
            <li key={j}>
              <a href={li.href} target="_blank" rel="noreferrer">
                <span>
                  <strong>{title}</strong>
                  {more && <small>{more}</small>}
                </span>
                <Icon name="out" />
              </a>
            </li>
          )
        })}
      </ul>
    )
  })
}

// The boteco radio: on/off and volume, top left while in the boteco.
function RadioControl({ ui }) {
  const { status, volume } = useRadio()
  const on = status === 'playing' || status === 'loading'
  return (
    <div className={`radio ${status}`} role="group" aria-label={ui.label}>
      <button className="radio-power" onClick={toggleRadio} aria-pressed={on} aria-label={on ? ui.on : ui.off} title={on ? ui.on : ui.off}>
        <Icon name={on ? 'radio' : 'muted'} />
      </button>
      <span className="radio-info">
        <strong>Fay Só Forró</strong>
        <small aria-live="polite">{ui.status[status]}</small>
      </span>
      <input
        className="radio-volume"
        type="range"
        min="0"
        max="1"
        step="0.05"
        value={volume}
        style={{ '--level': `${volume * 100}%` }}
        onChange={(e) => setRadioVolume(Number(e.target.value))}
        aria-label={ui.volume}
        aria-valuetext={`${Math.round(volume * 100)}%`}
      />
    </div>
  )
}
