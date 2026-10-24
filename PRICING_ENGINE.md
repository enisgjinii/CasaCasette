# Pricing engine

**All rates below are invented demonstration data** (`src/domain/pricing/demo-pricing.ts`). They are not CasaCasette costs and are not derived from their catalogue.

## Pipeline

```
CabinConfiguration → validateConfiguration → calculateQuantities → PricingRule[] (costs, cents)
   → applyMarkup (per category) → VAT → PricingBreakdown
```

Code: `domain/geometry/quantities.ts`, `domain/pricing/{rules,calculate,money,schema}.ts`. No pricing logic exists in components.

## Inputs

Dimensions (m), wall thickness (mm), roof type/pitch/overhang/covering, openings (variant, size), glazing quality, floor thickness, optional accessories (wood treatment, gutters, shutters, installation).

## Quantities

| Quantity | Formula |
|---|---|
| Perimeter | 2 (W + D) (external) |
| Floor area | W × D |
| Gross wall area (per wall) | area under the wall's top profile over its outer length (gable ends include the triangle; mono-pitch walls are trapezoids) |
| Opening area | Σ clamped hole areas (never negative net area) |
| Net wall area | gross − openings |
| Cabin roof surface | Roof-specific derived area with cabin overhang included |
| Extension roof surface | Flat: projected roof area; lean-to: slope-corrected area; gable: both sloped planes; extension roof overhang included |
| Roof rise | gable: (W/2)·tan p; mono: span·tan p |
| Extension railing | Exposed front rail less the configured entry gap, plus both side rails |
| Gutter length | gable: 2 (D + 2o); mono: low eave length |
| Wall volume | net area × thickness (informational) |

## Demo rates and rules

| Rule | Quantity × rate |
|---|---|
| Walls | net wall m² × €/m² by thickness (28: 38, 35: 46, 45: 58, 58: 74) |
| Floor | floor m² × €/m² by floor thickness (19: 24, 28: 31) |
| Roof structure | roof m² × (gable 42, mono 36) |
| Roof covering | roof m² × (shingles 22, steel 34) |
| Doors / windows (9 families: single, double, wide, garage, sliding, french window, window, large window, strip window) | per opening: fixed € + €/m² of its family × area; windows × glazing multiplier (single 0.8, double 1.0, premium 1.35) |
| Wood treatment | net wall m² × 4.20 |
| Gutters | m × 18 |
| Shutters | per window × 85 |
| Installation | floor m² × 120 |
| Transport | flat 250 |

## Markup

Per category (walls 35 %, roof 30 %, floor 30 %, doors 40 %, windows 40 %, accessories 35 %, services 20 %), applied **per line**, rounded to cents:

- `on-cost` (default): `price = cost × (1 + p)` — "ricarico sul costo".
- `margin-on-price`: `price = cost ÷ (1 − p)` — "margine sul prezzo di vendita"; `p` must be < 100 %.

The customer view shows prices per category; the internal view (toggle) shows costs, total costs, commercial margin, effective margin.

## Tax

VAT (default 22 %, demo) is applied once to the marked-up subtotal: `total = subtotal + round(subtotal × VAT)`. Can be disabled in admin.

## Validation of rates

Rates 0–100 000, multipliers 0.1–5, markup 0–300 % (margin mode < 100 %), VAT 0–100 %. Invalid input is rejected and the previous value kept. Corrupted stored rates fall back to the demo list.

## Excel integration strategy

The workbook has **not** been supplied; nothing emulates it. Prepared:

- `PricingRule` interface — a spreadsheet formula becomes one rule over `CabinQuantities`.
- `domain/pricing/excel-mapping.ts` — expected inputs (cells to catalogue) and open questions.
- Tests with fixtures: add one fixture per spreadsheet scenario (inputs + expected total) and assert equality.
- Production path: rules and rates served by a protected API; the browser receives only results.

## Missing client information

See `OPEN_PRICING_QUESTIONS` in `excel-mapping.ts`: cost basis (m² vs m³ vs tables), roof waste factors, door/window price lists and sizes, markup structure, rounding rules, surcharges (transport by distance, oversize), VAT/incentive presentation, thickness × span restrictions, treatment of insulation/foundation, who maintains the workbook.
