# Feature status

## Implemented in this iteration

- Official product picker sourced from CasaCasette's product sitemap: 92 product entries with product-page links and hosted photography, searchable and filterable across cabins, garages, carports/shelters, kiosks, woodsheds and accessories. Selection starts an editable single-floor configuration. The supported structural variants are described below. Published items beyond editor limits are clamped to the editor range.
- Six data-driven starting templates (compact, garden office, studio, garden room, terrace, veranda).
- Local multi-project collection with SVG plan previews, rename, duplicate, delete and a 40-project cap.
- Project hub reachable from the top-bar menu and the welcome page; the normal save action also updates the collection.
- 2D extension editing: drag the extension to move it along the wall and outward, resize width/depth with handles, with live offset/width/depth dimensions.
- Tests for template validity, project-library persistence/upsert and the plan ↔ wall-local round trip.
- 2D plan auto-fits the cabin, roof outline and extension, and re-frames when the project or extension presence changes.

- Optional exterior extension (terrace, covered veranda, covered porch, deck) in the domain model, schema, validation, quantities, pricing and UI.
- Extension controls in a dedicated inspector tab.
- 2D plan outline and 3D procedural geometry for the extension: deck with rim joists and legs, posts, rafters, roof fascia/trim and a railing with a centred entry gap. Deck rims meet underneath the decking and railing caps meet at butt joints for clean edges when orbiting.
- Connected lean-to extension roofs derive pitch from available wall height, deck elevation/thickness, slab thickness and overhang. A clearance below the 2.05 m demo target produces a technical-review advisory; independent roofs keep a manual pitch slider. Flat, lean-to and gable covers render distinct shapes.
- 3D camera framing and dimension lines take the extension footprint into account. The Piacenza 3×2.5 preset includes the catalogue's 2.5 m open side porch in its 3D model and plan, with one shared front-to-back roof. The porch requires a rectangular cabin and a front-to-back mono-pitch roof.
- Backward-compatible schema migration for v1 cabin configurations and v2 pricing configurations.
- Separate `extension` pricing category with demo rates.
- Tests for extension quantities/pricing, railing-gap-to-door validation, low-wall clearance advisory, migration and connected pitch.
- Garage door 237 × 209 (`door-garage`) is rotated 180° so its finished face points outwards; `ModelSpec.rotate180` is available for any other model that needs the same treatment.

## Existing capabilities preserved

- Parametric cabin geometry, openings, roofs, corner joints, materials, undo/redo, autosave, i18n, validation, pricing and quotation flow.

## Still blocked / future work

- Real manufacturer rules, limits and prices.
- Licensed CasaCasette assets and official brand assets.
- Real backend for quote submission and protected admin authentication.
- IFC export and free-form footprints.

## V3 multi-floor status (branch `codex/multi-floor-v3`)

Implemented: up to 3 floors (add/duplicate/remove/rename/visibility), per-floor plan editing, stacked 3D with slabs and roof on the top floor, straight/L/U stairs with slab cutouts, interior partitions and rooms, cutaway, floor isolation, exploded view (presentation-only), legacy single-floor migration.

Furniture: 15-item catalog (living, bedroom, kitchen, bathroom) as labelled procedural placeholder blocks, per-floor, place/drag/rotate/duplicate/remove, room derived from position, persisted, pricing-neutral. Not licensed 3D models.

Camera: interior eye-level preset on the active floor (plus iso/top/front/rear/left/right). First-person walkthrough is **experimental**: WASD/arrows, drag or pointer-lock look, Shift to run, touch pad, collision against exterior walls, interior walls (doorways pass), furniture, stair runs and slab openings, explicit stair transition (E / button) between connected floors, eye height follows the floor elevation. No physics, no stepping onto stair treads, no door swing or glass collision.

