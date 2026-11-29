import { useState } from 'react'
import { newId } from '@/lib/id'
import { levelsOf } from '@/domain/building/levels'
import { roomDeckArea, stairGeometry } from '@/domain/building/stairs'
import { WOOD_TONES, WALL_IDS, type WallId, type WoodTone, type Staircase } from '@/domain/cabin/types'
import { FURNITURE_CATALOG, FURNITURE_CATEGORIES } from '@/domain/furniture/catalog'
import { roomOf } from '@/domain/furniture/furniture'
import { wallLength, WALL_OPENING_LIMITS } from '@/domain/building/drawnWalls'
import { NumberField } from '@/components/ui/NumberField'
import { t } from '@/lib/i18n'
import { useProjectStore } from '@/store/projectStore'
import { useViewerStore } from '@/store/viewerStore'
import { Segmented } from '@/components/ui/Segmented'
import { Group, RotationField, Row } from './inspectorParts'

const button = 'inline-flex min-h-8 items-center rounded-[7px] border border-line bg-paper px-2.5 text-[11px] font-bold text-muted transition-colors hover:border-secondary/40 hover:text-ink aria-pressed:border-forest aria-pressed:bg-forest aria-pressed:text-paper disabled:cursor-not-allowed disabled:opacity-30'
const check = 'size-3.5 accent-[#22380d]'

