# Exterior extension geometry

## Model

An extension is an optional `ExtensionConfig` attached to one cabin wall (`cfg.extension`). It is a rectangular deck projecting outward from the outer face of that wall. Units are metres, as elsewhere in the domain.

Fields:
- `wall`: attachment wall (`front`, `back`, `left`, `right`)
- `offsetM`: distance from the wall's left outer corner to the extension's left edge
- `widthM`: extent along the wall
- `depthM`: projection away from the cabin
- `deckElevationM`, `deckThicknessM`
- `covered`, `roofStyle`, `roofPitchDeg`, `roofCovering`, `roofIndependent`
- `postCount`
- `railing`: enabled, height, entry gap

## Geometry

- Plan: `extensionPlanPoints()` returns the four deck corners in plan coordinates (origin at the cabin's outer top-left corner), derived from `wallToPlan()`.
- 3D: `ExtensionModel` builds the deck, supporting frame, posts, optional lean-to/flat/gable roof and railing procedurally in the wall's local frame, then transforms it with `wallFrame()`.
- Quantities: `extensionQuantities()` adds deck area, optional roof area, railing length and post count. These feed separate pricing rules under the `extension` cost category.

## Editing in the 2D plan

- Selecting the extension shows five handles in the wall's local frame: near edge, far end and the two far corners, plus the body of the deck for moving it.
- Dragging the body changes `offsetM` (sliding along the wall) and `depthM` (moving outward). The handle drags resize `widthM` and/or `depthM`; the opposite edge stays pinned until a limit is reached.
- Pointer positions are converted back with `planToWallLocal()` (the inverse of `wallToPlan()`), so the same maths works for all four walls regardless of their rotation.
- Updates go through the store's `updateExtension()`, so `clampExtension()` enforces limits, and undo/redo and autosave behave exactly as for other edits.
- Width, depth and offset dimensions are drawn in the extension's local frame and are read-only; numeric editing stays in the inspector.

## Assumptions

- The cabin footprint remains rectangular; the extension is an attached rectangle, not a general polygon.
- Deck starts at the outer face of the attachment wall (`dOut = 0`).
- Covered extensions use a lean-to roof by default, with the high edge at the cabin wall and the low edge at the front. Pitch is limited to 0–35°.
- Roof covering follows the cabin roof unless `roofIndependent` is true.
- Railing top rail is split by an optional entry gap on the front edge.
- Stairs are not implemented in this version; the schema leaves room for them but no geometry or pricing is produced.
- Structural compliance is not claimed. Clearance and door-conflict checks are advisory/technical-review style warnings or errors, not certified engineering rules.
