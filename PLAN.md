# Implementation plan: Draw a counter, quote a counter

The work is split into **phases**. Each phase is small enough to build, test and push on its own, and leaves the app in a runnable state. The workflow for every phase:

1. Implement the phase scope.
2. Run that phase's **test gate**: automated tests, manual checks and, for UI phases, the **UI quality gate** (§3.7).
3. Commit with the listed message, tag `phase-N`, and push to `github.com/deagleSC/stoneapp-assignment`.

Time budget is about 5.5 hours. Phases 1–6 are the deliverable; Phase 7 is polish and hand-in; Phase 8 is stretch only.

**Guiding rules**
1. **The UI must look and feel excellent.** It's a stated evaluation criterion, and the drawing is the product. Visual quality is planned work with its own phase and a gate on every UI phase, not an afterthought.
2. **Keep the change footprint small.** Stay on the starter's stack: React 18, plain CSS, the existing page structure. Add **no new runtime dependencies**. The only new package is **Vitest** (dev-only). We get polish from a deliberate design system in plain CSS, not from a library.

---

## 1. Context

### What we're building
A job screen where a countertop shop salesperson can:
1. Pick a starting shape (rectangle, L or U) and adjust each leg's length, depth and angle.
2. See a **to-scale plan drawing** with dimensions, and click edges and corners on it to set wall/finished and square/radius.
3. Pick material, edge profile, sinks/cutouts and backsplash.
4. See an **itemised, live price**, broken down the way a fabricator quotes.
5. Save the job and come back to it.

This is an **estimate drawing** (fast, about ½" precision, used to win the job). It is not a shop drawing or template (1/16", slab layout, used to cut). Seams and slab use are therefore *estimates*, labelled as such.

### Current codebase (baseline)
| Area | What exists | Changed in |
|---|---|---|
| `Models/Job.cs` | `Id`, `CustomerName`, `Material`, `CreatedDate` | Phase 6 |
| `Controllers/JobsController.cs` | GET all / GET one / POST / PUT; `SetValues` on scalars | Phase 6 |
| `Program.cs` | Migrates, seeds 2 sample jobs | Phase 6 |
| `Tests/JobsControllerTests.cs` | 2 xUnit tests; fails if a migration is missing | Phase 6 |
| `frontend/src/api.ts` | `Job` type + fetch helpers | Phase 6 |
| `main.tsx` (app shell) | Dark header + 960px main | Phase 2 |
| `pages/JobPage.tsx` | Placeholder | Phases 3–5 (becomes the editor) |
| `pages/NewJobPage.tsx`, `JobsPage.tsx` | Simple form and table | Phases 2 (restyle), 6 (features) |
| `index.css` | Small hand-written stylesheet | Phase 2 (becomes the design system) |

Stack, unchanged: React 18, TypeScript, Vite 6, TanStack Query, React Router 7; .NET 8, EF Core 9, SQLite.

### Local environment notes
- Node v26 locally, which is fine. Docker Desktop is running, so the backend is built and tested through Docker (`docker compose run --rm api dotnet test ..`). The .NET SDK isn't installed locally.
- **Docker:** only `frontend/src` is volume-mounted. Changing `package.json` or `vite.config.ts` needs `docker compose up --build`.
- **Screenshots for review:** headless Chrome (`--headless=new --screenshot --window-size=…`) is available and is used for the UI quality gate.

### History
Phase 1 originally adopted shadcn/ui + Tailwind v4 + React 19. **That was reverted** (commit `db0f5d0`) because the change footprint was too large for the value: new styling system, framework upgrade, about 20 generated files and a doubled bundle size. Visual quality now comes from the design system in §3.

---

## 2. Research summary (drives the pricing and UX)

