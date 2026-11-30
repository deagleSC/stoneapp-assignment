# Implementation plan: Draw a counter, quote a counter

The work is split into **phases**. Each phase is small enough to build, test and push on its own, and leaves the app in a runnable state. The workflow for every phase:

1. Implement the phase scope.
2. Run that phase's **test gate** (automated plus manual checks listed below).
3. Commit with the listed message, tag `phase-N`, and push to `github.com/deagleSC/stoneapp-assignment`.

Time budget is about 5 hours total. Phases 0–6 are the deliverable; Phase 7 is polish and hand-in; Phase 8 is stretch only.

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
| `frontend/src/api.ts` | `Job` type + fetch helpers | Phases 2, 6 |
| `pages/JobPage.tsx` | Placeholder | Phases 3–5 (becomes the editor) |
| `pages/NewJobPage.tsx`, `JobsPage.tsx` | Simple form and table | Phases 1, 6 |
| `index.css` | Small hand-written stylesheet | Phase 1 (replaced by Tailwind) |

Stack: React 18, TypeScript, Vite 6, TanStack Query, React Router 7; .NET 8, EF Core 9, SQLite.

### Local environment notes
- Node v26 is installed, which is fine for the frontend.
- **.NET SDK is not installed, and the Docker daemon isn't running.** Before Phase 6, either install the .NET 8 SDK (`brew install --cask dotnet-sdk`) or start Docker Desktop. Phases 0–5 are frontend-only and don't need either.
- **Docker:** only `frontend/src` is volume-mounted. Any change to `package.json`, `vite.config.ts`, `tsconfig.json` or `components.json` needs `docker compose up --build`.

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

Phase 4 includes 30 minutes to check 2–3 real fabricator price sheets before the default rates are fixed.

---

## 3. UI component library decision

### Requirements
Most of the value is in the **custom SVG drawing**, and no library helps there. Around it we need form and chrome components: buttons, inputs, select, segmented/toggle group (shape picker, thickness), tooltip (edge/corner hover info), popover (edit a cutout), card, table, badge, separator, toast (saved/failed), dialog (confirm delete). Requirements for the library:
- It looks polished with little effort, because UI/UX is evaluated.
- Accessible primitives.
- Small bundle, no runtime CSS-in-JS.
- Easy to customise.
- Runs from a fresh unzip, inside and outside Docker.

