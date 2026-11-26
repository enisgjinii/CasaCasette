# Agent Guide for CasaCasette

This file gives coding agents project-specific context and working rules for this repository. Read it before making changes. The root `README.md`, `DEMO_SCOPE.md`, `CLIENT_DEMO.md`, `PRICING_ENGINE.md`, and `docs/FEATURE_STATUS.md` provide additional product and implementation context; check the relevant document before changing a feature described there.

## 1. Project purpose and product boundary

CasaCasette is a private proof-of-concept parametric wooden-cabin configurator built by ANEN Builds for a CasaCasette demonstration. It is not the official CasaCasette production configurator. Its displayed prices, limits, construction rules, and technical-review thresholds are placeholders. Never describe an estimate as an official offer, assert structural safety, or present demo rates as real manufacturer prices.

The product's main job is to let a user shape a cabin, inspect it in a 2D plan and 3D view, add openings and optional features, understand derived quantities and indicative demo pricing, and produce a quotation preview. Favor a coherent, complete single-floor user workflow. Do not expand the product into new floors, additional storeys, or broader building-management features unless a later explicit request asks for that. The repository contains legacy and optional multi-floor domain code and tests; this fact does not make multi-floor expansion part of the current task. Preserve existing saved data carefully and do not destructively remove compatibility code merely to enforce a narrower feature scope.

## 2. First steps for every task

1. Read this file and inspect the relevant source, tests, and documentation before editing.
2. Check `git status --short` and `git diff` first. Treat existing user changes and untracked files as user-owned. Do not overwrite, delete, reformat, or stage them unless the task requires it.
3. Locate the source of truth for the behavior. Domain calculations belong in `src/domain`; React components should present and edit those domain values rather than reimplementing the rules.
4. Follow neighboring conventions for naming, type shape, localization, error handling, and tests.
5. Make the smallest coherent change that completes the requested outcome. Do not broaden the product scope or refactor unrelated areas.
6. When verification is requested, run the narrowest relevant checks first, then the full checks if appropriate. Report what passed and any remaining limits honestly.

Do not claim that an action, check, or behavior occurred unless you observed its result. If the repository already satisfies the request, explain the evidence and avoid unnecessary changes.

## 3. Product and user-experience principles

- Keep the normal cabin workflow centered on one floor. Do not add controls, templates, marketing claims, or documentation that imply additional floors are required for the core experience.
- Preserve the distinction between a demo and a production system. There is no real quote submission backend, secure pricing administration, manufacturer-rule service, or account system.
- Prefer clear, accessible controls and concise explanations. Use the existing design language: warm neutral surfaces, CasaCasette green accents, Montserrat and Lato typography, rounded controls, and responsive layouts.
- Support the established Italian and English locales. User-facing text belongs in `src/lib/locales/it.ts` and `src/lib/locales/en.ts`, with typed keys exposed through `src/lib/i18n.ts`. Do not introduce hard-coded UI strings when a translated key is appropriate.
- Keep keyboard operation, visible focus, semantic labels, and reduced-motion behavior in mind. Do not trade accessibility for visual polish.
- Do not expose implementation details in the product UI unless users need them to make a decision. Keep technical caveats concise and understandable.
- Do not invent real-world structural guidance. Geometry validation in this prototype is a software constraint check, not engineering certification.

## 4. Architecture and source of truth

### Configuration and derived results

`CabinConfiguration` in `src/domain/cabin/types.ts` is the central configuration model. The project store owns the editable configuration. Geometry, validation, quantities, and estimates should be derived from that configuration, not copied into independent persisted state.

The intended calculation flow is:

```text
CabinConfiguration
  -> domain validation
  -> geometry and quantities
  -> pricing rules and rates
  -> estimate and line-item breakdown
```

Use integer-cent money helpers in `src/domain/pricing/money.ts` for financial arithmetic. Keep the pricing engine pure and keep demo-rate data visibly separate from production claims. Respect the documented markup convention and VAT ordering in `PRICING_ENGINE.md`.

### Important source areas

