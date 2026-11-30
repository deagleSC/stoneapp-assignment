# Answers

- **Name:** Supratik Chakraborty
- **Email** (the one you applied with): supratikofficial1@gmail.com
- **Phone** (optional): +91 8584832114

A few sentences each is plenty.

## 1. What did you need to research, and how did you do it?

I needed to learn how a countertop shop sells and prices a job before deciding what to draw.

**How shops sell.** Shops sell in stages: lead → quick estimate → slab yard → deposit → on-site template → slab layout → fabricate → install. This tool is the *estimate* step. A salesperson draws a rough plan to about ½″, often with the customer watching. It doesn't need to be a 1/16″ shop drawing, so I aimed for speed and explainability rather than CAD precision. Moraware's CounterGo turned out to be the closest real product, which confirmed the "draw it and price it" shape.

**How area is measured.** Area is the finished top, measured along the walls. The corner square of an L or U is counted once, sink cutouts are not deducted (the stone still comes off the slab), and the total is rounded up.

**How it's priced.** The most useful finding was that **retail shops quote an *installed* price per sq ft by material level**, for example Level 1 granite at about $40–60/sq ft. That price already includes template, fabrication, install and a standard edge. Premium edges are per linear foot. Cutouts, faucet holes, radius corners and seams are each, and small jobs carry a minimum.

