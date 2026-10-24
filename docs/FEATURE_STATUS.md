# Feature status

## Implemented in this iteration

- Six data-driven starting templates (compact, garden office, studio, garden room, terrace, veranda).
- Local multi-project collection with SVG plan previews, rename, duplicate, delete and a 40-project cap.
- Project hub reachable from the top-bar menu and the welcome page; the normal save action also updates the collection.
- 2D extension editing: drag the extension to move it along the wall and outward, resize width/depth with handles, with live offset/width/depth dimensions.
- Tests for template validity, project-library persistence/upsert and the plan ↔ wall-local round trip.

- Optional exterior extension (terrace, covered veranda, covered porch, deck) in the domain model, schema, validation, quantities, pricing and UI.
- Extension controls in a dedicated inspector tab.
- 2D plan outline and 3D procedural geometry for the extension.
- Backward-compatible schema migration for v1 cabin configurations and v2 pricing configurations.
- Separate `extension` pricing category with demo rates.
- Tests for extension geometry, quantities, pricing, validation and migration.

## Existing capabilities preserved

- Parametric cabin geometry, openings, roofs, corner joints, materials, undo/redo, autosave, i18n, validation, pricing and quotation flow.

## Still blocked / future work

- Real manufacturer rules, limits and prices.
- Licensed CasaCasette assets and official brand assets.
- Real backend for quote submission and protected admin authentication.
- Stairs, furniture, multi-floor, IFC export and free-form footprints.