- `src/domain/cabin/`: configuration types, schemas, editing operations, snapping, and reference identifiers.
- `src/domain/geometry/`: cabin geometry, roofs, walls, openings, corners, quantities, and plan representations.
- `src/domain/validation/`: user-facing issue generation and technical-review advisories.
- `src/domain/pricing/`: pricing types, rules, calculation, money, schemas, demo values, and Excel mapping documentation.
- `src/domain/building/`: floor, partition, room, stair, and walkthrough domain code. Treat this as existing optional/legacy infrastructure; do not expand multi-floor capability under the single-floor project scope.
- `src/domain/footprint/`: rectilinear footprint operations and polygon calculations.
- `src/domain/furniture/`: furniture catalog and placement logic.
- `src/store/`: Zustand state, history, persistence coordination, viewer state, and project library.
- `src/components/editor/`: editor UI, plan tools, inspectors, and controls.
- `src/components/viewer/`: React Three Fiber rendering, scene composition, model loading, camera, and materials.
- `src/data/`: defaults, limits, templates, and generated catalog/library metadata.
- `src/lib/`: persistence, localization, downloads, formatting, sharing, and project helpers.
- `src/pages/`: route-level pages.
- `docs/`: scope, feature status, geometry notes, imports, reports, screenshots, and model audit.

### State and history

Make configuration edits through the project store in `src/store/projectStore.ts` or existing domain operations. Follow its commit/patch patterns so undo, redo, autosave, selection, and notices remain consistent. Avoid direct local component state for data that should survive navigation or participate in history. UI-only state belongs in the viewer or component state as appropriate.

When a store action rejects an invalid change, preserve the previous valid configuration and use the existing notice/validation pattern. Do not silently clamp or delete user-authored openings, walls, furniture, or footprint data unless the existing operation explicitly documents that behavior.

### Geometry and rendering

Keep domain geometry plain-data-first and independently testable. The viewer should convert domain shapes into meshes; it should not become a second source of geometric truth. When changing geometry, consider plan rendering, 3D rendering, quantities, validation, camera framing, exports, and persistence together. Account for openings and footprint bounds in every relevant calculation.

Avoid expensive or unstable per-frame allocations in React Three Fiber. Reuse established material, texture, geometry, and model-loading patterns. Preserve graceful fallback behavior when a model, texture, or WebGL capability is unavailable.

### Validation

Validation must distinguish configuration errors from advisory technical-review conditions. Keep issue codes stable where they are persisted, translated, tested, or consumed by UI. Update both locale dictionaries when adding visible validation text. Make validation rules deterministic and keep manufacturer-dependent values labeled as demo assumptions.

## 5. Persistence, compatibility, and user data

- Treat localStorage and downloaded project JSON as user data. Do not change schema shapes casually.
- Schema parsing and migrations live primarily in `src/domain/cabin/schema.ts`, pricing schema code, and `src/lib/storage.ts`. When changing a persisted field, define defaults and backward-compatible migration behavior.
- Ensure malformed input fails safely and reports a useful error. Avoid throwing through the UI for ordinary invalid files or corrupted storage.
- Preserve unknown-but-valid compatible data when editing unrelated fields where the current schema allows it.
- Share links, project-library records, quotation previews, and downloaded JSON are all serialization surfaces; check them when changing the configuration model.
- Do not destroy or silently flatten a multi-floor imported project as a side effect of focusing new work on one floor. If future requirements explicitly demand single-floor enforcement for imports, make the behavior deliberate, visible, and migration-safe.

## 6. Localization and copy

All user-facing product copy should use the localization system. Add matching keys in English and Italian in the same change. Keep keys grouped with related entries and preserve the string-union typing behavior. Use interpolation helpers for dynamic values instead of manual concatenation where practical.

Documentation may use English unless a document is explicitly Italian. Do not update screenshots or marketing claims to imply that demo functionality is production-ready.

## 7. Tests and verification

Tests use Vitest and Testing Library. Existing tests are colocated with domain code or live under `src/store` and `src/tests`. Add or update focused tests when a behavior or bug fix needs regression coverage, following repository conventions and using deterministic data.

