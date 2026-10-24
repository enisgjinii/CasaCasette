# CabinPlanner 3D Model & Texture Recovery

Recovered on 2026-10-23 from publicly accessible 3D assets and their OBJ/MTL reference paths.

## Structure
- `assets/` — 69 original OBJ and 41 original MTL downloads, plus texture images recovered under their original relative directory names. Original OBJ/MTL text was not changed.
- `textures/` — 16 conveniently collected JPG textures, one per requested filename.
- `import-ready/` — separate copies of 69 OBJ models, 41 MTL files, and the required texture subdirectories. MTL texture separators were normalized from Windows backslashes to forward slashes, and OBJ `mtllib` filenames were updated to locally available material files.
- `catalog.json` — model metadata including size and type.
- `texture_final_report.json`, `texture_recovery_report.json`, `import_ready_report.json` — recovery and mapping details.

## How to use
Import any `.obj` from the `import-ready/` directory in Blender or load it through Three.js `OBJLoader`. Its updated `mtllib` header references an MTL in the same directory. For Three.js, use MTLLoader to load the corresponding MTL file; refer to the OBJ's `mtllib` line. Keep the texture subfolders intact, as MTL files refer to them by relative path.

## Verification
- 16 out of 16 requested JPG filenames are present in `textures/`.
- 136 out of 136 distinct texture map paths referenced by the downloaded MTL files resolve to local files in `import-ready/`.
- 69 out of 69 OBJ models have an available referenced MTL; material names match definitions after mapping.
- This validates file references, not rendered visual equivalence or geometry integrity.

## Provenance & known exceptions
- **15 texture filenames:** Recovered from CabinPlanner's publicly accessible server. Duplicate same-name references in unavailable folders were populated using the recovered corresponding filename.
- **Floorboards - 03 -opt.jpg:** Not available at the referenced CabinPlanner URL. A same-named JPG was recovered from a different public architectural document archive: https://fra1.digitaloceanspaces.com/tedas/procurements/284099/documents/Floorboards%20-%2003%20-opt.jpg. Its identity with CabinPlanner's missing file is **not verified**.
- **85.obj:** The supplied catalog's `85.mtl` defines none of the material names used by the model. The import-ready copy references `84.mtl`, a nearby window variant defining all four material names. Its original appearance is **not verified**.
- Publicly accessible downloads do not establish a license for commercial redistribution or incorporation in a client-facing product. Check rights/permission before production use.

For exact provenance, inspect the JSON reports. Recovery scripts are safe to rerun and were kept alongside them.