### Options considered
| Option | Pros | Cons | Verdict |
|---|---|---|---|
| **shadcn/ui** (Tailwind v4, components copied into the repo; CLI default primitives are **Base UI**, with Radix and React Aria as alternatives) | Polished, modern default look. Code is **owned**, so components can be tweaked, for example the dimension input. Accessible headless primitives. Only the components used are added. Widely recognised by reviewers. | Needs Tailwind v4 and an `@/` path alias. **Current components target React 19.** `forwardRef` was removed ([shadcn React 19 notes](https://ui.shadcn.com/docs/react-19), [Tailwind v4 changelog](https://ui.shadcn.com/docs/changelog/2025-02-tailwind-v4)). On React 18, trigger composition (Tooltip, Popover) wouldn't receive refs. | ✅ **Chosen**, with an upgrade to React 19 |
| Mantine | Very complete, including NumberInput and SegmentedControl. Good forms. No Tailwind needed. | Larger, with its own theming system. Its NumberInput doesn't help with feet-and-inches entry, which we must build anyway. | Good runner-up |
| MUI | Mature, huge component set | Heavy, Emotion runtime CSS-in-JS. The Material look feels consumer, not trade tool. | ✗ |
| React Aria Components | Best-in-class accessibility | Unstyled, so all the styling time is ours | ✗ for this timebox |
| Radix Themes | Pre-styled, no Tailwind | Less flexible, smaller ecosystem than shadcn | ✗ |
| Keep plain CSS | Zero setup | Slower to build tooltips, popovers and toasts well | ✗ |

### Decision
**shadcn/ui on Tailwind v4, initialised with the CLI defaults (Base UI primitives, `base-nova` style, neutral, Geist font, lucide icons), with React upgraded 18 → 19** in Phase 1.
- The React 19 upgrade is low-risk here. The app is three small pages, and TanStack Query 5 and React Router 7 both support React 19.
- Use the official Vite install guide ([ui.shadcn.com/docs/installation/vite](https://ui.shadcn.com/docs/installation/vite)): the `@tailwindcss/vite` plugin and an `@` alias to `src` in both `vite.config.ts` and `tsconfig.json`.
- Components to add, only these: `button input label select toggle-group card table badge separator tooltip popover dialog sonner`.
- Theme: neutral base with one accent colour. The drawing uses the same CSS variables so it matches light and dark.
- The SVG drawing stays hand-written. Shadcn's Tooltip and Popover are attached to SVG edges and cutouts for hover details and editing.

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

**Geometry** (`design/geometry.ts`, pure functions):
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

### 4.3 Pricing (`design/pricing.ts`, pure function)
| Line | Measure | Default (verified in Phase 4) |
|---|---|---|
| Material | billable sq ft (area + full-height splash, **rounded up**) × group rate | Granite G1 $40 · G2 $55 · Quartz G1 $50 · G2 $70 · Marble $85 · Quartzite $95 |
| Fabrication & install | billable sq ft × rate | $30 |
| Edge profile | lin ft of **finished** edges × rate | Eased, pencil, bevel included · Half bullnose $12 · Full bullnose $18 · Ogee $28 · Dupont $32 · Mitered $40 |
| Radius corners | each | $60 |
| Sink cutouts | each, by type | Undermount $250 · Farmhouse $225 · Drop-in $150 · Vanity $125 |
| Other cutouts | each | Cooktop $175 · Outlet $50 |
| Faucet holes | each | $35 |
| Seams (estimated) | each: `ceil(len / usableSlabLen) − 1` per leg, + 1 per leg joint | $100 |
| 4" backsplash | lin ft | $25 |
| Tear-out | sq ft | $12 |
| Minimum job | top-up line if subtotal < min | $750 |

- All rates live in one `PRICE_SHEET` constant, with source comments.
- **Not charged:** cutouts aren't subtracted from area, and wall edges get no profile cost.
- **Price on the frontend** for instant feedback. **Snapshot on save** (`QuoteTotal`, `AreaSqFt` columns + line items in JSON), so an issued quote doesn't silently change when rates change. The trade-off (it isn't recomputed server-side) is noted in ANSWERS.

### 4.4 Persistence
The design is saved as a **single `DesignJson` column** plus queryable scalar columns (`QuoteTotal`, `AreaSqFt`, `UpdatedDate`). Reasons:
- The design is a document that is always read and written whole.
- Child tables would need hand-written sync in `PUT`, because `SetValues` skips lists (see DEVELOPMENT.md).
- `version` allows future upgrades of the JSON.

---

## 5. Phases

### Phase 0: Repository and baseline ✅ (done with this plan)
**Scope**
- `git init` at the `counter-quote/` root, which is the folder that gets zipped. It already has `.gitignore` and `.gitattributes`.
- Add `.DS_Store` to `.gitignore`.
- Create a **private** GitHub repo `stoneapp-assignment` and push the untouched starter + `PLAN.md`.

**Test gate:** `git status` is clean, and the repo on GitHub shows the starter without `node_modules`, `bin`, `obj` or `data/app.db`.
**Commit:** `chore: import starter project and implementation plan` (tag `phase-0`)

---

### Phase 1: UI foundation (shadcn/ui + React 19 + Vitest) (about 40 min)
**Scope**
- Upgrade `react`, `react-dom`, `@types/react` and `@types/react-dom` to 19. Check that TanStack Query and React Router still work.
- Install Tailwind v4 (`tailwindcss`, `@tailwindcss/vite`). Add the `@` → `src` alias in `vite.config.ts` and `tsconfig.json`. Run `npx shadcn@latest init`.
- Add the shadcn components listed in §3.
- Replace `index.css` with Tailwind + theme tokens. Restyle the app header, `JobsPage` (shadcn Table) and `NewJobPage` (Card, Input, Select, Button) **with no change to behaviour**.
- Add `sonner` toaster at the root. Show the existing API errors as toasts or inline alerts.
- Add **Vitest** (dev dependency) with an `npm test` script, and one smoke test.

**Test gate**
- [ ] `npm run build` passes (tsc + vite).
- [ ] `npm test` passes.
- [ ] Manual: list jobs, create a job, open a job. Everything still works with the API running. Skip this if the API isn't available yet and note it.
- [ ] No React 19 warnings in the console.

**Commit:** `feat(ui): adopt shadcn/ui with Tailwind v4, upgrade to React 19, add Vitest` (tag `phase-1`)

**Status: ✅ done.** Notes from implementation:
- **Vitest is pinned to 4.x**, not 5.x. Vitest 5 requires Node ≥ 22.12, but the README promises Node 20.19+ works.
- **`shadcn init` was run with its defaults:** Base UI, the Nova preset (`base-nova`), neutral, Geist font, `cn` package, and `next-themes` for sonner. Under a pseudo-terminal the CLI stalls at "Preflight checks", so the default answers were passed as flags (`-b base -p nova`) in a non-interactive shell. Then `shadcn add` was run for the components.
- **Base UI vs Radix API differences to remember:**
  - there's no `asChild`; use the `render` prop, or style a `Link` with `buttonVariants(...)`;
  - `TooltipProvider` takes `delay`;
  - `Select.onValueChange` can pass `null`.
- The production bundle is a little over 500 kB (a Vite warning only). Split by route later if needed.
- Theme tokens are the generated ones in `src/index.css`, plus an extra `header` colour for the app bar.
- Verified: `npm test`, `npm run build`, `docker compose up --build` (`npm ci` on Node 22), `dotnet test` in Docker (2/2), and headless screenshots of all 3 pages.

---

### Phase 2: Domain core: types, units, presets, geometry (about 50 min)
**Scope (no UI)**
- `src/design/types.ts`: the types from §4.
- `src/design/units.ts`: parse `10'6"`, `10' 6 1/2"`, `126`, `126.5`, `10.5'`; format as `10′ 6½″`. Round to 1/16".
- `src/design/presets.ts`: `rect()`, `lShape()`, `uShape()`, `vanity()` with sensible defaults (§4.2).
- `src/design/geometry.ts`: outline, edges, corners, area, validation (§4.1).

**Test gate (Vitest)**
- [ ] Units: the parse/format round-trip; invalid input returns `null`.
- [ ] Rect 96×25.5 gives 17.0 sq ft.
- [ ] L of 120 + 84 at 25.5 gives `(120·25.5 + (84−25.5)·25.5)/144 = 31.6` sq ft, so the corner isn't double-counted.
- [ ] U area is correct. Mixed depths per leg work. A 135° turn gives a valid, non-self-intersecting outline.
- [ ] Edge keys stay stable when lengths change. Front-edge lengths are correct on L's inside corner.
- [ ] Validation flags depth ≤ 0, a too-short leg, a turn outside the range and self-intersection.

**Commit:** `feat(design): leg-chain geometry, units parser and shape presets` (tag `phase-2`)

---

### Phase 3: Drawing editor: draw rect, L and U (about 50 min) → *meets minimum #1*
**Scope**
- `components/CounterDrawing.tsx`: an SVG plan view.
  - Auto-fit viewBox.
  - Hatched wall edges and bold finished edges.
  - Dimension lines on legs (outside) and front edges (inside).
  - A 1′ grid or scale bar.
  - Validation problems highlighted.
- `components/DimensionInput.tsx`: shadcn `Input` + units parser. Commits on blur or Enter, and shows an inline error on bad input.
- `components/LegsEditor.tsx`: rows with length, depth and turn (L/R toggle + angle). Add or remove a leg.
- Shape preset `ToggleGroup` (Rect / L / U). Switching shape asks for confirmation if it would discard edits.
- `JobPage.tsx`: `useReducer` holds the `Design`. Geometry is derived with `useMemo`. Two-column layout (drawing + controls | quote panel placeholder). Local state only; no saving yet.

**Test gate**
- [ ] Vitest: reducer actions (`setLeg`, `addLeg`, `removeLeg`, `applyPreset`).
- [ ] `npm run build` passes.
- [ ] Manual: draw a rect, an L and a U; change dimensions and see the drawing update to scale; enter `10' 6"`; bad input shows an error; try a 135° leg.

**Commit:** `feat(editor): draw rectangle, L and U counters with live dimensioned plan` (tag `phase-3`)

---

### Phase 4: Pricing engine and quote panel (about 50 min) → *meets minimum #3*
**Scope**
- 30 min of research: check 2–3 published fabricator price sheets and material group levels. Adjust `PRICE_SHEET`; add a source comment per rate; save links for ANSWERS.
- `src/design/pricing.ts`: `quote(design, sheet) → { lines, netSqFt, billableSqFt, subtotal, total, warnings }` (§4.3).
- `components/QuotePanel.tsx`: sticky card showing:
  - area (net → billable);
  - lines as `qty × rate = amount`;
  - total and an effective $/sq ft;
  - warnings as badges.

**Test gate (Vitest)**
- [ ] Billable sq ft rounds up; cutouts are not deducted.
- [ ] Only finished edges are charged for the profile; the standard edge costs $0.
- [ ] Seam count: a 140" leg in granite gives 1 seam plus 1 per joint.
- [ ] The minimum-job top-up applies below the threshold and not above it.
- [ ] Hand-calculated L kitchen total matches the `quote()` output exactly.

**Commit:** `feat(pricing): itemised live quote based on researched shop pricing` (tag `phase-4`)

---

### Phase 5: Price drivers: material, edges, corners, cutouts, backsplash (about 60 min) → *meets minimum #2*
**Scope**
- `components/OptionsPanel.tsx`: Select for material group, toggle for 2cm/3cm, Select for edge profile, backsplash and tear-out.
- **Click an edge** on the drawing to toggle wall/finished. Tooltip shows length and state; focusable with `role="button"` and `aria-label`.
- **Click a convex exposed corner** to toggle square/radius. Radius corners are drawn as arcs.
- **Backsplash** per wall edge (none / 4" / full), drawn as a thin band.
- `components/CutoutsEditor.tsx`:
  - add a sink, cooktop or outlet;
  - Popover to edit type, leg, offset, size and faucet holes;
  - drawn as rounded rectangles with faucet dots;
  - delete.
- **Warnings:**
  - sink within 3" of a corner or end;
  - cutout doesn't fit in the leg depth;
  - leg longer than a slab (seam added);
  - 2cm material without a laminated or mitered edge;
  - unsupported overhang over 10".
- Draw estimated seams as dashed lines.

**Test gate**
- [ ] Vitest: reducer actions for edges, corners and cutouts; the cutout-fit warning; seam positions.
- [ ] `npm run build` passes.
- [ ] Manual: each control changes the right quote line and nothing else. Toggling an end from wall to finished adds its length to the edge line feet. Keyboard-only: Tab to an edge and press Enter to toggle it.

**Commit:** `feat(editor): materials, edge/corner toggles on drawing, cutouts and backsplash` (tag `phase-5`)

---

### Phase 6: Persistence, backend and list screens (about 45 min)
**Prerequisite:** .NET 8 SDK installed or Docker daemon running.

**Scope: backend**
- `Job`: add `DesignJson` (`""`), `QuoteTotal` (`decimal`), `AreaSqFt` (`decimal`), `UpdatedDate`. Add UTC conversion for `UpdatedDate` in `AppDbContext`.
- Migration `AddDesign` via `dotnet ef migrations add AddDesign`. Never hand-edited.
- Controller:
  - set `UpdatedDate` on create and update;
  - reject invalid JSON (`JsonDocument.Parse` → `ValidationProblem`);
  - reject `DesignJson` over 200 KB.
- Seeds: "Sample: Kitchen" is a quartz L with an undermount sink. "Sample: Bathroom" is a marble vanity with radius corners. The seed only runs on an empty DB.

**Scope: frontend**
- `api.ts`: new fields; `parseDesign` with a fallback to a default preset for old or empty rows.
- `JobPage`: load design → reducer. **Save** uses `PUT` with the full job, including the quote snapshot and keeping `Material` in sync. Also add:
  - an unsaved indicator and `beforeunload` guard;
  - toast on success or failure;
  - a "price sheet changed since saved" note if the recomputed total ≠ the saved one.
- `NewJobPage`: shape preset cards (Rect / L / U / Vanity) with mini thumbnails. Creating a job goes straight to the editor.
- `JobsPage`: columns for shape thumbnail, sq ft, quoted total and updated date.

**Test gate**
- [ ] `cd backend && dotnet test`. New xUnit tests:
  - design, total and area round-trip;
  - update keeps `CreatedDate` and bumps `UpdatedDate`;
  - invalid JSON returns 400;
  - the migration guard passes.
- [ ] `npm run build` and `npm test` pass.
- [ ] Manual:
  - create a job → draw → save → reload, and everything persists;
  - the list shows the total;
  - delete `data/app.db*` and restart, and the seeded samples show drawings.

**Commit:** `feat(jobs): persist design and quote snapshot; richer job list and new-job presets` (tag `phase-6`)

---

### Phase 7: Polish, delivery and ANSWERS.md (about 40 min)
**Scope**
- **Print view:** `@media print` keeps only the customer name, date, drawing and itemised quote, as a customer-facing quote.
- Empty, loading and error states throughout. Responsive layout (the quote panel stacks under the drawing on narrow screens). Focus rings and labels checked.
- `README` section on running tests. Fill in **ANSWERS.md** (research links, pricing rationale, AI use, expert questions, what's left out) and add 2–3 screenshots to `docs/screenshots/`.
- **Fresh-unzip check:** clone into a temp dir, `docker compose up --build`, and also the non-Docker path. Run the tests in Docker (`docker compose run --rm api dotnet test ..`).

**Test gate**
- [ ] Full checklist in §6 passes.
- [ ] The zip excludes `node_modules`, `bin`, `obj` and `data/app.db*`.

**Commit:** `docs: answers, screenshots, print view and final polish` (tag `phase-7`, `v1.0`)

---

### Phase 8: Stretch (only if time is left after Phase 7)
Each item is its own commit:
- Drag handles on leg ends to resize on the drawing (snap to ½").
- Multiple pieces per job, for example perimeter + island (already supported by the model).
- Editable price sheet in `localStorage`.
- Slab count estimate and a "charge by full slab" mode for exotic stone.
- Bumpouts (a depth change over a span of a leg).
- Undo/redo (a history stack in the reducer).

---

## 6. Final verification checklist
- [ ] `cd frontend && npm test && npm run build`
- [ ] `cd backend && dotnet test` (or the Docker equivalent)
- [ ] Rect, L and U drawn; dimensions edited with feet and inches; 135° leg; edges and corners toggled; 2 sinks; save → reload persists; total = saved total
- [ ] Hand-checked quote matches the app
- [ ] Edge cases: leg shorter than depth, sink wider than the leg, zero cutouts, minimum job
- [ ] `rm data/app.db*`, then `docker compose up --build` from a fresh clone; samples appear with drawings
- [ ] Keyboard-only walkthrough of the editor

## 7. Notes to collect for ANSWERS.md as we go
- **§1 Research:** sq-ft conventions, cutout and edge ranges, slab sizes and seams, minimums, sales flow. Links from §2 and Phase 4.
- **§2 Charges:** the §4.3 table plus what's *not* charged and why; the snapshot-on-save decision.
- **§3 AI use:** where it helped (scaffolding, geometry maths, cross-checking research) and where I overrode it (leg-chain model vs per-shape special cases; checking suggested prices against sources).
- **§4 Expert questions:**
  - seam placement;
  - waste vs full slab charging;
  - inside-corner radius pricing;
  - overhang support thresholds;
  - 2cm vs 3cm;
  - whether one sink cutout is bundled.
- **§5 Next:** server-side pricing, slab layout and nesting, per-shop price sheets, multi-piece UI, bumpouts, drag editing, PDF and e-signature.

## 8. Assumptions
- Imperial inches and USD. Prices are illustrative defaults, labelled as shop rates.
- One price sheet for the whole app; no auth or multiple shops.
- `Job.Material` stays a column, kept in sync with the design, so the list and API keep working.