Wall drawing: click-click chained interior walls on the plan (horizontal/vertical only), snapping to corners, wall ends, alignment guides, interior boundary and a 10 cm grid, live length preview, collision/bounds/overlap/stair-opening checks, edit length/thickness/position, drag perpendicular, delete, undo/redo, persistence, 3D, walkthrough collision, priced as partition volume. Limits: no diagonal or curved walls, no wall splitting/merging, no automatic rooms from drawn walls. Doors and windows in drawn walls: up to 6 per wall, placed with the door/window tools or inspector buttons, dragged along the wall, edited (position, width, height, sill), validated (margins, ceiling, spacing), cut into 3D wall sections with glass panes, doorways passable in the walkthrough, subtracted from wall quantity, persisted and undoable. They are plain openings (no frames, leaves, swing or catalog models) and are not priced as separate items.

Footprints (first pass): L, T and U outlines cut from the width × depth box (`src/domain/footprint/`): rectilinear polygon with area, perimeter, edges (wall frames), rectangle decomposition, containment and mitred offset; one wall run per edge with openings mapped to the bounding-box walls; polygon area/perimeter/wall/roof/gutter quantities and pricing; slabs from the decomposition; plan hatching and outline; 3D walls, slabs and roof; the same footprint on every floor; walkthrough and drawn-wall bounds follow the outline; validation separates geometry errors. Limits: mono-pitch roof only (gable/hip over a notched outline is not implemented), simplified wall corners (no log-end joinery), no full-span interior walls, terraces or verandas on footprints, roof overhang is capped at 0.45 × the shortest edge, no setback upper floors, free-form (non-rectilinear) polygons are not supported, and furniture is only validated (not clamped) against the outline.

Not implemented yet: day/evening scene modes, multi-page concept PDF export.

Corner joints: protruding rectangular cabin walls now use integrated alternating timber courses with tails in both directions, chamfered ends, and three stepped courses below the roofline, replacing the decorative corner overlay. See [TIMBER_JOINTS.md](TIMBER_JOINTS.md) for the construction, parameters, verification and limits.

2D technical plan: walls use their configured thickness with warm timber fill and dark outlines, continuous crossing corner tails, a white floor, a neutral roof outline, and dimension witness lines. Dimension values remain centimetres and nominal cabin dimensions retain their existing meaning; the manufacturer drawing uses a different dimension convention, so its values are not substituted into project geometry. Opening selection, dragging and dimension editing use the existing project store operations.

The Interior tab includes a finish for the inward-facing surfaces of the cabin shell. Choose all walls or the front, rear, left or right wall. Individual finishes and the shared finish save with the project. Exterior timber faces and exposed ends retain the exterior finish.

### Cremona reference preset

Selecting Casetta Cremona 1,5×2 from the product catalog loads a dedicated editable seed with the published nominal envelope, 28 mm interlocking walls, gable and two openings. The published clear dimensions and the earlier drawing dimensions are stored separately as reference data. The live model uses its own nominal wall geometry to compute clearance. The model uses a 400 mm front canopy, 200 mm side overhangs (the roof stops just past the back wall), a 20 mm roof deck and stepped log-end brackets projecting from the front wall (one under the ridge, a stepped pair on each side). Structure → Roof offers separate front and side overhang controls for rectangular gables, which extend only at the front: at the back the roof ends just past the wall and its log ends. This also affects roof area, gutter length and the demo estimate. The support profiles are approximations. The 20 mm floor and foundation drawing remain reference data; the live floor uses 19 mm boards. Opening placement and window sill height are approximations.

## 2D drawing sheets

The 2D mode switches between the editable floor plan, a read-only elevation of each wall, and a foundation sheet (outer wall footprint, diagonal, opening offsets). Measurements are in metres. Elevation and foundation sheets support rectangular footprints only, do not zoom or export, and draw openings with a generic symbol rather than the catalogue model. They are demonstration drawings, not construction documents.

## Product catalog glazing

The Bologna 3×3 and 4×3 presets use the published 122 × 177 cm double door, two 45 × 180 cm fixed sidelights and one 125 × 78 cm double side window. The manufacturer photos inform the glazing grids and finishes. The positions and sidelight sill height are modeled estimates. The Venezia and Padova presets use glazed double doors on their angled faces. Padova's door is modeled at 129 cm wide because the published 131 cm width exceeds the available opening on the prototype's angled wall.

