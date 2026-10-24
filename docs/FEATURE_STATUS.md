# Feature status

## Implemented in this iteration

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
