# CabinPlanner source assets imported for CasaCasette — 23 October 2026

This is an **external reference dataset**, not official CasaCasette-supplied product or pricing data.

## Files added to this project

- `reference/cabinplanner/catalog-full.json` — all 724 rows from the supplied catalog, including product variants, prices, quality, flags and configuration parameters.
- `reference/cabinplanner/catalog.json` — the previously recovered 71-entry 3D model catalog.
- `reference/cabinplanner/catalog-asset-map.json` — all 69 distinct source OBJ filenames mapped to the existing app's normalized local OBJ/MTL paths.
- `reference/cabinplanner/catalog-validation.json` — machine-checkable inventory and missing-file checks.
- `reference/cabinplanner/assets/` — 69 original OBJ files, 41 original MTL files and their relative texture directories (source assets retained unchanged).
- `reference/cabinplanner/textures/` — convenient collection of 16 distinct requested texture filenames.
- `reference/cabinplanner/item_icons/` — 64 distinct icon previews downloaded from the catalog's `/shared/item_icons/` URLs, with original paths preserved.
- `reference/cabinplanner/item_icons_report.json` — thumbnail download results.
- `reference/cabinplanner/*report.json` — recovered source/material/texture mapping reports and caveats.

## Current viewer integration

The existing front end already contains the optimized, generated model library at `public/models/library/`:

- 69 normalized OBJ + 69 corresponding MTL files;
- 24 deduplicated texture images in `public/models/library/textures/`;
- 65 selectable opening presets (other source models, including stairs, are reference-only).
- `src/data/modelLibrary.generated.json` indexes all 69 models.

**Do not point runtime code directly at `reference/cabinplanner/assets`:** the originals may contain invalid `mtllib` paths or texture links. The runtime library was normalized and audited by `scripts/build-model-library.mjs`. This import did not overwrite the working runtime model files or pricing engine.

To verify the mapped models, see `docs/MODEL_AUDIT.md`, `src/data/openingCatalog.ts` and `src/data/modelLibrary.generated.json`. The 724 catalog rows are archival metadata, not a data model wired into the UI.

## Completeness

- 724 catalog rows: 633 rows reference 3D geometry; 91 do not (configuration options/parameters can have no OBJ).
- 69 unique OBJ paths, 41 unique MTL paths, 64 distinct icon image paths.
- All source OBJ paths and MTL paths exist in `reference/cabinplanner/assets/`.
- All 69 unique source model names resolve to the existing generated runtime library.
- All 64 referenced icon images are present locally.
- 45 source catalog rows are marked `is_deleted: true`; retained in the archival catalog; do not expose them by default in production.

## Limitations and required checks

1. Publicly accessible OBJ/MTL assets and product images **do not establish commercial reuse or redistribution rights**. Do not deploy these as CasaCasette's own licensed assets without permission.
2. All prices and option labels in this import are **from the source catalog**, not official CasaCasette pricing; do not mix them into `src/domain/pricing` or client quotes.
3. `Floorboards - 03 -opt.jpg` was sourced from a separate archive because the original was unavailable; visual identity with the intended texture is unverified.
4. `85.obj` uses a near-match `84.mtl` material definition in the normalized import; appearance is unverified.
5. Source OBJ geometry and textures are reference-verified, not guaranteed physically accurate or visually equivalent; inspect sample models in Cursor or Blender.
6. CasaCasette still needs official size/compatibility rules, model rights, actual pricing tables, authenticated admin, quote delivery and production QA. See `DEMO_SCOPE.md`.

## In Cursor

Open the project directory and open any `public/models/library/*.obj`. The existing AssetToolLabs 3D Mesh Viewer extension supports OBJ and is already installed on this Mac. Alternatively inspect the originals in `reference/cabinplanner/assets/`.

**Source:** `https://cabinplanner.eu` and the catalog uploaded on 23 October 2026.

## How the reference data reaches the app

Only `scripts/build-catalog-manifest.mjs` reads `reference/`. It emits a curated manifest (`src/data/catalogMeta.generated.json`, ~35 KB) and copies just the thumbnails needed by runtime models to `public/models/thumbs/`. The 724-row catalogue, original OBJ/MTL files and prices are not bundled or served; deleted rows are ignored.
