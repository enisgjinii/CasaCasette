# CasaCasette implementation report

Date: 24 October 2026

## Delivery baseline

- Starting branch and commit: `main`, `8b7e0d41332a5be13d382072de18c4233c5cf8eb`.
- Implementation commit: `c95ac4e40c115ad5287dc38ccbaa64318e022cb0` (`Fix extension access, roofs, quantities, and routing`).
- The implementation commit was pushed to `origin/main`; at push verification, local `HEAD` and `origin/main` matched.

## Completed implementations

- Door/extension validation now allows an entrance to open onto its attached deck. When a front railing is enabled, validation checks that its rendered entry gap clears the full doorway span and only reports a conflict when the gap misses the door.
- Flat, lean-to and gable extension roofs now use different rendered geometries. Gable covers use two sloped roof planes, ridge trim, rakes/eaves and roof rafters with edge support posts.
- Extension roof area now accounts for the selected roof type and rendered overhang. Railing quantity subtracts the actual front entry gap and rail insets.
- Connected roof pitch accounts for the wall height, roof overhang, deck elevation/thickness and roof slab. Clearance below the 2.05 m demo target is a visible warning, including when the cabin wall itself is too low to achieve it; no structural guarantee is made.
- The demo pricing administration page exposes the existing editable deck, roof, railing and post rates in Italian and English.
- Added Vercel SPA fallback routing to serve the existing Vite entry for React Router deep links while keeping the deployment's existing project/domain/protection settings untouched.
- Updated the walkthrough, scope, pricing, geometry, feature and asset-rights notes to match current behavior and constraints.

## Critical bugs repaired

- Removed the false error for any doorway sharing an attachment wall interval with an extension. The reported collision now corresponds to a railing entry gap that blocks the doorway.
- Fixed the renderer path that displayed a lean-to-like slab for a selected gable extension roof.
- Corrected extension quantities so flat and gable roof area, railing length and corresponding indicative price inputs match their rendered geometry more closely.
- Identified and addressed a live `/configurator` direct-navigation 404 with a Vercel rewrite.

## Architecture and UI changes

- Roof/railing quantity calculations stay in the pure geometry domain module; validation remains domain-level and independent of React Three Fiber.
- Existing pricing-store validation and persistence are reused for the new extension rate controls.
- Both locales now explain door-access conflicts and low headroom advisories.

## Performance measurements

- Production build transforms 3,190 modules.
- Three/R3F chunk: 1,191.81 kB raw, 330.63 kB gzip. This pass did not reduce that chunk; it remains a material load-size limitation.
- Build duration reported locally: 517 ms. This is a build measurement, not a runtime performance benchmark.

## Verification

- `npm ci`: succeeded; 362 packages audited, 0 vulnerabilities. npm reported one pending install-script approval notice for `fsevents`.
- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm test`: 15 test files, 150 tests passed.
- `npm run build`: passed; Vite production build completed.
- `git diff --check`: passed before commit.
- Live pre-fix smoke check: `https://casacassete.vercel.app/` returned HTTP 200 and `/configurator` returned Vercel HTTP 404.
- Visual browser QA of the new roof shapes and authenticated customer workflows was not performed in this pass. Automated tests validate domain behavior and build output; they do not establish the visual correctness of every 3D angle or device.

## Deployment

- Vercel project: `enisenisnisis-projects/casacassete`.
- Production alias: `https://casacassete.vercel.app/`.
- Implementation deployment `dpl_GBKgFsW2ZC1qjVTVyjfUYYKCaWwV` reached `READY` and aliases the production domain after commit `c95ac4e` was pushed.
- Production route smoke checks returned HTTP 200 for `/`, `/configurator`, `/preventivo`, `/admin/pricing` and `/debug/models`. Before this deployment, `/configurator` returned Vercel 404.
- The deployment-specific URL redirected to Vercel SSO; the stable production alias served the smoke-checked routes. Existing protection behavior was preserved.

## Remaining issues and external dependencies

- All prices, rates, dimensions, headroom thresholds, compatibility rules and technical-review limits remain demonstration values. The CasaCasette pricing workbook and approved rate/rounding rules are not available in this repository.
- Manufacturer drawings and construction rules are still required to establish physical compatibility, attachment details and structural suitability. The warning is advisory; no certification is claimed.
- Commercial rights for the imported CabinPlanner model/texture data remain unverified. This pass did not add or publish new model assets.
- The quotation contact form remains browser-local; real lead delivery requires an approved backend/CRM/email destination and privacy/data-retention requirements.
- The pricing admin remains a local demo without authentication and is not suitable for confidential production costs or public production use.
- Official CasaCasette logo/photography and production branding approval remain outstanding.
- The repository is a proof of concept, not a commercial launch-ready system. The 3D chunk remains large, and visual/mobile browser QA is still required before client approval.

## Next actions

### Before client approval

1. Review the extension roof shapes and entrance cases visually in the intended demo browser and target devices.
2. Ask CasaCasette to confirm the supported dimensions, roof/extension rules and representative opening combinations.
3. Obtain written asset-use permission or replace unlicensed reference models with approved assets.

### Before commercial launch

1. Map the supplied pricing workbook into versioned, tested pricing rules.
2. Move price authority and confidential cost data behind authenticated server-side APIs; add roles and audit history.
3. Implement consent-aware lead delivery to the approved CRM/email endpoint and an approved quotation format.
4. Complete manufacturer engineering review, privacy review, accessibility audit and real-device visual/performance QA.
5. Verify the deployed Vercel protection/access policy before any public customer rollout.
