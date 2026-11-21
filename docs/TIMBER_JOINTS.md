# Integrated timber corner geometry

## Audit and cause

The app uses React 19, React Three Fiber 9 and Three.js. `CabinModel.tsx` renders one memoized BufferGeometry per wall. `wallModel.ts` creates convex columns around resolved door/window holes; `buildGeometry.ts` extrudes those polygons inward from local z=0 to z=-wallThickness. No CSG or per-board React meshes are used.

`walls.ts` owns dimensions, roof profiles and wall frames. Front/back use rotations 0/π; left/right use -π/2 and π/2. Wall-local x runs along the exterior face and y is vertical. Previously front/back panels always owned the corner square, side walls stopped short, and `LogDetails.tsx` added an unrelated merged `CornerLogEnds` mesh. Resizing or beveling those additions could not change ownership of the actual wall junction.

Related paths: `types.ts`/`schema.ts` preserve configurations; `defaults.ts` creates projects; `projectStore.ts` owns edits/history; `openings.ts` resolves holes; `roofs.ts` builds roof slabs; `materials.ts`/`textures.ts` own cached finishes; `corners.ts` supplies plan projection bounds; `PlanView.tsx` presents the plan; `Scene.tsx` composes the viewer. Pricing uses domain quantities rather than visual mesh volume.

## Construction

`timberJoints.ts` supplies deterministic course spans. Both walls run through on every course, with full-height tails in both directions. At each intersection square, front/back own the lower half and side walls the upper half on even courses; odd courses reverse that ownership. These complementary half-height rebates partition the corner square exactly once. The geometry models half-laps, but not manufacturer-specific tongue-and-groove machining.

`wallModel.ts` clips existing opening-aware polygons to each course. Only outside end columns change length; opening coordinates remain intact. Gable and mono roof polygons retain their roof cuts. Exposed through ends receive small diagonal chamfers in the same polygon, not separate caps. `CabinModel.tsx` no longer renders a protruding corner overlay. Each wall stays one mesh, with longitudinal and sawn-end material groups. Grain scale on wall faces stays in world metres; end grain samples the supplied texture strip with course-local coordinates.

## Parameters

All values returned by `timberJointParameters(config)` are metres and are visualization defaults, not measurements inferred from a photograph:

| Parameter | Default | Meaning |
| --- | --- | --- |
| plankHeight | 0.1 | Global course pitch, matching the existing timber texture |
| plankThickness | wallThicknessMm / 1000 | Selected wall system |
| cornerProjection | 1.1 × thickness | Standard tail projection in both directions; widened slightly for more visible end grain |
| eaveSteps | 0.75, 0.5, 0.25 × thickness | Added projection on the three courses nearest each corner’s roofline, from top down |
| jointInset | thickness | Width of the intersection rebate |
| notchDepth | plankHeight / 2 | Complementary vertical half-lap depth |
| endShoulder | min(0.012, 0.4 × projection) | Sloping cuts at exposed tail tips |
| edgeBevelRadius | min(0.04 × thickness, 0.002) | Exposed end shoulder chamfer |
| jointClearance | 0 | Mating planes touch without visible gaps |

These are derived geometry parameters, not persisted fields or new UI controls. Altering course height requires corresponding texture alignment. Joint clearance and notch depth document the current exact-fit construction; nonzero clearances and different notch profiles are not implemented.

## Compatibility and limits

All four rectangular corners, wall sizes/heights, 28/35/45/58 mm walls, mono/gable roofs, finishes and existing openings use the same algorithm. Flush joints and notched L/T/U footprint wall runs retain their previous renderer. Saved schema, camera controls, rates, quote data, product data and opening positions are unchanged. Demo pricing continues to use nominal wall quantities; visual rebates/tails are not priced as manufacturing cuts.

The geometry is a compact blockhouse visualization, not a manufacturer fabrication model. It does not model internal tongue/groove machining, fasteners or a certified assembly. Existing wood textures and scene lighting limit photographic fidelity. Extreme configurations create more course polygons, but there remain four wall meshes and two material groups per wall, rather than a mesh per course. No broad performance benchmark has been completed.

## Verification

- Type checking, lint and production build pass.
- 20 focused corner/joint tests pass: all thicknesses, parity on all walls, exact single ownership of all four corner squares at bottom/middle/top courses, several heights, mono/gable profiles, nearby doors/windows, finite mesh coordinates and material groups.
- Full suite: 216 passed, 31 failed before the final additional joint test. Failures are in existing multi-floor/stair/floor-duplication scenarios; `levels.ts` caps floors at one while these tests request more. Those workflows were not changed for this task.
- Captured front, side, rear, top and 45-degree corner views. The visible tails are compact and integral to the wall courses. Exact photo equivalence, full mobile interaction coverage and manufactured notch fidelity are not claimed.

## Screenshot evidence

Artifacts are on this task host:

- Before: `/Users/enisgjini/.t3/userdata/browser-artifacts/browser-screenshot-localhost-mwq8tbfe-2cf91d64.png`
- After overview: `/Users/enisgjini/.t3/userdata/browser-artifacts/browser-screenshot-localhost-mwq8wop9-a5efe3a2.png`
- Front: `/Users/enisgjini/.t3/userdata/browser-artifacts/browser-screenshot-localhost-mwq8wx3c-0a283319.png`
- Side: `/Users/enisgjini/.t3/userdata/browser-artifacts/browser-screenshot-localhost-mwq8wxvn-8a748c31.png`
- Rear: `/Users/enisgjini/.t3/userdata/browser-artifacts/browser-screenshot-localhost-mwq8wyol-ef9e514c.png`
- Top: `/Users/enisgjini/.t3/userdata/browser-artifacts/browser-screenshot-localhost-mwq8wzi3-70905441.png`
- Corner: `/Users/enisgjini/.t3/userdata/browser-artifacts/browser-screenshot-localhost-mwq8x0n1-61604cd2.png`

## Files changed for this rebuild

`src/domain/geometry/timberJoints.ts`, `timberJoints.test.ts`, `wallModel.ts`, `corners.ts`; `src/components/viewer/CabinModel.tsx`, `buildGeometry.ts`, `LogDetails.tsx`; `docs/FEATURE_STATUS.md` and this document. Earlier working-tree edits were preserved.

Additional all-corner close-ups:
- Front-left: `/Users/enisgjini/.t3/userdata/browser-artifacts/browser-screenshot-localhost-mwq8zzxf-777756a1.png`
- Rear-left: `/Users/enisgjini/.t3/userdata/browser-artifacts/browser-screenshot-localhost-mwq9012w-7dbb4ac1.png`
- Rear-right: `/Users/enisgjini/.t3/userdata/browser-artifacts/browser-screenshot-localhost-mwq90248-2f9105c4.png`

Reference refinement: exposed tips now have a separate shoulder cut, while the outer board faces have fine geometric edge bevels. Integrated timber uses the supplied clean pine texture, retains finish tinting, and applies end grain only to vertical sawn faces. Sloping shoulders retain longitudinal grain. This avoids painted screw heads and black groove artifacts.
