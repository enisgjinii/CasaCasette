# CasaCasette — Parametric Cabin Designer (proof of concept)

Interactive parametric design software for custom wooden cabins, built by **ANEN Builds** as a private concept demo for CasaCasette (Vittoria Srl).
It is **not** CasaCasette's official production software, and **every price is demonstrative** (invented rates, no real CasaCasette cost data).

What it proves:

- Width, depth, height, wall thickness (28 / 35 / 45 / 58 mm), roof type, pitch and overhang rebuild the **actual 3D geometry** (not a fixed model).
- Doors and windows are real openings cut into the walls (wall pieces are built *around* each opening), editable in size, wall and position, with validation.
- Material quantities are derived from the geometry, then priced by an independent, tested engine with markups and VAT.
- A demo administration page edits the rates; the configurator recalculates immediately.

![Plan](docs/screenshots/01-plan.jpg)
![3D](docs/screenshots/02-3d.jpg)

## Editor

Apple-style interface using CasaCasette's own design system (palette `#9ebc05` / `#3c5e00` and Montserrat + Lato, taken from casacasette.it's stylesheet):

- **Top bar** — project, **Pianta | 3D** switch, undo/redo (Ctrl+Z / Ctrl+Shift+Z), "Preventivo", and a menu (new, open, save, export PNG/PDF/JSON, share link, view options, IT/EN, price list).
- **Canvas** — 2D plan (drag edges, click a dimension to type it, drag doors/windows along and between walls, drag or resize the extension with plan handles, drop catalogue items, pan/zoom/pinch) or the 3D model (orbit, CAD dimension lines, viewpoints: isometric / front / rear / left / right).
- **Settings panel** — *Struttura* (dimensions, wall thickness, roof, pitch ↔ ridge height, overhang, covering), *Elementi* (catalogue, placed elements, properties of the selection), *Finiture* (wood tone, floor, glazing, assembly and accessories).
- **Price card** — live indicative price, expandable breakdown, quotation button.
- **Projects and templates** — *Menu → I miei progetti / Modelli di partenza* (also linked from the welcome page). Six generic starting templates (compact, garden office, studio, garden room, terrace, veranda) and a local multi-project collection with SVG plan previews, rename, duplicate and delete. Saved in localStorage only: 40 projects maximum, no account or backend.

### Models and textures

The 69 supplied OBJ/MTL models are imported into `public/models/library/` by `npm run models:build` (audit in `docs/MODEL_AUDIT.md`). 62 are selectable as doors, windows and kiosk hatches; classification rules live in `src/data/openingCatalog.ts`. Each model keeps its own textures (`public/models/library/textures/`); a missing image falls back to a procedural material.

- **Visual catalogue** — *Elementi → Sfoglia il catalogo*: thumbnails, search (name, code, size such as `90x200`), door/window and family filters, grid/list, detail pane with outer size, nominal size, glazing and compatibility with the selected wall, add or replace. Metadata and thumbnails (`src/data/catalogMeta.generated.json`, `public/models/thumbs/`) come from `npm run catalog:build`, which respects `is_deleted` rows and never ships the reference archive. Archived models stay renderable for saved projects but are not selectable.
- **Replace model** — keeps wall and centre, never clamps or deletes; an invalid result is flagged by validation with an auto-fix, and a >12 % stretch of the model is flagged as distortion.
- **Finishes** — frame finish (natural, honey, walnut, white, anthracite) and glass tint (clear, tinted) applied to model materials through cached derived materials; old saved projects default to natural/clear.
- **Exterior extensions** — optional terrace, covered veranda, covered porch or deck attached to any cabin wall, with distinct flat, lean-to and gable roof geometry. Door access is checked against the railing gap, with roof and railing quantities in demo pricing. Connected pitch adapts to available wall height and deck build-up; clearance below the 2.05 m demo target is flagged for technical review, not treated as structurally certified.
- **Corner joints** — *Struttura → Giunzioni d'angolo*: *A filo* (default, as before) or *Teste sporgenti*. Protruding log ends are defined once in `src/domain/geometry/corners.ts` and drawn by both the 3D scene (one merged mesh, end-grain texture, 0.1 m courses aligned with the wall texture) and the 2D plan. Demo defaults until the manufacturer supplies joint drawings: projection = one wall thickness (28/35/45/58 mm), even courses project the front/back logs, odd courses the side logs. Walls, openings, quantities and prices are unchanged.
- **Plan editing** — drag snapping to wall centre, neighbours, corners and a 5 cm grid, alignment guides, wall-gap labels and a tooltip when a drop is rejected.
- **Quotation** — offscreen 3D snapshot, reference and date, materials section, opening thumbnails, demo-local contact form (validated, never submitted anywhere), print waits for the snapshot.
- **Model debug view** — `/debug/models` lists every runtime model with load status, size, textures and fallbacks.
- **Load status** — a small pill shows model/texture loading; the first 3D switch loads heavy models lazily (the three.js chunk is lazy, models and images are cached and shared).

## Requirements

Node.js ≥ 20 (developed on Node 26), npm ≥ 10. A browser with WebGL.

