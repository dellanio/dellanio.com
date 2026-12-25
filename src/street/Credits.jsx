import React, { useRef } from 'react'
import { CITY, PHOTOS } from './credits'

const Out = ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>

export function Credits({ words }) {
  const box = useRef()
  const [before, data, by, terms] = words.city
  return (
    <>
      <button type="button" className="credits-link" onClick={() => box.current.showModal()}>{words.credits}</button>
      <dialog ref={box} className="credits" aria-labelledby="credits-title" onClick={(e) => e.target === box.current && box.current.close()}>
        <div>
          <h2 id="credits-title">{words.credits}</h2>
          <p>{words.photos}</p>
          <ul>
            {PHOTOS.map((p) => (
              <li key={p.href}><Out href={p.href}>{p.title}</Out><small>{p.author && `${p.author} · `}<Out href={p.terms}>{p.licence}</Out></small></li>
            ))}
          </ul>
          <p>{before} <Out href={CITY.data}>{data}</Out> {by} <Out href={CITY.terms}>{terms}</Out>.</p>
          <button type="button" onClick={() => box.current.close()}>{words.close}</button>
        </div>
      </dialog>
    </>
  )
}
