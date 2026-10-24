# 3D model library audit

## Delivery note — 24 October 2026

This implementation pass did not add or re-publish source model assets. The existing asset inventory and visual caveats below remain applicable; commercial redistribution rights are still unverified and must be cleared before a public commercial launch.

Source: `~/Desktop/CabinPlanner-3D-Models/import-ready` — 69 OBJ + 41 MTL + the per-model texture folders (the original `assets/` folder and the flat `textures/` folder carry the same data). Re-run any time with `npm run models:build [sourceDir]`; it rebuilds `public/models/library/` (models, MTLs and de-duplicated textures) and `src/data/modelLibrary.generated.json`.

## What was checked

| Check | Result | What the app does about it |
|---|---|---|
| Units and axes | All models are centimetres, Z up (ArchiCAD/GDL export) | Rotated to Y-up and stretched to the opening |
| Bounding boxes | Include the frame, e.g. "850×1980" is really 95 × 211 cm outer | Catalogue sizes are the outer frame sizes, so a model fits its hole exactly at scale 1 |
| Facing direction | 8 models have their hinges / handles / flap on the wrong depth side | Detected automatically (`flipDepth`) so they face outwards |
| OBJ ↔ MTL pairing | 30 OBJ have no MTL of the same name; their `mtllib` points at files that were not supplied, or at the author's own drives (`E:\Dropbox\…`, `C:`) | Per-model MTL is rebuilt at import time from the model's own MTL plus the shared library (`MTL.mtl`, byte-identical to `w4 1300x1430.mtl`) |
| Material names | `85.obj` uses `GLASS-CLEAR`, `WOOD`, … while its MTL defines different materials; spelling differs in case | Resolved case-insensitively against the shared library — 0 undefined materials left |
| Textures | 16 image files referenced; now all supplied | A texture that is ever missing falls back to a procedural material; nothing renders broken |
| Special materials | `Glass*` / `stiklas` (glass), `GDLM*` (hidden shadow helpers), `Mtl-*` / `Anthracite` (metal) | Mapped to the app's glass, hidden, and metal materials |
| Mesh weight | 42 – 5 537 faces per model (largest: `alu_2200x4000`, 1.1 MB) | Loaded on demand only, parsed once and cloned |
| Opening limits | Every catalogue entry fits the app's size, height and sill limits | Door width limit raised 3.0 → 4.5 m (sliding doors are up to 4.1 m); covered by a test |
| Placement | Every entry can be placed in a large cabin without validation errors and is priced | Covered by a test |

## How the 69 models are used

| Use | Models | Count |
|---|---|---|
| Doors (single) | 76, 77, 78, 85, 84, 12, 134, d1, d2, d9, d10–d12 (+ _218 variants) | 17 incl. built-in |
| Double doors | 79, 81, 83, door 1850/1870, d4–d6 (+ _218) | 11 |
| Wide / glazed doors | door 1850×1400, d7, d8 (+ _218) | 5 |
| Garage doors | 22 (built-in, rotated 180° so the finished face points outwards), 24 (built-in, wooden), 23 | 3 |
| Sliding doors | alu 2200×1000/2200/3000/4000, Sliding 3000, Sliding HQ/PVC, Naujas 5 | 7 |
| French windows | w5, w7, w11, w12, w13 | 5 |
| Windows | w1, w2, w4, w8, w9, w10, 920×700v, Naujas 1–4 (+ 2 built-in procedural) | 13 |
| Strip windows | w6, w6a | 2 |
| Kiosk hatches (hole in the wall with a flap that folds down into a counter) | 135 (140 cm), 96 (96 cm); 136 is identical to 96 and not listed separately | 2 |
| **Not used: staircases / ladder** | 115, 119, 120, 121, 122, Stairs_Flexiblo_2633 | 6 |

`d3 850x1980`, `22` and `24` are the built-in presets (door, garage door, wooden garage door) so saved projects keep working.
The 6 stair/ladder models have no place in the editor yet (the brief has no stairs feature). They are imported into `public/models/library/` and can be wired up if you want terrace stairs.

## Textures

The import-ready export keeps one texture folder per model, and 6 same-named images differ slightly between folders (re-encodes), except `durims_horizontal.jpg` for the kiosk hatches (1.2 MB, higher quality). The build copies every distinct image once, by content hash, to `public/models/library/textures/` (24 files, 9.9 MB) and points each model's MTL at its own copy, so every model gets exactly the texture its folder supplied. A test checks that every texture reference exists on disk.

`bump_tex_wall.png` (cabin walls, wooden garage door) stays in `public/models/textures/`.

Notes from the recovery report: `Floorboards - 03 -opt.jpg` came from a different public source, and `85.obj` uses the materials of `84.mtl` because its own MTL defined none of its materials. Both are unverified against the original appearance.

## Known limits

- Prices per family are invented demo rates (garage doors: 508,62 € per piece).
- Models are stretched, not re-built, when you resize an opening, so large stretches distort frame proportions.

## Catalogue metadata and replacement (latest pass)

- `npm run catalog:build` reads the reference catalogue and the model library manifest and writes `src/data/catalogMeta.generated.json` plus `public/models/thumbs/<id>.png` (59 thumbnails for 69 models). A thumbnail is used only if every live (`is_deleted` = false) row for a model agrees on one icon; a model whose rows are all deleted is marked `archived` (`23`, `920x700v`, `w5-1500x1980`). Archived models still render in saved projects but are not selectable. The reference archive itself is not copied or served.
- Replacing a model keeps wall and centre. Size distortion (`scaleOf`) above 12 % is flagged in the inspector; an invalid result (e.g. a 2.09 m garage door in a 2.0 m wall) is flagged by validation and can be auto-fixed, never silently clamped.
- `/debug/models` shows per-model status. Not covered by a visual check: every one of the 62 selectable models at every viewport; the catalogue was inspected at 390, 768 and desktop widths.
