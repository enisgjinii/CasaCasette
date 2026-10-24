# Client demo walkthrough (for the presentation to Francesca)

Run `npm run dev` and open http://localhost:5173. Start from a clean state: in the configurator press **Ripristina progetto**, and in `/admin/pricing` press **Ripristina listino demo**.

## 3–5 minute sequence

1. **Introduction (20 s)** — "A proof of concept: parametric design, not a product picker. Prices are invented."
2. **Plan view** — default 5 × 4 m cabin. Type `700` in the *Larghezza* field (or click the top dimension on the plan): the cabin widens; the toolbar, details and price update.
3. **Resize by hand** — drag the right-hand handle of the plan; the dimensions follow.
4. **Wall 45 → 58 mm** — *Struttura → Pareti*. Geometry thickens and the price follows.
5. **Add elements** — in *Elementi → Finestre* drag a window onto the left wall (or click to add). Select it: edit size/position in cm in *Proprietà*; drag it along the wall or onto another wall.
6. **Validation** — type a position that overlaps the door: both turn red with a precise message; click *Correggi automaticamente*. (Undo with Ctrl+Z.)
7. **Roof** — *Struttura → Tetto*: *Monofalda*, choose the high side, change pitch or ridge height (they drive each other). In *Estensione*, compare flat, lean-to and gable covers. Low extension headroom is advisory and requires manufacturer review.
8. **Quotation** — price card → *Richiedi preventivo*: reference code, quantities, breakdown, disclaimer. In the **⋯** menu enable *Mostra costi e margine* (internal view).
9. **Admin** — **⋯** menu → *Listino dimostrativo*: change the 45 mm wall rate or one of the deck/roof/railing/post demo rates; the preview total changes instantly. Reset rates.
10. **Export / language / mobile** — PNG export in 3D, IT/EN switch, then resize to a phone width (the settings panel becomes a bottom sheet).

## What is safe to promise

- The approach: true parametric geometry, automatic quantities, an auditable pricing engine, editable rates, validation of openings.
- That their Excel logic can be translated into tested pricing rules once supplied.
- That admin and price authority will move server-side in the real product.

## Do not promise (yet)

- Any price, margin or structural statement ("this combination is safe" — only "requires technical verification").
- Specific door/window SKUs, sizes or the 70 mm wall option.
- Delivery dates, integrations (CRM/email), PDF on their template, or an exact feature list of the final product.

## Must be confirmed before pricing the full project

1. The Excel workbook (inputs, formulas, rounding, lookup tables) and who maintains it.
2. Real construction limits and thickness/span rules; available components and sizes.
3. Roof options beyond gable/mono-pitch, coverings, insulation, floor options, accessories to include in v1.
4. Hosting, authentication for admin, where leads go, languages, brand assets and photography.
5. Whether customers see prices, or only a request for a quote.