export function InteriorTab() {
  const s = useProjectStore()
  const viewer = useViewerStore()
  const [finishWall, setFinishWall] = useState<WallId | 'all'>('all')
  const { interiorWallTone, interiorWallTones } = s.config.finishes
  const allWallTone = interiorWallTone ?? 'match'
  const displayedTone = finishWall === 'all'
    ? WALL_IDS.some((wall) => (interiorWallTones?.[wall] ?? allWallTone) !== allWallTone) ? 'mixed' : allWallTone
    : interiorWallTones?.[finishWall] ?? allWallTone
  const applyTone = (tone: WoodTone | 'match') => {
    if (finishWall === 'all') {
      s.setFinishes({ interiorWallTone: tone === 'match' ? undefined : tone, interiorWallTones: undefined })
    } else {
      s.setFinishes({ interiorWallTones: { ...interiorWallTones, [finishWall]: tone } })
    }
  }
  const building = levelsOf(s.config)
  const index = building.floors.findIndex((f) => f.id === building.activeFloorId)
  const stairs = (building.stairs ?? []).filter((stair) => stair.fromFloorId === building.activeFloorId || stair.toFloorId === building.activeFloorId)
  const field = (label: string, value: number, min: number, max: number, onCommit: (v: number) => void, decimals = 2) => <NumberField label={label} value={value} min={min} max={max} step={decimals ? 0.05 : 1} decimals={decimals} onCommit={onCommit} unit={decimals ? 'm' : ''} />
  return <>
    {s.notice && <p role="status" className="mb-3.5 rounded-[9px] bg-warn-soft px-3 py-2 text-xs text-warn ring-1 ring-warn/20">{t(s.notice.key)}</p>}
    <Group title={t('fin.interiorWalls')}>
      <Row>
        <Segmented<WallId | 'all'>
          label={t('fin.finishWall')}
          value={finishWall}
          columns={3}
          options={[
            { value: 'all', label: t('fin.allWalls') },
            ...WALL_IDS.map((wall) => ({ value: wall, label: t(`wallName.${wall}`) })),
          ]}
          onChange={setFinishWall}
        />
      </Row>
      <Row>
        <Segmented<WoodTone | 'match' | 'mixed'>
          label={t('fin.interiorWalls')}
          hideLabel
          columns={3}
          value={displayedTone}
          options={[
            { value: 'match', label: t('fin.matchExterior') },
            ...WOOD_TONES.map((tone) => ({ value: tone, label: t(`fin.tone.${tone}`) })),
          ]}
          onChange={(tone) => { if (tone !== 'mixed') applyTone(tone) }}
        />
      </Row>
    </Group>
    <Group title={t('arch.partitions')}>
      <Row><p className="text-xs leading-relaxed text-muted">{t('arch.partitionHelp')}</p></Row>
      <Row><div className="flex flex-wrap gap-2">
        <button className={button} aria-pressed={viewer.planTool === 'select'} onClick={() => viewer.setPlanTool('select')}>{t('arch.select')}</button>
        <button className={button} aria-pressed={viewer.planTool === 'partition-x'} onClick={() => viewer.setPlanTool('partition-x')}>{t('arch.vertical')}</button>
        <button className={button} aria-pressed={viewer.planTool === 'partition-z'} onClick={() => viewer.setPlanTool('partition-z')}>{t('arch.horizontal')}</button>
      </div></Row>
      {(s.config.partitions ?? []).map((wall, i) => <Row key={wall.id}>
        <div className="mb-2 flex items-center justify-between text-sm"><button onClick={() => s.select({ kind: 'partition', id: wall.id })}>{t('arch.wall')} {i + 1}</button><button className={button} onClick={() => s.removePartition(wall.id)}>{t('arch.remove')}</button></div>
        <div className="grid grid-cols-2 gap-2">
          {field(t('arch.position'), wall.positionM, -(wall.axis === 'x' ? s.config.dimensions.widthM : s.config.dimensions.depthM) / 2 + 0.4, (wall.axis === 'x' ? s.config.dimensions.widthM : s.config.dimensions.depthM) / 2 - 0.4, (v) => s.updatePartition(wall.id, { positionM: v }))}
          {field(t('arch.thickness'), wall.thicknessM, 0.04, 0.3, (v) => s.updatePartition(wall.id, { thicknessM: v }))}
        </div>
        <label className="mt-2 flex items-center gap-2 text-xs"><input type="checkbox" className={check} checked={!!wall.door} onChange={(e) => s.updatePartition(wall.id, { door: e.target.checked ? { id: newId('interior-door'), positionM: 0, widthM: 0.85, heightM: Math.min(2.05, s.config.dimensions.wallHeightM - 0.1) } : undefined })} /> {t('arch.door')}</label>
        {wall.door && <div className="mt-2 grid grid-cols-2 gap-2">
          {field(t('arch.doorPosition'), wall.door.positionM, -(wall.axis === 'x' ? s.config.dimensions.depthM : s.config.dimensions.widthM) / 2 + 0.8, (wall.axis === 'x' ? s.config.dimensions.depthM : s.config.dimensions.widthM) / 2 - 0.8, (v) => s.updatePartition(wall.id, { door: { ...wall.door!, positionM: v } }))}
          {field(t('arch.doorWidth'), wall.door.widthM, 0.6, 1.2, (v) => s.updatePartition(wall.id, { door: { ...wall.door!, widthM: v } }))}
        </div>}
      </Row>)}
    </Group>
    <Group title={t('arch.drawnWalls')}>
      <Row><p className="text-xs leading-relaxed text-muted">{t('arch.drawnWallsHelp')}</p></Row>
      <Row><div className="flex flex-wrap gap-2">
        <button className={button} aria-pressed={viewer.planTool === 'wall'} onClick={() => viewer.setPlanTool(viewer.planTool === 'wall' ? 'select' : 'wall')}>{t('arch.drawWall')}</button>
        <button className={button} aria-pressed={viewer.planTool === 'wall-door'} onClick={() => viewer.setPlanTool(viewer.planTool === 'wall-door' ? 'select' : 'wall-door')}>{t('wallop.toolDoor')}</button>
        <button className={button} aria-pressed={viewer.planTool === 'wall-window'} onClick={() => viewer.setPlanTool(viewer.planTool === 'wall-window' ? 'select' : 'wall-window')}>{t('wallop.toolWindow')}</button>
      </div><p className="mt-2 text-xs leading-relaxed text-muted">{t('wallop.help')}</p></Row>
      {(s.config.walls ?? []).map((wall, i) => <Row key={wall.id}>
        <div className="mb-2 flex items-center justify-between text-sm"><button aria-pressed={s.selection?.kind === 'drawnWall' && s.selection.id === wall.id} onClick={() => s.select({ kind: 'drawnWall', id: wall.id })}>{t('arch.wall')} {i + 1}</button><button className={button} onClick={() => s.removeWall(wall.id)}>{t('arch.remove')}</button></div>
        <div className="grid grid-cols-2 gap-2">
          {field(t('arch.length'), wallLength(wall), 0.4, 15, (v) => s.updateWall(wall.id, { lengthM: v }))}
          {field(t('arch.thickness'), wall.thicknessM, 0.04, 0.3, (v) => s.updateWall(wall.id, { thicknessM: v }))}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {(['door', 'window'] as const).map((kind) => <button key={kind} className={button} disabled={(wall.openings?.length ?? 0) >= WALL_OPENING_LIMITS.maxPerWall} onClick={() => { if (!s.addWallOpening(wall.id, kind)) viewer.setToast(t('wallop.noRoom')) }}>{t(kind === 'door' ? 'wallop.addDoor' : 'wallop.addWindow')}</button>)}
        </div>
        {(wall.openings ?? []).map((o) => <div key={o.id} className="mt-3 rounded-[9px] border border-line bg-field/50 p-2">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold"><button aria-pressed={s.selection?.kind === 'wallOpening' && s.selection.id === o.id} onClick={() => s.select({ kind: 'wallOpening', id: o.id })}>{t(o.kind === 'door' ? 'wallop.door' : 'wallop.window')}</button><button className={button} onClick={() => s.removeWallOpening(o.id)}>{t('arch.remove')}</button></div>
          <div className="grid grid-cols-2 gap-2">
            {field(t('wallop.offset'), o.offsetM, 0.1, wallLength(wall) - 0.1, (v) => s.updateWallOpening(o.id, { offsetM: v }))}
            {field(t('wallop.width'), o.widthM, WALL_OPENING_LIMITS.minWidthM, WALL_OPENING_LIMITS.maxWidthM, (v) => s.updateWallOpening(o.id, { widthM: v }))}
            {field(t('wallop.height'), o.heightM, WALL_OPENING_LIMITS.minHeightM, s.config.dimensions.wallHeightM - 0.1, (v) => s.updateWallOpening(o.id, { heightM: v }))}
            {o.kind === 'window' && field(t('wallop.sill'), o.sillM, 0, s.config.dimensions.wallHeightM - 0.5, (v) => s.updateWallOpening(o.id, { sillM: v }))}
          </div>
        </div>)}
        <div className="mt-2 flex gap-2" role="group" aria-label={t('arch.moveWall')}>
          {([['←', -0.1, 0], ['→', 0.1, 0], ['↑', 0, -0.1], ['↓', 0, 0.1]] as const).map(([glyph, dx, dz]) => <button key={glyph} className={button} aria-label={`${t('arch.moveWall')} ${glyph}`} onClick={() => s.updateWall(wall.id, { dx, dz })}>{glyph}</button>)}
        </div>
      </Row>)}
    </Group>
    <Group title={t('arch.rooms')}>
      {!(s.config.rooms?.length) && <Row><p className="text-xs text-muted">{t('arch.roomsHelp')}</p></Row>}
      {(s.config.rooms ?? []).map((room, i) => <Row key={room.id}>
        <label className="flex items-center gap-2 text-sm"><input aria-label={`${t('arch.roomName')} ${i + 1}`} placeholder={`${t('arch.room')} ${i + 1}`} className="h-9 min-w-0 flex-1 rounded-[8px] bg-field px-2.5 ring-1 ring-inset ring-black/[0.035] outline-none focus:bg-paper focus:ring-2 focus:ring-secondary" value={room.name} maxLength={80} onChange={(e) => s.updateRoom(room.id, { name: e.target.value })} /><span className="tnum font-mono text-[10.5px] text-muted">{roomDeckArea(s.config, building.activeFloorId, room).toFixed(2)} m²</span></label>
        <label className="mt-2 flex items-center justify-between text-xs">{t('arch.material')}<select className="rounded-[7px] border border-line bg-paper p-1.5 text-xs outline-none focus:ring-2 focus:ring-secondary" value={room.material} onChange={(e) => s.updateRoom(room.id, { material: e.target.value as typeof room.material })}>
          {(['wood', 'tile', 'concrete'] as const).map((v) => <option key={v} value={v}>{t(`arch.${v}`)}</option>)}
        </select></label>
      </Row>)}
    </Group>
    <Group title={t('arch.furniture')}>
      <Row><p className="text-xs leading-relaxed text-muted">{t('arch.furnitureHelp')}</p></Row>
      {!s.config.carport && !s.config.openFront && <Row>
        <button type="button" className={button} onClick={() => {
          viewer.setSection({ axis: 'off' })
          viewer.setExplosion(0)
          viewer.setMeasuring(false)
          viewer.setWalkthrough(false)
          viewer.setView('top')
          viewer.setViewportTool('move')
          useViewerStore.setState({ showRoof: false })
        }}>{t('arch.arrangeFurniture')}</button>
      </Row>}
      {FURNITURE_CATEGORIES.map((category) => <Row key={category}>
        <p className="mb-2 text-xs font-semibold">{t(`furniture.cat.${category}`)}</p>
        <div className="flex flex-wrap gap-2">{FURNITURE_CATALOG.filter((d) => d.category === category).map((d) =>
          <button key={d.kind} className={button} onClick={() => s.addFurniture(d.kind)}>+ {t(`furniture.${d.kind}`)}</button>)}</div>
      </Row>)}
      {(s.config.furniture ?? []).map((item) => {
        const room = roomOf(s.config, item)
        const roomIndex = room ? (s.config.rooms ?? []).indexOf(room) : -1
        const selected = s.selection?.kind === 'furniture' && s.selection.id === item.id
        return <Row key={item.id}>
          <div className="mb-2 flex items-center justify-between text-sm"><button aria-pressed={selected} className={selected ? 'font-semibold' : ''} onClick={() => s.select({ kind: 'furniture', id: item.id })}>{t(`furniture.${item.kind}` as never)}</button>
            <span className="text-xs text-muted">{room ? (room.name || `${t('arch.room')} ${roomIndex + 1}`) : t('arch.noRoom')}</span></div>
          <div className="grid grid-cols-2 gap-2">
            {field(t('arch.x'), item.xM, -15, 15, (v) => s.moveFurniture(item.id, v, item.zM))}
            {field(t('arch.z'), item.zM, -15, 15, (v) => s.moveFurniture(item.id, item.xM, v))}
          </div>
          <div className="mt-2"><RotationField value={item.rotation} onCommit={(rotation) => s.rotateFurniture(item.id, rotation)} /></div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className={button} onClick={() => s.rotateFurniture(item.id)}>{t('arch.rotate')} {item.rotation}°</button>
            <button className={button} onClick={() => s.duplicateFurniture(item.id)}>{t('arch.duplicate')}</button>
            <button className={button} onClick={() => s.removeFurniture(item.id)}>{t('arch.remove')}</button>
          </div>
        </Row>
      })}
    </Group>
    {building.floors.length > 1 && <Group title={t('arch.stairs')}>
      <Row><p className="text-xs leading-relaxed text-muted">{t('arch.stairHelp')}</p></Row>
      <Row><div className="flex flex-wrap gap-2">{(['straight', 'l', 'u'] as const).map((type) => <button key={type} className={button} disabled={index === building.floors.length - 1} onClick={() => s.addStair(type)}>{t(`arch.${type}`)}</button>)}</div></Row>
      {stairs.map((stair) => {
        const geometry = stairGeometry(s.config, stair)
        const update = (p: Partial<Staircase>) => s.updateStair(stair.id, p)
        return <Row key={stair.id}>
          <div className="mb-2 flex justify-between text-sm font-semibold"><span>{t(`arch.${stair.type}`)}</span><button className={button} onClick={() => s.removeStair(stair.id)}>{t('arch.remove')}</button></div>
          <div className="grid grid-cols-2 gap-2">
            {field(t('arch.x'), stair.xM, -15, 15, (v) => update({ xM: v }))}
            {field(t('arch.z'), stair.zM, -15, 15, (v) => update({ zM: v }))}
            {field(t('arch.width'), stair.widthM, 0.6, 1.5, (v) => update({ widthM: v }))}
            {field(t('arch.tread'), stair.treadM, 0.2, 0.4, (v) => update({ treadM: v }))}
            {field(t('arch.steps'), stair.steps, 8, 30, (v) => update({ steps: v }), 0)}
            {stair.type !== 'straight' && field(t('arch.landing'), Math.max(stair.landingM, stair.widthM), Math.max(0.6, stair.widthM), 2, (v) => update({ landingM: v }))}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button className={button} onClick={() => update({ rotation: ((stair.rotation + 90) % 360) as Staircase['rotation'] })}>{t('arch.rotate')} {stair.rotation}°</button>
            <label className="text-xs"><input type="checkbox" className={check} checked={stair.railing} onChange={(e) => update({ railing: e.target.checked })} /> {t('arch.railing')}</label>
            <select aria-label={t('arch.material')} className={button} value={stair.material} onChange={(e) => update({ material: e.target.value as Staircase['material'] })}>{(['wood', 'steel'] as const).map((v) => <option key={v} value={v}>{t(`arch.${v}`)}</option>)}</select>
          </div>
          <p className="mt-2 text-xs">{t('arch.riser')}: {(geometry.riserM * 100).toFixed(1)} cm · {t('arch.rise')}: {geometry.riseM.toFixed(2)} m</p>
          {geometry.errors.map((e) => <p key={e} role="alert" className="mt-1 text-xs text-danger">{t(`arch.error.${e}`)}</p>)}
          {geometry.warnings.map((w) => <p key={w} className="mt-1 text-xs text-muted">{t(`arch.warning.${w}`)}</p>)}
        </Row>
      })}
    </Group>}
  </>
}
