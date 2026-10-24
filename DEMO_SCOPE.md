# Demo scope

## Implemented and working

| Area | What works |
|---|---|
| Parametric geometry | Width 2–10 m, depth 2–10 m, wall height 2–3.5 m, wall thickness 28/35/45/58 mm (real geometry thickness), gable and mono-pitch roofs (mono: high side selectable), pitch 5–35°, overhang 0–1 m, platform and floor deck |
| Openings | Single/double door, garage door, standard/large window; add, remove, change type, wall, size, horizontal position and sill height; drag along the wall in 3D with snapping to free space; walls are split into solid pieces around each hole |
| Validation | Corner margin, wall bounds, overlap (min gap), size ranges, height under roof/wall top, shrinking cabins flag (never delete) openings, one-click auto-fix |
| 2D plan editor | SVG plan with floor boards, walls, opening symbols (door swing, windows, garage door), editable dimensions, edge-drag resize, drag/drop placement, pan/zoom/pinch |
| 3D viewer | Orbit/zoom limits, iso/front/rear/left/right views with eased transitions, CAD dimension lines (cm, ridge, rafters, pitch), PNG export, selection of walls and openings, procedural wood/roof textures, shadows, WebGL fallback |
| 3D models | 65 selectable doors/windows/kiosk hatches from the supplied OBJ/MTL library (searchable, 10 families), texture-name normalisation, procedural fallbacks, shutter flaps; see `docs/MODEL_AUDIT.md` |
| Exterior extensions | Terrace, veranda, covered porch or deck on any wall; flat, lean-to and gable roof geometry; entry gap aligned against doors; extension roof, deck, railing and post demo quantities/rates; low headroom flagged for technical review |
| Editing | Undo/redo with slider-burst coalescing, keyboard shortcuts (Del removes the selected opening), IT/EN language switch |
| Pricing | Quantities from geometry, demo rates, per-category markups (on cost or margin on price), VAT, integer-cent arithmetic, line items, internal view with costs and margin |
| Admin (demo) | Every rate, markup, method and VAT editable, validated, saved locally, synced across tabs, reset to demo rates |
| Quote | Summary page with reference code, timestamp, quantities, breakdown, print layout, JSON download, copy summary, reset |
| Persistence | Autosave/restore, versioned schema, corrupted storage fallback, shareable link (`#p=…`, validated), open project JSON file |
| UX | Italian copy via central dictionary, responsive (tested 320–1440 px), keyboard-accessible controls, text summary for screen readers, `prefers-reduced-motion` respected |

- Visual model catalogue with thumbnails, search and filters; replace-model flow with distortion warning; frame finish and glass tint; snapping and guides in the 2D plan.
- Quotation with 3D snapshot, reference/date and a demo-local contact form. Nothing is sent: there is no checkout, email or server submission.

## Demonstration-only

- All prices, markups and VAT rate are invented.
- Limits (dimensions, margins, gaps), the technical-review thresholds and opening catalogue sizes are placeholders.
- Admin has no accounts or permissions; localStorage is not a database.
- "Preventivo" is an estimate preview, not an offer; nothing is sent anywhere.

## Missing for a production product

1. CasaCasette's real pricing formulas (Excel) translated into `PricingRule`s with fixtures from their workbook.
2. Server-side pricing API and protected admin with authentication, audit trail and versioned price lists.
3. Manufacturer construction rules (span/thickness compatibility, door/window SKUs and sizes, roof limits).
4. Lead submission to their sales team, customer details, CRM/email, PDF quotation on their template.
5. Official brand assets and photography; English localisation if needed.
6. Further product options from their form (70 mm walls, roof insulation, floor insulation, no floor, fascia flashing, certification), garage/porch variants.
7. Undo/redo, multi-room layouts, exportable drawings, accessibility audit, analytics.

## Prototype vs production readiness

This is a **proof of concept** that demonstrates the engine and the experience. It is not deployable as the customer-facing configurator until items 1–4 are done.
