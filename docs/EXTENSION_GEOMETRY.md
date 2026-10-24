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
- 3D: `ExtensionModel` builds the deck (tucked under the wall), rim joists, ground legs when elevated, posts, rafters, and the optional flat slab, lean-to plane or two-plane gable roof with trim. Everything is procedural in the wall's local frame, then transformed with `wallFrame()`.
- Quantities: `extensionQuantities()` adds deck area, optional roof area, railing length and post count. These feed separate pricing rules under the `extension` cost category.
- Camera framing: `Scene` derives `FramingBounds` from `extensionPlanBounds()` and passes it to `CameraRig`, so the 3D view frames the cabin plus extension instead of clipping the deck.
- Dimension overlay: cabin dimensions are pushed outside the extension footprint, and the roof slope/rafter dimensions are hidden while an extension is attached (the ridge height moves to the side).

## Editing in the 2D plan

- Selecting the extension shows five handles in the wall's local frame: near edge, far end and the two far corners, plus the body of the deck for moving it.
- Dragging the body changes `offsetM` (sliding along the wall) and `depthM` (moving outward). The handle drags resize `widthM` and/or `depthM`; the opposite edge stays pinned until a limit is reached.
- Pointer positions are converted back with `planToWallLocal()` (the inverse of `wallToPlan()`), so the same maths works for all four walls regardless of their rotation.
- Updates go through the store's `updateExtension()`, so `clampExtension()` enforces limits, and undo/redo and autosave behave exactly as for other edits.
- Width, depth and offset dimensions are drawn in the extension's local frame and are read-only; numeric editing stays in the inspector.

## Assumptions

- The cabin footprint remains rectangular; the extension is an attached rectangle, not a general polygon.
- The 2D plan re-frames itself when the project or the presence of an extension changes, because the extension footprint can be much larger than the cabin.
- Deck starts at the outer face of the attachment wall (`dOut = 0`).
- Covered extensions use a lean-to roof by default, with the high edge at the cabin wall and the low edge at the front. The selected roof style is persisted and reflected in geometry and area quantities.
- A connected lean-to roof derives pitch from available wall height after deck elevation, deck thickness, roof slab thickness and 0.14 m roof overhang. It is recomputed from current depth on edit or load. Clearance below the 2.05 m demo target produces a technical-review advisory, not a structural guarantee. Flat covers stay level; gable covers use two sloped planes across extension width. Only independent non-flat roofs use the 0–35° slider.
- Roof covering follows the cabin roof unless `roofIndependent` is true.
- Railing top and bottom rails are split by the configured front entry gap. Quantities subtract that gap; a doorway can open onto the extension when its full span clears the gap, otherwise validation reports the railing access conflict.
- Stairs are not implemented in this version; the schema leaves room for them but no geometry or pricing is produced.
- Structural compliance is not claimed. Clearance and door-conflict checks are advisory/technical-review style warnings or errors, not certified engineering rules.
