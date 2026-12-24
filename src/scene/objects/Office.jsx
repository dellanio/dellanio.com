import React from 'react'
import { Morph } from '../primitives'
import { LAYOUT } from '../layout'
import { Model } from '../Model'
import { Desk, DeskLampOnDesk, OfficeChair, Rug } from './Desk'
import { DeskFlags } from './Flags'
import { PortfolioBoard } from './PortfolioBoard'
import { Sideboard } from './Sideboard'
import { Bookshelf } from './Bookshelf'
import { RetroFridge } from './RetroFridge'
import { Pegboard } from './Pegboard'
import { Calendar } from './LeftWall'
import { DaySign } from './OfficeSign'
import { Lounge, Plant, HangingPlant, PlantShelf, PendantLamp } from './Lounge'
import { Sunbeam } from './Sunbeam'
import { WalkingCockatiel } from './Cockatiel'
import { WallDetails } from './WallDetails'
import { StudioFan } from './StudioFan'
import { ReadingLamp } from './AccentLights'
import { OfficeTrack } from './OfficeTrack'

export default function Office() {
  return (
    <>
      <Calendar />
      <WallDetails />
      <StudioFan />
      {/* day-only greenery (the boteco photo has just the plant on the bottle shelf) */}
      <Morph phase="day" delay={0.06} {...LAYOUT.plantBig}>
        <Model name="plantTall" scale={1.35} fallback={<Plant scale={1.2} />} />
      </Morph>
      <Morph phase="day" delay={0.08} {...LAYOUT.plantSmall}>
        <Model name="plantWide" scale={0.7} fallback={<Plant scale={0.7} leaves={7} />} />
      </Morph>
      <Morph phase="day" delay={0.1} {...LAYOUT.hangingPlant}>
        <HangingPlant />
      </Morph>
      <Morph phase="day" delay={0.1} {...LAYOUT.plantShelf}>
        <PlantShelf />
      </Morph>
      <Morph phase="day" delay={0.12} {...LAYOUT.pendant}>
        <PendantLamp />
      </Morph>

      <Rug />
      <Sunbeam />
      <Desk />
      <DeskLampOnDesk />
      <DeskFlags />
      <WalkingCockatiel />
      <OfficeChair />
      <PortfolioBoard />
      <Sideboard />
      <Bookshelf />
      <RetroFridge />
      <Pegboard />
      <DaySign />
      <Lounge />
      <ReadingLamp />
      <OfficeTrack />
    </>
  )
}