I used web searches and read fabricator guides and estimating-software docs. I wrote down ranges and treated consumer cost sites as ballpark only. Sources:
- [Moraware CounterGo: how square footage is calculated](https://countergohelp.moraware.com/article/1216-how-sq-footage-is-calculated)
- [Slabwise: L-shaped square footage](https://slabwise.com/guides/how-to-calculate-square-footage-for-l-shaped-countertops)
- [HomeServe: granite grades and installed price](https://www.homeserve.com/en-us/blog/cost-guide/countertop-granite-grade)
- [Slabwise: cost to install countertop and sink (cutouts, edges)](https://slabwise.com/guides/cost-to-install-countertop-and-sink)
- [Slabwise: minimum job size](https://slabwise.com/guides/how-to-set-minimum-job-size-for-countertop-fabrication)
- [Slabwise: radius corners](https://slabwise.com/guides/what-is-a-radius-countertop-and-what-does-it-cost-to-fabricate)
- [Angi: mitered edges](https://angi.com/articles/miter-edge-countertop.htm)

## 2. How did you decide what to charge for, and how?

I charge the way the research says a shop quotes, so every line on the quote is something a salesperson could defend to a customer.

| Line | How it's charged |
|---|---|
| **Countertop** | Billed sq ft × installed rate by material group (granite $45/$60, quartz $55/$75, marble $90, quartzite $100; −$5 for 2 cm). Corners are counted once, cutouts are not deducted, and the area is rounded up to the next sq ft. |
| **Edge profile** | Linear feet of *finished* edges only × the profile's rate. Eased and bevel are included; ogee is $25/ft. Edges against a wall are never charged. |
| **Cutouts** | Each, by type. An undermount sink costs more than a drop-in because its rim is polished and the sink is mounted. |
| **Faucet holes, radius corners** | Each. Only outside corners where two finished edges meet can be rounded. |
| **Seams** | Estimated: one at each corner, plus one where a run is longer than a slab (granite about 116″ usable, quartz about 126″). Seams are moved at least 3″ clear of sinks, and they're labelled "estimated" because the real ones are set at slab layout. |
| **Backsplash** | 4″ by the linear foot; full height as extra stone at the installed rate |
| **Tear-out** | Per sq ft, optional |
| **Minimum job** | A top-up line to $650, because templating and install trips cost the same for a small vanity |

The rates are illustrative mid-market numbers picked from the published ranges. They're all in one `PRICE_SHEET` in `frontend/src/design/pricing.ts` with sources alongside. **On save, the total is stored as a snapshot**, because a quote a customer already holds shouldn't change silently. If today's prices differ, the editor says so.

## 3. How did you use AI? Where did it help, and how did you lead it?

I used Claude (Claude Code) throughout, working in phases with a written plan (`PLAN.md`). Each phase was implemented, tested, committed and tagged.

**Where it helped:**
- the geometry maths;
- scaffolding components and tests;
- a small browser-automation harness that types into the real inputs to check behaviour;
- reviewing screenshots after every UI change.

**Where I led it:**
- **I chose the model.** A counter is a chain of legs (length along the wall, depth, turn), not separate rectangle/L/U code. Angled corners and more than three legs come for free.
- **I made it check prices against sources** instead of inventing them. That research changed the pricing model to installed-per-sq-ft.
- **I set a constraint after a trial.** It first adopted shadcn/ui with Tailwind and React 19. I had that reverted as too large a change for this codebase, and asked for a small in-house design system instead.
- **I set the bar for the UI** (no page scroll, a three-column workspace, tabs on small screens, more padding) and made it verify each change with screenshots at four sizes.

The process caught real bugs:
- a seam drawn through a sink;
- an off-by-one in seam placement;
- the sample jobs' totals not matching the pricing (there's now a test that keeps them in step);
- older jobs opening as "unsaved";
- the drawing collapsing on tablets.

## 4. What would you ask an industry expert to check or improve this?

- **Pricing structure.** Is "installed price per sq ft by level, plus add-ons" how *your* shop quotes? Do you bundle the first sink cutout? Is a dollar minimum or a minimum sq ft more common?
- **Seams.** Per seam or per foot? Is a seam at every L/U corner a fair rule of thumb? How do you choose seam positions?
- **Material levels.** Sources say levels aren't standard between shops. How do you group stones, and do exotic slabs get sold by the whole slab?
- **Measuring.** Is "length along the wall, corners counted once" how your salespeople measure? How do you handle overhangs, waterfall ends and inside-corner radii?
- **Edges and thickness.** Are 2 cm tops still common, and do they always get a laminated edge?
- **The drawing.** Do these conventions (hatched walls, bold finished edges, centrelines, estimated seams) match how you sketch for a customer? What's missing that a templater would want?

## 5. What did you leave out, and what would you work on next?

**Left out on purpose:**
- freehand shapes and bumpouts;
- multiple pieces per job, such as an island (the data model already supports it; it needs UI);
- per-shop editable price lists;
- server-side pricing (the browser prices instantly and the server stores a snapshot);
- per-edge backsplash (one setting applies to every wall edge);
- undo/redo;
- dragging on the drawing to resize;
- warning about unsaved changes when leaving through an in-app link (reload and closing the tab are covered).

**Next, in order:**
1. An editable price list per shop, stored on the server, with quotes recalculated on the server so the stored total can be trusted.
2. Islands and peninsulas as extra pieces.
3. Drag handles on the drawing.
4. Slab layout: placing pieces on real slab sizes to count slabs and position seams properly.
5. A PDF quote with e-signature and deposit.

## How to run it

From a fresh unzip, with **Docker Desktop** running:

```
docker compose up --build
```

Then open http://localhost:5173. Nothing else is needed. The database is created on first run with two sample jobs.

**Without Docker** you need the .NET SDK 8+ and Node 20.19+ or 22.12+, in two terminals:

```
cd backend/CounterQuote.Api && dotnet run
cd frontend && npm install && npm run dev
```

**Tests:**
- Frontend: `cd frontend && npm test`. That runs 131 tests for the geometry, units, pricing, seams, cutout checks, editor actions and saving.
- Backend: `docker compose run --rm api dotnet test ..`, or `cd backend && dotnet test`. That runs 8 tests.

To start over, stop the app and delete `data/app.db*`.

## What we should know to evaluate it

**Try first:** open **Sample: Kitchen**.
- **Edit the drawing.** Click an edge to switch it between finished and against a wall, click the dot on an exposed corner to round it, and click the sink to move it.
- **Type lengths the way you'd say them:** `10'6"`, `10 6`, `126 1/2` or `25½`. ↑/↓ nudge by ½″.
- **Hover a quote line.** The drawing highlights what it charges for, which makes the price easy to explain.
- **Try a 135° corner:** set the corner angle in Shape. Try adding a leg, or switching the material and edge, and watch the quote lines change.

**Features you might miss:**
- New job starts from a shape (straight, L, U, vanity) already priced.
- Warnings for a sink too close to a corner, a cutout too deep, an overhang that needs support, and 2 cm stone without a thicker edge.
- Seams are kept clear of sinks.
- **Print** gives a one-page customer estimate.
- Cmd/Ctrl+S saves.
- The page itself never scrolls: three independently scrolling panels on desktop, and tabs on tablet and phone.
- Everything works from the keyboard.

**Known problems and limits:**
- Prices are illustrative.
- Seams are estimates.
- Leaving the editor through an in-app link doesn't warn about unsaved changes.
- In the printed quote, dimension labels are sized for the screen layout, so they print small.
- The Vite dev server in Docker occasionally misses a file change. `docker compose restart web` fixes it, and it only matters while editing code.

## Screenshots

In `docs/screenshots/`:

1. `1-editor.png`: the desktop editor. Hovering the edge line highlights the finished edges it charges for.
2. `2-jobs.png`: the jobs list with shape thumbnails in their stone, area and quote.
3. `3-phone-drawing.png` and `4-phone-quote.png`: phone layout with tabs.
4. `5-printed-quote.png`: the one-page customer estimate from **Print**.
