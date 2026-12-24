import React, { useContext } from 'react'
import { useThree } from '@react-three/fiber'
import { SelectContext } from '../primitives'
import { PoolTable, PoolLamp } from './PoolTable'
import { Chalkboard } from './Chalkboard'
import { BarCounter, BottleShelf } from './Bar'
import { BeerFridge } from './BeerFridge'
import { Crates } from './Crates'
import { Arcade } from './Arcade'
import { CueRack, NightSign, NightPoster, PlasticTables, FluorescentTube } from './NightWall'
import { Tv } from './RetroTv'
import { Dog } from './Dog'

export default function Boteco() {
  const { selected } = useContext(SelectContext)
  const portrait = useThree(({ size }) => size.width / size.height < 0.8)
  return (
    <>
      <PoolTable />
      {/* In portrait the lamp crosses the TV sightline during close-up.
          Cull just the foreground housing, keeping the light and camera fixed. */}
      <group visible={!(portrait && selected === 'tv')}>
        <PoolLamp />
      </group>
      <Chalkboard />
      <BarCounter />
      <BottleShelf />
      <BeerFridge />
      <Tv />
      <CueRack />
      <NightSign />
      <NightPoster />
      <PlasticTables />
      <Crates />
      <Arcade />
      <FluorescentTube />
      <Dog />
    </>
  )
}
