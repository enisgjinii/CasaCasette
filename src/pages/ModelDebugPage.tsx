import { OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import * as THREE from 'three'
import library from '@/data/modelLibrary.generated.json'
import { OPENING_CATALOG } from '@/data/openingCatalog'
import { finishedClones, type LoadedModel } from '@/components/viewer/modelLoader'
import { useModel } from '@/hooks/useModel'
import { useModelStatus } from '@/store/modelStatusStore'

interface MaterialRow {
  name: string
  role: string
  color: string
  map: string
  opacity: number
}

function describe(model: LoadedModel): MaterialRow[] {
  const seen = new Map<string, MaterialRow>()
  model.object.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      const std = m as THREE.MeshStandardMaterial
      seen.set(m.uuid, {
        name: m.name || '(unnamed)',
        role: (m.userData.role as string | undefined) ?? '—',
        color: std.color ? `#${std.color.getHexString()}` : '—',
        map: std.map ? ((std.map.image as { src?: string } | undefined)?.src?.replace(location.origin, '') ?? 'procedural') : 'none',
        opacity: std.opacity,
      })
    }
  })
  return [...seen.values()]
}

function Preview({ id }: { id: string }) {
  const entry = library.find((m) => m.id === id)!
  const spec = useMemo(() => ({ obj: entry.obj, mtl: entry.mtl, flipDepth: entry.flipDepth }), [entry])
  const model = useModel(spec)
  const clone = useMemo(() => (model ? finishedClones(model, 1, 'natural', 'clear')[0]! : null), [model])
  if (!model || !clone) return null
  const k = 2 / Math.max(model.size.x, model.size.y, model.size.z)
  return (
    <group scale={k}>
      <primitive object={clone} position={[-model.center.x, -model.center.y, -model.center.z]} />
      <boxHelper args={[clone, '#a6c40d']} />
    </group>
  )
}

/** Developer-only model inspector (route /debug/models): bounds, orientation, materials, textures and load state. */
export default function ModelDebugPage() {
  const [id, setId] = useState(library[0]!.id)
  const entry = library.find((m) => m.id === id)!
  const spec = useMemo(() => ({ obj: entry.obj, mtl: entry.mtl, flipDepth: entry.flipDepth }), [entry])
  const model = useModel(spec)
  const failed = useModelStatus((s) => s.failed)
  const pending = useModelStatus((s) => s.pending)
  const [rows, setRows] = useState<MaterialRow[]>([])
  const preset = OPENING_CATALOG[id]
  useEffect(() => setRows(model ? describe(model) : []), [model])

  return (
    <div className="grid h-dvh grid-cols-[260px_1fr_340px] bg-canvas text-[13px] max-lg:grid-cols-1 max-lg:overflow-auto">
      <nav className="thin-scroll overflow-y-auto border-r border-line bg-paper p-2" aria-label="Models">
        <Link to="/configurator" className="mb-2 block px-2 py-1 font-mono text-[9.5px] font-bold uppercase tracking-[0.1em] text-secondary">← Configuratore</Link>
        {library.map((m) => (
          <button key={m.id} type="button" onClick={() => setId(m.id)} className={`block w-full truncate rounded-[6px] px-2 py-1.5 text-left font-mono text-[10.5px] ${m.id === id ? 'bg-primary-soft font-bold text-ink' : 'text-muted hover:bg-wash hover:text-ink'}`}>
            {m.id}
          </button>
        ))}
      </nav>
      <div className="relative min-h-[320px]">
        <Canvas camera={{ position: [2.2, 1.4, 3], fov: 35 }}>
          <ambientLight intensity={1.1} />
          <directionalLight position={[3, 5, 4]} intensity={2} />
          <gridHelper args={[4, 8]} position={[0, -1, 0]} />
          <axesHelper args={[1.2]} />
          <Preview id={id} key={id} />
          <OrbitControls />
        </Canvas>
        <p className="pointer-events-none absolute left-3 top-3 rounded-[6px] border border-line bg-paper/95 px-3 py-1 font-mono text-[9.5px] uppercase tracking-[0.08em]">{pending ? 'loading…' : model ? 'loaded' : 'not loaded (fallback in app)'}</p>
      </div>
      <aside className="thin-scroll overflow-y-auto border-l border-line bg-paper p-4">
        <h1 className="font-display text-[17px] font-bold tracking-[-0.03em]">{entry.id}</h1>
        <p className="font-mono text-[10px] text-muted">source: {entry.source}</p>
        <dl className="mt-3 grid grid-cols-[110px_1fr] gap-y-1 font-mono text-[10.5px]">
          <dt className="text-muted">bbox (cm)</dt><dd className="tnum">{entry.widthCm} × {entry.heightCm} × {entry.depthCm}</dd>
          <dt className="text-muted">faces</dt><dd>{entry.faces}</dd>
          <dt className="text-muted">flipDepth</dt><dd>{String(entry.flipDepth)}</dd>
          <dt className="text-muted">family</dt><dd>{preset ? `${preset.group} (${preset.kind})` : 'not an opening'}</dd>
          <dt className="text-muted">archived</dt><dd>{String(preset?.archived ?? false)}</dd>
          <dt className="text-muted">thumb</dt><dd>{preset?.thumb ?? 'none (schematic)'}</dd>
          <dt className="text-muted">shared mtl</dt><dd>{entry.materialsFromShared.length}</dd>
          <dt className="text-muted">undefined</dt><dd>{entry.materialsMissing.length || 'none'}</dd>
          <dt className="text-muted">loader size</dt><dd className="tnum">{model ? model.size.toArray().map((v) => v.toFixed(1)).join(' × ') : '—'}</dd>
        </dl>
        <h2 className="mb-1 mt-4 font-bold">Materials ({rows.length})</h2>
        <ul className="grid gap-1.5">
          {rows.map((r, i) => (
            <li key={i} className="rounded-[7px] border border-line bg-wash/50 p-2">
              <p className="flex items-center gap-2 font-bold"><span className="size-3 rounded-full ring-1 ring-black/20" style={{ background: r.color }} />{r.name}</p>
              <p className="text-muted">role {r.role} · opacity {r.opacity.toFixed(2)}</p>
              <p className="break-all text-muted">map {r.map}</p>
            </li>
          ))}
        </ul>
        {failed.length > 0 && (
          <>
            <h2 className="mb-1 mt-4 font-bold text-danger">Load failures</h2>
            <ul>{failed.map((f) => <li key={f} className="break-all">{f}</li>)}</ul>
          </>
        )}
      </aside>
    </div>
  )
}
