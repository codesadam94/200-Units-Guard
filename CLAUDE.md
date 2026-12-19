# CLAUDE.md: 200 Units Guard

Instructions for Claude Code. Read this first in every session.

## What we are building
A one-job web app for Pakistani households: from a photo of an electricity bill (or a typed reading), show how many units are left this month before losing protected status, and what crossing 200 units will cost.

Source documents, in priority order:
1. `TARIFF.md`: rules and rates. Never invent or "update" a rate. If something is missing, stop and ask.
2. `SPEC.md`: product, screens, maths, scope.
3. `TESTS.md`: expected numbers. The maths is not done until every case passes.
4. `DESIGN.md`: colours, type, components, the screen map and the prototype flow. The Figma prototype (link in DESIGN.md) is the visual reference. Match it.

## Hard constraints (event rules)
- Banao Express. Built only after Thu 17 Dec 2026, 10:00 PM PKT. Public repo, commit as you go.
- Commit at least every hour, small and meaningful messages (e.g. "Add unprotected cost function with slab lookup"). Never squash history.
- Must open from a link in a private browser window and on a phone. No install.
- Deploy to Vercel from the first hour. Every push to main deploys.

## Stack
- Next.js (App Router), TypeScript, Tailwind CSS.
- One server route `app/api/read/route.ts` sends an image to the vision model and returns JSON matching the schema in SPEC.md section 6.
- API key only in `.env.local` and Vercel environment variables. Never in code, never in a commit, never in client bundles.
- No database. No auth. Browser storage only, wrapped in try/catch.
- No extra libraries unless they remove real work. Ask before adding one.

## Code style (the owner maintains this by hand)
- Simple, readable, small files. Plain functions over abstractions.
- All tariff maths in one file: `lib/tariff.ts`. Rates and config as one dated constant object at the top.
- All forecast maths in one file: `lib/forecast.ts`.
- Comments explain the rule being applied and cite the TARIFF.md section.
- Do not rewrite or reformat existing working code. Add new code or new files. Change existing code only to fix a confirmed bug, and say which lines changed.

## Folder layout
```
app/
  page.tsx            Home: three entry buttons
  result/page.tsx     Result screen
  api/read/route.ts   Vision extraction
components/           Gauge, ForecastBand, HistoryBars, ShareCard, ConfirmFields
lib/
  tariff.ts           Rates, C_prot, C_unprot, status rules
  forecast.ts         Daily rate, forecast, budget, crossing cost
  samples.ts          Cached JSON for the three sample scenarios
public/samples/       Watermarked sample images
```

## Build order (do not skip ahead)
1. Placeholder page live on Vercel.
2. `lib/tariff.ts` and `lib/forecast.ts`, with tests from TESTS.md passing.
3. Manual entry flow end to end, showing the SPEC.md 4.5 worked check on screen.
4. Pick a sample screen and the three sample results using cached JSON (no API call). Include the wheel roll.
5. Bill photo extraction, then the editable confirm screen.
6. Eligibility gate (ToU / 5 kW / lifeline), late-reading flag.
7. Meter photo and typed mid-month reading.
8. Design pass against the Figma frames, Urdu Home, share card, bottom sheets.
9. Error and empty states, loading states, speed.

## Definition of done for any feature
- Works on a phone-width screen.
- Works in a private window with no stored data.
- Has a clear error message if input is bad.
- Numbers match TESTS.md.
- Committed and deployed.

## Out of scope (refuse politely if asked mid-build)
Accounts, notifications, multiple households, gas bills, solar, appliance calculators, a second app.

## Wording rules for the UI
- Every rupee figure is labelled "estimate, excluding taxes and adjustments".
- Show the tariff source and date in the footer.
- Never say the app is official or linked to any DISCO, NEPRA or PITC.
- Sample images carry a visible "SAMPLE" watermark.