## Setup and commands

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit + UI tests (Vitest)
npm run typecheck  # TypeScript strict
npm run lint       # ESLint
npm run build      # production build into dist/
npm run preview    # serve the production build
npm run models:build   # regenerate the model library from the import-ready folder
npm run catalog:build  # regenerate catalogue metadata and thumbnails
```

The welcome page is a single screen on desktop (no scrolling from 1024 px wide up): GSAP drives the intro, Motion the tab/text transitions and button feedback; both are off under `prefers-reduced-motion`.

Routes: `/` introduction · `/configurator` editor · `/preventivo` quotation preview (print-friendly) · `/admin/pricing` demo rates · `/debug/models` model debug view.

## Architecture

```
src/
  domain/                 pure TypeScript, no React / no three.js
    cabin/                types, zod schema, operations (add/move/clamp/auto-fix openings), reference id
    geometry/             walls (frames, roof-aware top profile), roofs (slabs, areas), openings,
                          wallModel (solid pieces around holes), quantities
    validation/           validateConfiguration → per-opening issues, technical-review advisory
    pricing/              types, rules (PricingRule), calculate, money (integer cents), schema,
                          demo-pricing (all invented data), excel-mapping (documentation as code)
  data/                   limits (all prototype limits), opening catalogue, defaults
  store/                  zustand: project (autosave), project library, pricing (validated), viewer (UI state)
  data/templates.ts       generic starting presets, built from the same domain operations
  lib/projects.ts         local collection validation, upsert and quota-aware persistence
  components/viewer/      react-three-fiber scene: textures, materials, geometry builders, camera rig
  components/configurator|projects|pricing|admin|ui|layout
  pages/                  Welcome, Configurator, Quote, AdminPricing
  lib/                    i18n dictionary (Italian, typed keys), formatting, storage, share links
```

Key decisions:

- **One source of truth**: the `CabinConfiguration` in the project store. Geometry, validation, quantities and price are all *derived* (`useEstimate`), never stored twice.
- **Geometry is data first**: `domain/geometry` produces plain polygons/slabs; the viewer only turns them into meshes. This keeps the geometry unit-testable (e.g. solid pieces + hole areas = wall area).
- **Pricing pipeline**: `configuration → validate → quantities → rules → costs → markup → VAT → breakdown`. Money is integer cents. Markup is either *on cost* (`price = cost × (1+p)`) or *margin on price* (`price = cost ÷ (1−p)`); the convention is a setting. VAT is applied once, on the marked-up subtotal.
- **Server-ready**: `calculateEstimate(config, pricing, quantities, rules)` is pure; moving rates/rules behind a protected API only changes where `pricing` and `rules` come from.
- **Versioned persistence**: `casacasette:project:v1` (now schema version 2 with optional extension), `casacasette:pricing:v1` (now schema version 3 with extension rates) and `casacasette:projects:v1` (local project collection) in localStorage, validated with zod on load; v1/v2 data is migrated; corrupted data falls back to defaults. Project saves also update the collection; quota failures surface a notice instead of silently losing data.

## Known limitations

- Prices, limits, opening rules and the "technical verification" thresholds are placeholders (`src/data`, `demo-pricing.ts`).
- Admin is local browser storage only, with no authentication — a demo, not a secure system.
- Openings can be dragged in the plan (along and between walls) and in 3D (windows also vertically); they snap to the nearest free slot and never overlap while dragging. Verified with mouse drags only; touch dragging is untested.
- Not implemented (outside the client's requirements): multiple floors, stairs, furniture, walk-through "run mode", IFC export, free-form (non-rectangular) wall drawing. The footprint is a parametric rectangle.
- Overlap checking is horizontal (conservative): two openings whose horizontal spans conflict are rejected even if vertically disjoint.
- Official CasaCasette logo/photography are not used; a concept wordmark stands in until approved assets are supplied.
- Gable ridge always runs front-to-back (gable ends on the front and back walls). Mono-pitch can slope toward any wall.
- Pinned versions: React 19.2.0 with @react-three/fiber 9.5.0 / drei 10.7.7 (R3F 9.8.x did not initialise with React 19.3). The console shows one `THREE.Clock` deprecation warning from R3F internals.
- Their website lists a 70 mm wall option; the brief specifies 28/35/45/58, so 70 mm is not offered.

See `DEMO_SCOPE.md`, `PRICING_ENGINE.md`, `CLIENT_DEMO.md`.

---

## Author & maintainer

**Enis Gjini** — Full-Stack Engineer & founder of [ANEN Builds](https://anenbuilds.com)  
Kosovo · Available worldwide

I build software for products that don't fit into templates — real-time 3D configurators, custom commerce platforms, business software and AI-powered tools — from the first interface to the infrastructure behind it.

**CasaCasette — Parametric Cabin Designer** is part of my project portfolio. It is built with React, Three.js, Vite, Tailwind, TypeScript. See [AUTHOR.md](AUTHOR.md) for my full profile.

[GitHub](https://github.com/enisgjinii) · [Portfolio](https://enis-gjini.framer.website/) · [ANEN Builds](https://anenbuilds.com) · [LinkedIn](https://linkedin.com/in/enisgjinii) · [hello@enis.dev](mailto:hello@enis.dev)