Available commands from `package.json`:

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run dev
npm run preview
npm run models:build
npm run catalog:build
```

Do not run tests or other verification commands unless the user asks for testing or verification, or the task instructions explicitly require them. When the user asks to verify, prefer the narrow relevant check, then run typecheck, lint, tests, and build as useful. Report the actual command outcomes. Do not modify generated artifacts merely to silence a check.

If dependency installation is needed, respect the lockfile already used by the project and inspect the working tree first. `package-lock.json` is tracked; do not replace it or alter package-manager files as a side effect without a clear reason. Avoid routine dependency upgrades. A direct import of a transitive package should generally be declared directly if the dependency is missing from the declared package manifest.

## 8. Catalog, model assets, and generated files

`public/models/` contains runtime models and textures. Catalog classification is in `src/data/openingCatalog.ts`; generated catalog metadata and model library JSON are produced by the scripts documented in the README. Before changing a catalog entry, inspect its model path, metadata, texture references, and thumbnail behavior.

Do not copy the reference archive into the shipped runtime bundle. Do not rename or delete supplied model/texture assets without tracing references. Generated files should be regenerated only through their documented scripts when the source data changes, and resulting diffs should be inspected.

Fallback materials and model-load status are intentional. A missing optional asset should not make the entire configurator unusable. Keep archived/deleted catalog entries unavailable for new selection while allowing compatible saved projects to render when the existing loader supports them.

## 9. Pricing and quotation safeguards

- Treat demo pricing as invented data; keep it clearly identified as demonstrative.
- Do not convert an estimate into a promise, quote, or offer.
- Keep the admin pricing page local-only unless an explicit backend task is requested; it is not secure or authoritative.
- Ensure quantities derive from geometry and that monetary rounding remains consistent.
- When adding a rate or category, update pricing types, schema defaults, validation, calculations, admin UI, localization, documentation, and regression coverage as applicable.
- Quote/contact forms in the prototype must not imply that information is sent to CasaCasette unless a real, explicitly authorized integration is implemented.
- Preserve clear disclaimers and technical-review advisories.

## 10. UI implementation conventions

- Reuse shared controls in `src/components/ui/` and editor primitives in `inspectorParts.tsx`.
- Prefer small, focused components over large inline conditionals when a UI section has its own behavior.
- Preserve responsive behavior across desktop and narrow mobile widths; test layouts conceptually against the documented 320–1440 px range when working on layout.
- Avoid inaccessible clickable `div` elements. Use buttons, links, labels, and form controls with names and state attributes.
- Keep selection state and editor tools synchronized with the store. Ensure escape/cancel flows, undo/redo, and selection deletion remain sensible.
- Use existing animation libraries and reduced-motion conventions; avoid adding new animation dependencies for minor transitions.
- Do not make broad CSS rewrites to solve a localized layout issue.

## 11. Scope and known limitations

Consult `DEMO_SCOPE.md` and `docs/FEATURE_STATUS.md` for current capabilities and limitations. The repository includes areas that are intentionally experimental or simplified, including walkthrough controls, placeholder furniture geometry, rectilinear footprints, simplified interior walls, and demo pricing. Do not present these as certified or fully production-ready.

For the normal requested work, prioritize the single-floor cabin path and complete its existing flow end to end. A task is not complete merely because a control is visible: consider state updates, validation, persistence, undo/redo, 2D/3D display, quantities, quote output, localization, and documentation where relevant. Do not add more floors or multi-storey requirements as a way to make a task seem more complete.

## 12. Documentation expectations

Update documentation when a change alters user-visible scope, commands, limitations, data formats, or the client demo. Keep docs consistent with the implementation. Do not duplicate entire feature descriptions in multiple files; update the document that serves as the source of truth and add a short cross-reference when needed.

When documenting an incomplete feature, say what works and what remains, using concrete limits. When documenting a completed change, include the user outcome and any relevant configuration or command. Keep the proof-of-concept and demo-price framing intact.

## 13. Git and collaboration discipline

- Never discard unrelated changes or run destructive cleanup commands without an explicit need.
- Do not stage or commit unless asked.
- Do not rewrite history, force-push, or alter remote state unless explicitly requested.
- Keep changes localized and review the final diff for accidental generated, lockfile, or formatting churn.
- If the task is ambiguous, make safe progress that does not depend on the ambiguity, then ask a concise clarifying question only when the answer materially changes the implementation.
- Preserve the user's latest scope instruction: this project should focus on one floor unless the user later changes that requirement.

## 14. Completion report

At the end of a task, summarize:

1. What changed and why.
2. Which files or user flows were affected.
3. Which checks were run and their results, if requested or required.
4. Any meaningful limitations or remaining decisions.

Keep the report concise even though this guide is intentionally detailed. Do not claim that unimplemented behavior is complete.
