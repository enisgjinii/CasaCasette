# Welcome page design QA

## Result: passed

Compared the updated welcome page against the supplied CasaCasette reference at a 1794 × 874 CSS viewport. The page now uses a restrained two-column layout, a smaller system-font headline, simple text links, and a clean interactive model panel. The Italian headline fits in two lines on desktop.

| View | Screenshot |
| --- | --- |
| Desktop, 1794 × 874 CSS px | `/Users/enisgjini/.t3/userdata/browser-artifacts/browser-screenshot-localhost-mwq7m9sw-0d39893f.png` |
| Mobile, 390 × 844 CSS px | `/Users/enisgjini/.t3/userdata/browser-artifacts/browser-screenshot-localhost-mwq7m349-a1a6e3de.png` |

Mobile inspection showed no horizontal overflow. Links, buttons, translated copy, tab semantics, and the manually interactive 3D viewer remain present. No design blocker was observed.

The browser logged existing Three.js deprecation and OBJ parsing warnings; the cabin model rendered in the preview. Automated tests and build checks were not run.

## Configurator sidebar

Simplified the editor settings panel into a solid white sidebar with a text-only tab row and lightweight section dividers. The settings controls and categories remain intact. Checked the Italian desktop and mobile layouts; all five tab labels fit at 390 px, and the page has no horizontal overflow. No browser errors were observed after the update.

| View | Screenshot |
| --- | --- |
| Desktop, 1794 × 874 CSS px | `/Users/enisgjini/.t3/userdata/browser-artifacts/browser-screenshot-localhost-mwq7rl2o-92357741.png` |
| Mobile, 390 × 844 CSS px | `/Users/enisgjini/.t3/userdata/browser-artifacts/browser-screenshot-localhost-mwq7r5dv-bea04a62.png` |