- Shops **price by sq ft of finished top**, measured to the front edge including overhang. **L/U corners are counted once.** **Cutouts are not deducted.** Shops round up.
  [Moraware CounterGo: how sq ft is calculated](https://countergohelp.moraware.com/article/1216-how-sq-footage-is-calculated) · [Slabwise: L-shaped sq ft](https://slabwise.com/guides/how-to-calculate-square-footage-for-l-shaped-countertops)
- **Quotes are itemised:** material, fabrication, install, add-ons. Fabrication labour is about $40–100/sq ft. [Slabwise: fabrication & installation](https://slabwise.com/guides/countertop-fabrication-and-installation)
- **Edges:** standard eased, pencil or bevel is included. Premium profiles are about $10–40 per linear foot. Mitered is about $15–45 per linear foot plus material. [Angi: mitered edge](https://angi.com/articles/miter-edge-countertop.htm)
- **Cutouts:** drop-in sink about $100–200, undermount $200–400 (polished rim), cooktop or outlet $100–350, faucet holes each. [Slabwise: countertop + sink](https://slabwise.com/guides/cost-to-install-countertop-and-sink)
- **Standard dimensions:** 25½" deep base run; bar 12–15"; island 36–42". Slabs are about 120×60" (granite) and up to about 130×65" (jumbo quartz). Runs longer than a slab need a seam.
- **Minimum job charge** covers fixed template, install and setup costs.
- **Sales flow:** lead → quick estimate (this tool) → material pick in slab yard → deposit → on-site template → slab layout → fabricate → install. Moraware CounterGo is the closest existing product, a draw-and-quote tool for shops.
- **Who uses it:** a salesperson at a counter or on the phone, often with the customer looking at the screen. So the UI must be **fast for the operator** and **presentable to the customer**. That shapes the visual direction below.

Phase 4 includes 30 minutes to check 2–3 real fabricator price sheets before the default rates are fixed.

---

## 3. UI & visual design

### 3.1 Visual direction: "a clean shop drawing on a modern workbench"
- **The drawing is the hero.** It takes the largest area of the screen, is drawn with architectural conventions (hatched walls, dimension lines with tick marks, centrelines through sinks), and is **filled with a subtle texture of the chosen stone**. The customer sees *their* counter in *their* material, which is the emotional hook of a quote.
- **Calm, professional chrome around it:**
  - a warm-neutral palette (stone-like greys with a slight warm tint, not cold blue-grey);
  - one confident accent colour for actions and selection;
  - generous whitespace;
  - restrained borders and soft shadows.
- **Numbers are first-class.** Prices and dimensions use tabular figures and right alignment. The total is large and unmistakable.
- **Inspiration and references to look at in Phase 2 (15 min):**
  - architectural plan drawings, for dimension-line styling;
  - Moraware CounterGo, for domain conventions;
  - Stripe invoices and checkout, for itemised-price presentation;
  - Linear and Vercel dashboards, for spacing and restraint.

### 3.2 Design tokens (CSS custom properties in `index.css`)
| Group | Tokens |
|---|---|
| **Colour: neutrals** | `--bg` (warm off-white `#f7f6f3`), `--surface` (`#fff`), `--surface-2` (subtle panels), `--border`, `--border-strong`, `--text`, `--text-muted`, `--text-subtle` |
| **Colour: brand and state** | `--accent` (deep teal or ink-blue, AA on white), `--accent-hover`, `--accent-soft` (selection fill), `--danger`, `--warning`, `--success`, each with a `-soft` background |
| **Colour: drawing** | `--wall` (hatch), `--edge-finished`, `--edge-wall`, `--dim` (dimension lines), `--seam`, `--cutout`, `--selection` |
| **Type** | System UI stack (`ui-sans-serif, system-ui, -apple-system, "Segoe UI", …`). Scale 12 / 13 / 14 / 16 / 20 / 28 px. Weights 400 / 500 / 600. `font-variant-numeric: tabular-nums` on all numbers. A monospace or tabular style for dimension labels. |
| **Space** | 4-px grid: `--space-1…8` = 4, 8, 12, 16, 24, 32, 48, 64 |
| **Shape and depth** | `--radius-sm 6px`, `--radius 10px`, `--radius-lg 14px`; `--shadow-sm`, `--shadow` (soft, layered), `--ring` (focus ring: 2px accent + 2px offset) |
| **Motion** | `--ease` (`cubic-bezier(.2,.7,.2,1)`), `--dur-fast 120ms`, `--dur 200ms`. All motion is disabled under `prefers-reduced-motion`. |

No external fonts and no CDN requests. The app runs offline from a fresh unzip.

### 3.3 In-house UI primitives (`src/ui/`)
Small, typed and styled by `index.css`. Each one is about 20–60 lines.

| Primitive | Notes |
|---|---|
| `Button` | Variants `primary`, `secondary`, `ghost`, `danger`; sizes `sm`, `md`; `loading` state with a spinner; icon slot |
| `Field` | Label, control, hint and error text, with `aria-describedby` wired up |
| `Input`, `Select` | Native elements, restyled: consistent height, focus ring, invalid state, and a custom chevron for select |
| `Segmented` | A radio group styled as a pill switcher with an animated selection indicator |
| `Card` / `Panel` | Surface, header (title + actions), body |
| `Dialog` | Native `<dialog>` + `showModal()`. Backdrop blur, enter animation, Esc to close, focus returns to the trigger. |
| `Badge` | Neutral, accent, warning and danger tones |
| `Icon` | About 12 hand-picked inline SVG paths (plus, trash, sink, ruler, check, alert, chevron, print, undo, rotate…) in one file, so there's no icon dependency |
| `Swatch` | Material chip showing the stone texture, used in the material picker and the quote |
| `EmptyState`, `Spinner`, `Skeleton` | For loading, empty and error states |

### 3.4 Screen layouts
**App shell**
- Slim header: wordmark plus a small counter-outline logo mark (inline SVG) and primary nav.
- Content width 1200px for the editor, 960px for lists and forms.

**Jobs list**
- Header row with the title and a "New job" primary button.
- Table rows show a **shape thumbnail in material colour**, customer, material swatch with name, sq ft and **quoted total** (right-aligned, tabular), and a relative "updated" time.
- Row hover state; the whole row is clickable.
- Empty state with an illustration-style thumbnail and a call to action.

**New job**
- Centred card. Customer name, then **shape cards** (Rect / L / U / Vanity), each a large radio card with a thumbnail and a short caption ("Galley run", "Corner kitchen"…), then the material picker.
- One primary button, "Start drawing →".

**Job editor (main screen)**
```
┌ Rivera Kitchen  · Quartz G2  [● Unsaved]                 [Print] [Save] ┐
├──────────────────────────────────────────────┬──────────────────────────┤
│ [▭ Rect | L | U]  (segmented)   ⟲ Undo        │  QUOTE           sticky  │
│ ┌──────────────────────────────────────────┐ │  ┌ swatch Quartz G2 ┐     │
│ │                                          │ │  48.3 sq ft → 49 billed  │
│ │   DRAWING (stone texture fill, hatched   │ │  ─────────────────────── │
│ │   walls, dimension lines, sinks, seams)  │ │  Material      49 × $70  │
│ │                                          │ │  Fabrication   49 × $30  │
│ │                         [legend] [scale] │ │  Ogee edge   18.5 × $28  │
│ └──────────────────────────────────────────┘ │  Undermount sink   $250  │
│ ⓘ Front edge, leg 1 · 9′ 8½″ · finished       │  …                       │
│ ┌ Shape ─────┐ ┌ Material & edge ┐ ┌ Cutouts ┐│  ─────────────────────── │
│ │ leg rows   │ │ swatch picker   │ │ list +  ││  Total        $4,812     │
│ └────────────┘ └─────────────────┘ └─────────┘│  ≈ $98 / sq ft           │
│                                              │  ⚠ 1 seam estimated      │
└──────────────────────────────────────────────┴──────────────────────────┘
```
- The drawing gets about 65% width on desktop.
- The controls below it are grouped into three **panels** (Shape / Material & edges / Cutouts & extras), in a row on wide screens and stacked on narrow ones.
- The quote is a sticky right column. On narrow screens it becomes a **bottom summary bar** (total + "View breakdown") that expands.

### 3.5 Drawing visual spec (`CounterDrawing`)
- **Fill:** an SVG `<pattern>` per material, procedurally generated with no image assets:
  - granite: speckles;
  - quartz: fine uniform grain;
  - marble: a couple of soft veins as bezier strokes at low opacity;
  - quartzite: soft bands.
  
  Kept subtle (about 15–25% contrast) so the dimensions stay readable.
- **Walls:** a 45° hatch band drawn *outside* the back edges, as on architectural plans.
- **Edges:** finished edges as a 2.5px dark stroke, wall edges as a 1px muted stroke. Hover or focus shows an accent highlight with a soft glow; selection is a thicker accent stroke.
- **Dimension lines:** offset from the shape, with extension lines, tick or arrow ends, and labels centred on a small white pill so they never collide with the texture. Formatted `9′ 8½″`.
- **Corners:** radius corners drawn as true arcs. Clickable corners show a small dot handle on hover.
- **Cutouts:** sinks drawn as rounded rectangles with an inner bowl line and a dashed centreline. Faucet holes are small circles. The cooktop shows burner rings.
- **Seams:** dashed `--seam` lines labelled "seam (est.)".
- **Backsplash:** a thin tinted band along the wall edge.
- **Chrome inside the canvas:** a subtle dot grid every 12″, a scale bar, a compact legend (finished / wall / seam), and a "fit" button.
- **Errors:** invalid legs are shown in `--danger` with a dashed outline and an inline label, never a blank canvas.
- **Motion:** the shape morphs smoothly when dimensions change (a short CSS transition on the viewBox, or a 150 ms tween), and is skipped under reduced motion.

### 3.6 Interaction and UX details
- **Defaults give a correct quote with zero clicks** (§4.2).
- **Feet-and-inches input** accepts `10'6"`, `10 6`, `126`, `10.5'`, `126 1/2`. On blur it reformats to `10′ 6″`. Arrow keys step ½″ and Shift+Arrow steps 1″. Errors show inline under the field.
- **Edge and corner editing on the drawing:** click to toggle; Tab, Enter and Space work for keyboard users. An info bar under the drawing describes the hovered or focused item in words.
- **Live price feedback:** when a line amount changes, it briefly highlights (a 600 ms soft background fade), so the customer sees *what* changed the price.
- **Quote line ↔ drawing linking:** hovering "Ogee edge" highlights the finished edges, and hovering "Undermount sink" highlights the sink. This is cheap with shared keys and makes the price explainable. (Phase 5; stretch if short on time.)
- **Save status** in the header: "Saved ✓", "Unsaved changes ●" or an error with retry. Cmd/Ctrl+S saves, and a `beforeunload` guard protects unsaved work.
- **Print:** a clean customer quote with logo mark, customer, date, drawing, itemised lines and total, without the controls.
- **Accessibility:**
  - AA contrast;
  - visible focus rings;
  - every control labelled;
  - the drawing has `role="img"` and a text summary ("L-shaped counter, 2 legs, 31.6 sq ft"), with interactive SVG elements exposed as buttons.

### 3.7 UI quality gate (run on every UI phase: 2, 3, 5, 6, 7)
1. **Screenshots** with headless Chrome at **1440×900** and **390×844** (mobile) for every screen touched. Review them, and commit the final set in Phase 7.
2. **Checklist:**
   - [ ] Spacing is on the 4-px grid, alignment is consistent, and nothing touches an edge.
   - [ ] There is one clear primary action per view, and the visual hierarchy reads in about 3 seconds.
   - [ ] Every interactive element has hover, focus-visible, active and disabled states.
   - [ ] Loading, empty and error states are designed rather than default.
   - [ ] Numbers are tabular and right-aligned, units are consistent (′ ″ $ sq ft), and nothing shows as `NaN`, `undefined` or float noise (like `31.599999`).
   - [ ] Text contrast is AA, and the drawing is still readable with the texture on.
   - [ ] No layout shift when the quote updates, and long customer names truncate gracefully.
   - [ ] The keyboard-only path works, and reduced motion is respected.
3. **Fix before committing.** Visual bugs are bugs.

---

## 4. Core design decisions

### 4.1 A counter is a chain of legs
Rectangle, L and U are the **same model with 1, 2 or 3 legs**. Angled legs (an optional goal) only need a different `turn`, and more than three legs only need another entry.

```ts
type Leg = {
  id: string;
  length: number;   // inches along the wall (back edge), as shops measure
  depth: number;    // inches, wall to finished front edge (default 25.5)
  turn: number;     // degrees to turn before the next leg; +90 left, -90 right (ignored on last)
};
```

**Geometry** (`src/design/geometry.ts`, pure functions):
1. Walk the legs to build the **wall polyline**.
2. Offset each segment inward by its depth. Intersect adjacent offset lines to get the **front polyline**. This handles mixed depths and non-90° angles. Use a parallel-guard when |turn| < 5°.
3. **Outline** = back points + reversed front points. **Area** = shoelace ÷ 144. The corner is counted once by construction.
4. **Edges** have stable keys (`leg{i}.back`, `leg{i}.front`, `start.end`, `end.end`), so user choices survive dimension edits.
5. **Corners** have keys and interior angles. Only convex corners where two finished edges meet can be radiused.
6. **Validation:** depth > 0; legs long enough for their joints; 30° ≤ |turn| ≤ 150°; no self-intersection. Problems are shown inline and never crash.

### 4.2 Design document
```ts
type Design = {
  version: 1;
  pieces: Piece[];            // UI starts with one; model ready for island etc.
  materialId: string;
  thickness: '2cm' | '3cm';
  edgeProfileId: string;
  options: { tearOut: boolean };
  savedQuote?: Quote;         // snapshot at save time
};
type Piece = {
  id: string; name: string;
  legs: Leg[];
  edges: Record<string, 'wall' | 'finished'>;          // default back=wall, front=finished, ends=wall
  backsplash: Record<string, 'none' | '4in' | 'full'>; // wall edges only
  corners: Record<string, 'square' | 'radius'>;
  cutouts: Cutout[];
};
type Cutout = {
  id: string;
  type: 'undermount-sink' | 'dropin-sink' | 'farmhouse-sink' | 'vanity-sink' | 'cooktop' | 'outlet';
  legIndex: number; offset: number;  // centre, inches from leg start along wall
  width: number; depth: number; faucetHoles: number;
};
```
**Defaults give a correct quote with no clicks:** back edges on the wall, front edges finished, ends on the wall, and an undermount sink centred on the longest leg.

### 4.3 Pricing (`src/design/pricing.ts`, pure function)
*Revised in Phase 4 after research:* retail shops quote an **installed price per sq ft by material level**, which already includes template, fabrication, install and a standard edge. Add-ons are itemised on top. This replaces the planned separate "material" and "fabrication" lines.

| Line | Measure | Default |
|---|---|---|
| Countertop (installed) | billable sq ft (net area, corners once, cutouts **not** deducted, **rounded up**) × level rate | Granite G1 $45 · G2 $60 · Quartz G1 $55 · G2 $75 · Marble $90 · Quartzite $100 (−$5 for 2 cm) |
| Edge profile | lin ft of **finished** edges (rounded up) × rate | Eased, bevel: included · Half bullnose $10 · Full bullnose $16 · Ogee $25 · Dupont $30 · Mitered $40 |
| Radius corners | each (eligible corners only) | $75 |
| Cutouts | each, by type | Undermount $250 · Farmhouse $250 · Drop-in $150 · Vanity $150 · Cooktop $150 · Outlet $40 |
| Faucet holes | each | $35 |
| Seams (estimated) | 1 per leg joint + run seams where a leg exceeds the usable slab length, placed clear of cutouts | $150 |
| 4″ backsplash | lin ft of wall edges | $25 |
| Full-height backsplash | sq ft (18″ high) at the installed rate | |
| Tear-out | billable sq ft | $10 |
| Minimum job | top-up line if subtotal < minimum | $650 |

- Sources are in the header comment of `pricing.ts` and in §2.
- **Snapshot on save** (Phase 6): an issued quote doesn't silently change when rates change.

### 4.4 Persistence
The design is saved as a **single `DesignJson` column** plus queryable scalar columns (`QuoteTotal`, `AreaSqFt`, `UpdatedDate`). Reasons:
- The design is a document that is always read and written whole.
- Child tables would need hand-written sync in `PUT`, because `SetValues` skips lists (see DEVELOPMENT.md).
- `version` allows future upgrades of the JSON.

### 4.5 Frontend file plan
```
frontend/src/
  design/      types.ts · units.ts · presets.ts · geometry.ts · pricing.ts · reducer.ts · materials.ts (+ *.test.ts)
  ui/          Button · Field · Input · Select · Segmented · Card · Dialog · Badge · Icon · Swatch · EmptyState · Spinner
  components/  CounterDrawing · MaterialPatterns · LegsEditor · DimensionInput · OptionsPanel
               CutoutsEditor · CutoutDialog · QuotePanel · ShapeThumb · SaveStatus
  pages/       JobPage (editor) · NewJobPage · JobsPage
  index.css    tokens → base → primitives → layouts → drawing → print
```
Design state lives in a single `useReducer`. Geometry and quote are derived with `useMemo`. Nothing derived is stored, so the drawing and price can't get out of sync.

---

## 5. Phases

### Phase 0: Repository and baseline ✅
The starter + plan is pushed to a private repo `deagleSC/stoneapp-assignment` (tag `phase-0`).

---

### Phase 1: Domain core: types, units, presets, geometry (about 50 min)
**Scope (no UI changes)**
- Add **Vitest 4.x** as a dev dependency, with an `npm test` script. Version 4, not 5, because 5 needs Node ≥ 22.12 and the README supports Node 20.19+.
- `design/types.ts`, `units.ts`, `presets.ts`, `geometry.ts` (§4.1–4.2).
- `design/materials.ts`: material catalogue (id, name, group, rate key, and swatch colours for the texture generator).

**Test gate**
- [ ] Units: the parse/format round-trip, including `10 6` and `126 1/2`; invalid input returns `null`.
- [ ] Rect 96×25.5 gives 17.0 sq ft. L of 120 + 84 at 25.5 gives 31.6 sq ft (the corner counted once). U is correct. Mixed depths work. A 135° turn is valid.
- [ ] Edge keys stay stable when lengths change. Front-edge lengths are correct on L's inside corner.
- [ ] Validation flags depth ≤ 0, a too-short leg, a turn outside the range and self-intersection.
- [ ] `npm run build` passes. `docker compose up --build` still serves the app.

**Commit:** `feat(design): leg-chain geometry, units parser, presets and material catalogue` (tag `phase-1`)

**Status: ✅ done.** There are 71 tests, and they pass locally (Node 26) and in Docker (Node 22). Notes from implementation:
- **Turn convention:** walking along the wall, the counter is on the right. `turn = +90` is a normal inside corner (L/U). The **corner angle shown to users is `180 − |turn|`**, so "135°" means `turn = 45`.
- **Added `Piece.rotation`** (heading of the first leg). The U preset starts at −90° so it opens toward the viewer, as a plan view should.
- `Material.usableSlabLength` lives on the catalogue (granite 116″, quartz 126″, marble 110″), ready for seam estimates. `materialFromLegacyName` maps the starter's "Granite/Quartz/Marble" strings.
- Edge defaults are computed, not stored (`edgeState()`): front = finished, back and ends = wall. `Piece.edges` holds only overrides, so adding a leg never leaves stale defaults.
- The area is computed from unrounded points. Output points are rounded to 1e-6, with `-0` normalised, so tests and labels never show float noise.
- The parser accepts its own output (`10′ 6½″`, `3/16″`), so re-editing a formatted field works. Values round to 1/16″.
- `vite.config.ts` was left unchanged, because Vitest's default include already finds `src/**/*.test.ts`.

---

### Phase 2: Design system and app shell (about 50 min)
**Scope**
- 15 min looking at the references (§3.1). Settle the accent colour and texture style.
- Rewrite `index.css` as the design system: tokens (§3.2), base, and primitive styles.
- Build the `src/ui/` primitives (§3.3), including `Icon` and `Swatch`.
- Restyle the **app shell** (header with logo mark), the **Jobs list** (better table, empty and loading states) and **New job** (card layout, material picker with swatches). Behaviour stays the same; the shape cards come in Phase 6.
- Add a temporary `/dev/ui` route that shows every primitive in every state, for screenshot review. Remove it in Phase 7.

**Test gate**
- [ ] `npm run build` passes; the existing create and list flows still work through the API.
- [ ] **UI quality gate** (§3.7) on the shell, Jobs list, New job and `/dev/ui`, at desktop and mobile widths.

**Commit:** `feat(ui): design system tokens, UI primitives and refreshed app shell` (tag `phase-2`)

**Status: ✅ done.** 77 tests pass. The bundle is 245 kB (+18 kB). Notes from implementation:
- **Accent colour is deep teal `#0f6b61`** on warm neutrals. The header is light and translucent with a bottom border (replacing the starter's dark bar), with an L-shaped logo mark.
- **`ui/StoneTexture.tsx`** generates seeded SVG patterns per material: granite speckles, quartz grain, quartz-2 and marble veins, quartzite bands. `Swatch` uses it now, and the drawing will reuse it with a lower `strength`.
- **New job now saves the full material name** ("Quartz · Group 1"). `materialFromLegacyName` matches full names first, then the starter's "Granite/Quartz/Marble".
- **All pages share the 1200px container**, so content lines up with the header. Forms are centred at 600px.
- The fixes from the first screenshot review were:
  - swatches too faint and too similar;
  - captions truncated (now wrap to 2 lines);
  - New job title inside the card (moved out as a page `h1`);
  - list and header misaligned;
  - segmented controls stretching in grids;
  - loading buttons looking disabled;
  - a noisy logo;
  - material hidden on mobile list rows (now under the name).
- **Screenshot tooling:** headless Chrome won't go below a 500px viewport, so `/tmp/cq-shoot.sh` renders phone widths (<500) inside an iframe of the exact width.
- **Docker gotcha:** Vite's polling watcher in Docker once missed an edit and served a stale module. If a change doesn't show up, run `docker compose restart web`.
- Not yet reviewed visually: the open Dialog. It's covered by Phase 3's shape-switch confirmation.

---

### Phase 3: Drawing editor: draw rect, L and U (about 60 min) → *meets minimum #1*
**Scope**
- `CounterDrawing` + `MaterialPatterns`, per §3.5:
  - texture fill;
  - hatched walls;
  - finished edges;
  - dimension lines with pills;
  - dot grid;
  - scale bar and legend;
  - error rendering;
  - auto-fit.
- `DimensionInput` (§3.6), `LegsEditor` (rows with length, depth and turn via a Segmented L/R control + angle; add or remove a leg).
- Shape `Segmented` switcher (Rect / L / U) with a confirmation `Dialog` if switching would discard edits.
- `JobPage` editor layout (§3.4) with `design/reducer.ts`. The quote column is a placeholder; there's no saving yet.

**Test gate**
- [ ] Vitest: reducer actions (`setLeg`, `addLeg`, `removeLeg`, `applyPreset`).
- [ ] `npm run build` passes.
- [ ] Manual: draw a rect, an L and a U; edits redraw to scale; `10' 6"` is accepted; bad input shows an inline error; a 135° leg works.
- [ ] **UI quality gate:**
  - the drawing is legible at desktop and mobile sizes;
  - dimension labels never overlap on all three presets and the 135° case;
  - the texture doesn't hurt readability.

**Commit:** `feat(editor): dimensioned plan drawing with stone texture; draw rect, L and U` (tag `phase-3`)

**Status: ✅ done.** 86 unit tests pass, plus 25 browser interaction checks. The bundle is 271 kB. Notes from implementation:
- **The drawing works in inches.** A ResizeObserver gives inches-per-pixel, so labels, ticks and padding stay a constant pixel size at any scale, and strokes use `non-scaling-stroke`. Dimension labels sit on white pills.
  - Wall lengths are shown outside.
  - Front-edge lengths and end depths are shown on the open sides.
- **`MeasureInput`** accepts feet/inch text, commits on Enter or blur, and reverts on Esc. ↑/↓ step ½″; Shift steps 1′ for lengths and 1″ for depths. A rejected entry stays visible with an inline error until it's fixed, and focus is tracked in a ref so a blur doesn't wipe it.
- **Corner UI:** angle (30–150°) plus Left/Right. Internally `turn = ±(180 − angle)`.
- **Shape switching** asks for confirmation only after edits (an `edited` flag). The dialog focuses "Keep editing" via a new `data-autofocus` hook in `Dialog`.
- **Hovering a leg row** highlights that leg and its number badge on the drawing.
- **Removing a leg** renumbers edge and backsplash overrides and cutouts, and resets corner overrides.
- **The texture got a `grain` option.** The drawing uses fine grain (0.45) and lower strength, so it reads as stone, not polka dots.
- **The `/dev/ui` gallery now has drawing edge cases:** U, vanity, 135° corner, L with peninsula and cooktop, an invalid leg, and a 16′ galley. `?dialog=1` opens the dialog for screenshots.
- **Browser interaction checks** use a dependency-free Chrome DevTools Protocol script (kept outside the repo in `/tmp/cq-tools`). It types into the real inputs and presses Enter, Tab, Esc and the arrows. It also checks the area and dimension updates, dialog focus and Esc, and that there are no console errors.
- **Docker watcher again:** a second missed edit needed `docker compose restart web`.
- **Not done (deferred):** the shape-change morph animation, and the leg-length centreline dimension for sinks (Phase 5).

---

### Phase 4: Pricing engine and quote panel (about 50 min) → *meets minimum #3*
**Scope**
- 30 min of research: check 2–3 published fabricator price sheets and material group levels. Adjust `PRICE_SHEET`; add a source comment per rate; save links for ANSWERS.
- `design/pricing.ts`: `quote(design, sheet) → { lines, netSqFt, billableSqFt, subtotal, total, warnings }`.
- `QuotePanel`, styled like a well-designed invoice:
  - material swatch header;
  - area summary;
  - lines with a muted `qty × rate` and a strong amount;
  - a separator, then a **large total** and `≈ $/sq ft`;
  - warnings as soft badges.
  
  Changed amounts flash briefly. On mobile it becomes a bottom summary bar.
- Currency and number formatting helpers (`Intl.NumberFormat`), with no float noise.

**Test gate**
- [ ] Vitest: billable rounds up; cutouts aren't deducted; only finished edges are charged; the standard edge costs $0; seam count; the minimum-job top-up; a hand-calculated L kitchen total matches exactly.
- [ ] `npm run build` passes; the panel updates live.
- [ ] **UI quality gate:** the quote looks good with 3 lines and with 12; the mobile summary bar works.

**Commit:** `feat(pricing): itemised live quote based on researched shop pricing` (tag `phase-4`)

**Status: ✅ done.** 108 unit tests and 28 browser checks pass. Notes from implementation:
- **Research changed the model** (see §4.3). Sources:
  - installed price by level: [HomeServe](https://www.homeserve.com/en-us/blog/cost-guide/countertop-granite-grade), [Slabwise](https://slabwise.com/guides/average-cost-of-granite-countertops);
  - minimums of $300–900 or 15–35 sq ft: [Slabwise](https://slabwise.com/guides/how-to-set-minimum-job-size-for-countertop-fabrication);
  - radius corners $50–150: [Slabwise](https://slabwise.com/guides/what-is-a-radius-countertop-and-what-does-it-cost-to-fabricate);
  - seams $150–400 each or $20–40/lin ft (sources disagree).
  
  Sources noted that "level" isn't standardised between shops, which is a question for an expert.
- **`seams.ts`** puts a seam at each corner, splits runs longer than a slab, and **moves run seams at least 3″ clear of cutouts** while keeping every piece within a slab. The first screenshot showed a seam through the sink; a new test then caught an off-by-one in the slab-range maths.
- **`QuotePanel`:**
  - laid out like an invoice: swatch, area (net and billed), lines with `qty × rate · note`, a large total and an all-in $/sq ft;
  - warnings are shown in a soft panel;
  - changed amounts flash (keyed remount, skipped on first render).
- **Mobile:** a pinned total bar with "View breakdown". It hides itself when the full quote is on screen (IntersectionObserver).
- `/dev/ui` has a quote gallery: the default L, a fully loaded U (12 lines, warnings) and a below-minimum vanity.
- Default L: quartz G1 = **$2,195**, granite G1 = **$2,025** (the 120″ run exceeds a granite slab, so there's an extra seam).

---

### Phase 5: Price drivers: material, edges, corners, cutouts, backsplash (about 60 min) → *meets minimum #2*
**Scope**
- `OptionsPanel`:
  - material picker as **swatch cards** grouped by stone type, with the price group shown;
  - edge profile picker with tiny profile icons (cross-section silhouettes as inline SVG);
  - 2cm/3cm as Segmented;
  - backsplash and tear-out.
- On the drawing:
  - click or keyboard-toggle edges (wall/finished) and convex exposed corners (square/radius);
  - the info bar describes the hovered or focused item;
  - per-wall-edge backsplash.
- `CutoutsEditor` list + `CutoutDialog`: type cards with icons; leg, offset (DimensionInput), size and faucet holes; delete with confirmation.
- Warnings:
  - sink near a corner or end;
  - cutout doesn't fit;
  - seam added;
  - 2cm without a laminated edge;
  - unsupported overhang.
- Estimated seams drawn.
- **Quote line ↔ drawing hover linking** (§3.6), if time allows.

**Test gate**
- [ ] Vitest: reducer actions for edges, corners and cutouts; the cutout-fit warning; seam positions.
- [ ] `npm run build` passes.
- [ ] Manual: each control changes the right quote line and nothing else; the keyboard-only path works.
- [ ] **UI quality gate:** the dialog looks polished (backdrop, focus, Esc); swatches are recognisable; the drawing stays uncluttered with 2 sinks, a cooktop, radius corners and a backsplash.

**Commit:** `feat(editor): materials, edge/corner toggles on drawing, cutouts and backsplash` (tag `phase-5`)

**Status: ✅ done.** 123 unit tests pass, plus 14 new and 28 existing browser checks. Notes from implementation:
- **The drawing is interactive.** Edges have wide invisible hit lines, eligible outside corners have dot handles, and cutouts are buttons. All of them work with Tab and Enter/Space, and an info bar under the drawing describes the hovered or focused item.
- **Radius corners are drawn as real rounds.** The outline and the adjacent edges are trimmed by 3″.
- **The backsplash is drawn as a stone strip on the wall side.** One control sets it for every wall edge; per-edge differences show as "mixed".
- **`checks.ts`** flags cutouts that run into a corner square or end (with 3″ clearance), are too deep for the leg, overlap another cutout, or sit on a removed leg. It also flags overhangs over 10″. Warnings show on the cutout row, in the quote, and in amber on the drawing.
- **`freeSpot`** places a new cutout in the middle of the usable part of the longest leg, avoiding existing cutouts.
- **Quote lines and the drawing are linked:** hovering a quote line highlights what it charges for (finished edges, corners, cutouts, seams, backsplash).
- **Screenshot review fixes:**
  - edge-profile icons were unreadable (now zoomed in on the face);
  - a leg badge sat over the cooktop (badges now dodge cutouts);
  - the cutout dialog focused × because its draft arrived a render late (it's now remounted per cutout);
  - dialog inputs were shorter than the select.
- **Test harness fixes:** Chrome focus emulation, an SVG click helper, and selecting the open dialog when there are several.

---

### Phase 6: Persistence, backend and list screens (about 45 min)
**Scope: backend**
- `Job`: add `DesignJson` (`""`), `QuoteTotal` (`decimal`), `AreaSqFt` (`decimal`), `UpdatedDate`. Add UTC conversion for `UpdatedDate` in `AppDbContext`.
- Migration `AddDesign` via `docker compose run --rm api dotnet ef migrations add AddDesign`. Never hand-edited.
- Controller:
  - set `UpdatedDate` on create and update;
  - reject invalid JSON (`JsonDocument.Parse` → `ValidationProblem`);
  - reject `DesignJson` over 200 KB.
- Seeds: "Sample: Kitchen" is a quartz L with an undermount sink. "Sample: Bathroom" is a marble vanity with radius corners. The seed only runs on an empty DB.

**Scope: frontend**
- `api.ts`: new fields; `parseDesign` with a fallback to a default preset.
- `JobPage`: load design → reducer. **Save** uses `PUT` with the full job, including the quote snapshot and keeping `Material` in sync. Also add:
  - `SaveStatus` in the header;
  - Cmd/Ctrl+S;
  - a `beforeunload` guard;
  - a "price sheet changed since saved" note.
- `NewJobPage`: **shape radio cards** (Rect / L / U / Vanity) with `ShapeThumb`. Creating a job goes straight to the editor.
- `JobsPage`: shape thumbnail in material colour, sq ft, quoted total and relative updated time; whole-row click.

**Test gate**
- [ ] `docker compose run --rm api dotnet test ..`. New xUnit tests:
  - design, total and area round-trip;
  - update keeps `CreatedDate` and bumps `UpdatedDate`;
  - invalid JSON returns 400;
  - the migration guard passes.
- [ ] `npm test` and `npm run build` pass.
- [ ] Manual:
  - create → draw → save → reload, and everything persists;
  - the list shows the total;
  - delete `data/app.db*` and restart, and the samples show drawings.
- [ ] **UI quality gate** on the list, new job and save states (saving, saved and error, simulated by stopping the API).

**Commit:** `feat(jobs): persist design and quote snapshot; richer job list and new-job presets` (tag `phase-6`)

**Status: ✅ done.** 131 frontend tests, 8 backend tests and 55 browser checks pass. Notes from implementation:
- **The migration `AddDesign` was generated in Docker.** Existing rows keep their data. `UpdatedDate` defaults to year 1 for old rows, and the UI falls back to `CreatedDate` (`lastUpdated`), because migrations aren't hand-edited.
- **The API validates** that `DesignJson` is a JSON object (or empty), that it's at most 200 KB, and that totals aren't negative. It returns 400 ValidationProblem, verified over real HTTP as well as in unit tests.
- **Seed jobs (`Data/SampleJobs.cs`):** a quartz G2 L with a 4″ splash, radius corner, half bullnose and 2 faucet holes ($3,595), and a marble vanity ($1,405).
  - My first guessed seed totals were wrong. A frontend test (`seeds.test.ts`) now reads the C# file and checks the totals and areas against `quote()`, so samples can't drift. It's skipped inside the frontend container, where the backend isn't mounted.
- **`parseDesign`** falls back to an L in the job's material for empty, invalid or future-version JSON, and fills in fields missing from older saves.
- **Bug found by the browser checks:** pre-editor jobs opened as "Unsaved". The fallback design was generated twice with random ids, so the editor's copy never matched the saved one. It's now parsed once.
- **Save:** a header status (Saved / Unsaved / Saving / error), Cmd/Ctrl+S, a `beforeunload` guard, and Save that stays enabled after an error so you can retry. A "prices have changed since this quote was saved" note appears when today's total differs from the saved snapshot.
  - The error for a down API now says "The server isn't responding" instead of "Request failed (500)".
  - In-app navigation isn't blocked: `BrowserRouter` has no `useBlocker`. Only reload and tab close are guarded.
- **New job** has shape cards with stone-filled thumbnails, and creates the job already drawn and priced. **The jobs list** shows a thumbnail, area, quote total and relative "updated" time.
- **Veined stones use a 132″ texture tile in the drawing**, so the veins don't visibly repeat.
- **Browser checks** now create fresh jobs through the API so they don't depend on saved state. The dev DB was reset to the new seeds afterwards.

---

### Between Phases 6 and 7: workspace layout (requested)
**Status: ✅ done.**
- **The page never scrolls.** `html`, `body` and `#root` fill the viewport, and the header and page area are a grid. List and form pages scroll inside `.scroll-area`.
- **Desktop (≥1100px) editor:** a compact job bar, then three independently scrolling columns: options (340–400px), the drawing (fills the rest, with toolbar, info bar and legend pinned), and the quote (300–340px).
- **Tablet and phone:** the same panes as tabs (Drawing / Options / Quote · $total). This replaces the pinned mobile total bar.
- **The centred 1200px container was removed.** Content uses the full width with a 24px gutter (16px on phones).
- **The options column uses container queries,** so the legs editor and option grids reflow to the column's width, not the window's.
- **Bug found while checking:** on tablet and phone the drawing collapsed to zero height. The workspace grid assumed a price-changed alert row that is usually absent. It's now a flex column.
- **Verified:**
  - no page scroll in either direction at 1440×900, 1180×760, 820×1000 and 390×800 on the list, New job and editor (12 checks);
  - the Options and Quote tabs scroll on their own on a phone;
  - all 54 earlier browser checks still pass.

### Polish pass (requested)
**Status: ✅ done.**
- **A `--gutter` token** sets the page margins: 32px on desktop, 24px on tablet, 16px on phones. The header, job bar, panels and list pages all align to it.
- **The editor panes are floating rounded cards** with 16px gaps on the warm background. The job bar sits on the page (no white strip) with a bordered back button. The drawing canvas has a soft radial wash. Panels have subtle thin scrollbars.
- **The options column has roomier sections**, and the quote pane is the card itself, with no double border.
- **Materials are a single-column list in narrow columns**, so names no longer wrap. Tabs on tablet and phone are a segmented pill. Rotate is icon-only on phones, and "Not priced" no longer wraps.
- **Fixed during review:** the new 3-column rule overrode the tablet single-column rule. It's now scoped to ≥1100px.
- **Verified:** all 68 browser checks (layout 14, editor 28, Phase 5 14, save 12), 131 unit tests and the build pass. The dev DB was reset to the sample jobs.

### Phase 7: Polish, delivery and ANSWERS.md (about 45 min)
**Scope**
- **Design review pass:** screenshot every screen at both widths and fix the top 5–10 visual issues. Remove `/dev/ui`.
- **Print view:** a customer-ready quote (logo mark, customer, date, drawing, itemised lines, total, "Estimate, subject to template" note).
- Fill in **ANSWERS.md** and commit 2–3 screenshots in `docs/screenshots/`: the editor with an L in marble, the quote close-up, and the jobs list.
- **Fresh-clone check:** `docker compose up --build` and the non-Docker path; tests in Docker.

**Test gate**
- [ ] Full checklist in §6 and the UI quality gate on every screen.
- [ ] The zip excludes `node_modules`, `bin`, `obj` and `data/app.db*`.

**Commit:** `docs: answers, screenshots, print view and final polish` (tag `phase-7`, `v1.0`)

---

### Phase 8: Stretch (only if time is left after Phase 7)
Each item is its own commit:
- Drag handles on leg ends to resize on the drawing (snap to ½").
- Multiple pieces per job, for example perimeter + island.
- Editable price sheet in `localStorage`.
- Slab count estimate and a "charge by full slab" mode.
- Bumpouts.
- Undo/redo.
- Dark mode, since the tokens make it cheap.

---

## 6. Final verification checklist
- [ ] `cd frontend && npm test && npm run build`
- [ ] `docker compose run --rm api dotnet test ..`
- [ ] Rect, L and U drawn; feet-and-inches entry; 135° leg; edges and corners toggled; 2 sinks; save → reload persists; total = saved total
- [ ] Hand-checked quote matches the app
- [ ] Edge cases: leg shorter than depth, sink wider than the leg, zero cutouts, minimum job, very long customer name
- [ ] `rm data/app.db*`, then `docker compose up --build` from a fresh clone; samples appear with drawings
- [ ] Keyboard-only walkthrough; reduced motion; print preview
- [ ] Screenshots at 1440 and 390 widths reviewed

## 7. Notes to collect for ANSWERS.md as we go
- **§1 Research:** sq-ft conventions, cutout and edge ranges, slab sizes and seams, minimums, sales flow, who uses the tool. Links from §2 and Phase 4.
- **§2 Charges:** the §4.3 table plus what's *not* charged and why; the snapshot-on-save decision.
- **§3 AI use:**
  - where it helped: scaffolding, geometry maths, cross-checking research;
  - where I led or overrode it: the leg-chain model; checking prices against sources; **trying shadcn/ui and reverting it in favour of a small in-house design system**.
- **§4 Expert questions:**
  - seam placement;
  - waste vs full slab charging;
  - inside-corner radius pricing;
  - overhang support thresholds;
  - 2cm vs 3cm;
  - whether one sink cutout is bundled;
  - whether the drawing conventions match how they sketch.
- **§5 Next:** server-side pricing, slab layout and nesting, per-shop price sheets, multi-piece UI, bumpouts, drag editing, PDF and e-signature.

## 8. Assumptions
- Imperial inches and USD. Prices are illustrative defaults, labelled as shop rates.
- One price sheet for the whole app; no auth or multiple shops.
- `Job.Material` stays a column, kept in sync with the design, so the list and API keep working.
- Modern evergreen browsers. Native `<dialog>` and CSS nesting are fine to use.