The Venezia 3×3 preset uses a 1.10 m corner cut derived from the 1.90 m straight runs on the published 3.00 m plan. Official presets use the published roof board thickness where the specifications provide it. Roof fascia, shingle surfaces and hip caps are visual details based on the catalogue images. [Venezia technical sheet](https://www.casacasette.it/storage/attachment/qNy8Cn1Arekbb4dvRk5yHLma9WAElOZj8X87QSHU.pdf)

## Contextual 3D staging

Selecting **Customize this model** opens the 3D view. Staging follows the product and fits its current dimensions. Select an object to move or rotate it, enter coordinates, hide it, duplicate it, replace it within its category, or remove it. Customized arrangements save with the project and support undo and redo. The global visibility preference stays in the browser. Illustrative objects are excluded from structural quantities, the estimate and technical drawings. See the [asset inventory](../public/models/contextual/README.md).

## Viewport navigation and editing

The 3D viewport supports orbit, pan, cursor-centred zoom, pinch and true orthographic elevations. The view menu switches projection, fits the structure or scene, and focuses a selected object. The orientation cube tracks the camera and selects faces, upper edges and corners. Pointer input interrupts a camera transition. Perspective and orthographic switching preserve target and apparent scale.

Opening an official preset starts in the lower **Catalogue** camera view. **Isometric** remains available in the view menu. **Environment and light** offers garden, neutral studio and evening lighting, plus exposure and shadows.

Templates open fully assembled. The viewer menu can replay the construction animation on demand.

The viewport tool menu provides Select, Move, Rotate and Pan. In Move mode, dragging a selected opening previews a snapped wall-local position and commits once when valid. Furniture and illustrative objects support numeric rotation and free, 5°, 15°, 45° or 90° gizmo snapping. The rotated footprints feed the existing bounds and placement checks. Width, depth and total height labels can be edited inline. Escape cancels the active interaction. Shortcuts are V, M, R, H and F.

Procedural doors and sash windows have movable leaves, adjustable angles and fixed frames. The stable doors open both panels together. Imported static assemblies and fixed sidelights remain display-only. Opening angles live in the active editor session and leave estimates, export drawings and saved project contents untouched.

**Inspect model** offers width, depth and horizontal clipping planes, measurements snapped to nearby mesh vertices and edges, and a continuous exploded view. Clipping exposes surfaces as a visual cutaway without cross-section fill. **Scene hierarchy** lists semantic building layers and lets users control visibility and focus on individual openings, walls and objects.

**Presentation mode** hides editing controls and offers saved camera views, fullscreen, a turntable and PNG export with a preview. Camera views persist locally for each project. Export sizes are constrained by the browser and graphics hardware. Environment and time of day are independent, with daylight, evening and night, optional room lighting and sun controls.

## Open shelters and stable presets

The four carport listings now load open timber frames with six posts and no wooden floor or walls. Preingresso 470×320 includes a 4.70 × 2.50 m drive-in bay and a compatible teardrop caravan. Box Cavalli 7×3 has a central illustrative stall divider, split doors and a bare floor. Pescara 6×4 has the published 60 cm front overhang and all five windows. Shelter framing, stall layout and unlisted placements are visual estimates. Existing projects keep their saved structure and use the new geometry when a corrected catalog preset is loaded.

## Catalogue exceptions and open V4 items

- `casetta-3x3-70-portico-4`: the product page lists a 7100 cm width by mistake. The template uses a 3 × 3.7 m room with a 4 m open left porch; the slatted porch screen is not modelled.
- `fioriera-12x12`: a planter has no walls or roof, so its card cannot be customized.
- Not implemented from the V4 brief: motion for imported door models and sliding doors, wall/object alignment snapping, furniture collision checks, selecting the roof, floor or extension in 3D, a command palette, forest or countryside environments, bookmark sequence playback and adaptive quality settings.
