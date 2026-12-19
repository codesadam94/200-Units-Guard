# 200 Units Guard: Build Spec (Banao Express, solo)

Planning document written before kickoff. Product source of truth. Read with CLAUDE.md, TARIFF.md and TESTS.md. It contains no application code.

## 1. The one job

Tell a Pakistani household, from a photo of its electricity bill or meter, how many units it has left this month before it loses protected status, and what crossing the line will cost.

One-line description for submission:
"Snap your bijli bill. See how many units you have left before the 200-unit cliff, and what crossing it costs you."

## 2. Why it scores (rubric map)

| Criterion | Points | How this app earns them |
|---|---|---|
| Execution | 30 | Two flows that always work: sample bill and manual entry. Photo reading is a bonus, never a blocker. |
| Problem and market | 20 | Millions of protected households. One unit over 200 in a single month moves them to unprotected rates for the next six months. |
| Originality | 20 | Existing calculators ask for units after the fact. This one reads history from the bill photo and forecasts forward. |
| Design | 20 | One screen, one big number, a gauge, Urdu and English, a WhatsApp share card. |
| Potential | 10 | Monthly reminders, gas bills (same slab logic), DISCO partnerships, solar sizing upsell. |

Category targets: "In the larger national interest" (primary) or "Solo carry". One app can win a place plus one category.

## 3. The rule the app is built on (verified 16 Dec 2026)

Rule (K-Electric's published definition, consistent with the IESCO tariff guide under S.R.O. 279(I)/2026):
1. Protected = residential, Non-ToU, sanctioned load below 5 kW, AND 200 units or less in the current billing month AND in each of the 6 consecutive months before it.
2. Consequence: a month above 200 is billed unprotected, and so are the next 6 months, because that month sits inside their 6-month look-back window. Status returns in the 7th month after the crossing if every month since is 200 or less.
3. Sanctioned load 5 kW and above means tariff A-1(b) Time of Use. These households can never be protected. The app must say so and stop, instead of showing a 200-unit warning.

Note: news reports say "six months". The definition above gives the crossing month plus 6 more. Confirm against one real bill history from a household that crossed 200.

Store these as config, not hard-coded logic:
```
PROTECTED_LIMIT_UNITS = 200
LOOKBACK_MONTHS = 6
TOU_LOAD_THRESHOLD_KW = 5
```
Reason: the Power Division is reported to be considering ending the six-month penalty. If that happens, set `LOOKBACK_MONTHS = 0` and the app still works.

### Slab benefit (verified, this changes the maths)
- Protected consumers get the benefit of one previous slab: 1-100 at the first rate, 101-200 at the second rate.
- Unprotected consumers get NO slab benefit. Every unit is billed at the rate of the slab the total falls in. Example: 201 units means all 201 units at the 201-300 rate.
- Lifeline consumers get no slab benefit. Lifeline is out of scope for v1. If the bill tariff code says lifeline, show a short note and the manual flow.

### Open verification items (close before Friday noon)
- [x] Protected rule wording.
- [x] Full unprotected slab table (below).
- [x] Slab benefit rule.
- [ ] Confirm the 12-month units history and the sanctioned load print on your real bills, and where.
- [ ] Which extra charges to include (FPA, QTR, GST, ED, TV fee). Decision default: show energy plus fixed charges only, and label the result "estimated difference, excluding taxes and adjustments".

### Tariff table, A-1 residential, sanctioned load below 5 kW (IESCO tariff guide, S.R.O. 279(I)/2026). Date-stamp it in the UI.
| Category | Units | Rs/kWh | Fixed Rs/kW/month |
|---|---|---|---|
| Protected | 1-100 | 10.54 | 200 |
| Protected | 101-200 | 13.01 | 300 |
| Unprotected | 1-100 | 22.44 | 275 |
| Unprotected | 101-200 | 28.91 | 300 |
| Unprotected | 201-300 | 33.10 | 350 |
| Unprotected | 301-400 | 36.46 | 400 |
| Unprotected | 401-500 | 38.95 | 500 |
| Unprotected | 501-600 | 40.22 | 675 |
| Unprotected | 601-700 | 41.85 | 675 |
| Unprotected | above 700 | 47.20 | 675 |

A-1(b) ToU, 5 kW and above (display only, no warning logic): peak 46.85, off-peak 34.53, fixed 675 Rs/kW/month on the higher of 50% sanctioned load or MDI.

## 4. The maths

### 4.1 Units used so far this cycle
From the bill: present reading `R0` on reading date `t0`.
From a meter photo now: reading `R(t)` at time `t`.

```
u(t) = R(t) - R0
```

### 4.2 Forecast at the next reading
Assume a 30-day cycle unless the bill gives the next reading date `t1`.

```
daily rate      λ  = u(t) / (t - t0)          [units/day]
forecast        Û  = λ * (t1 - t0)
units left      B  = 200 - u(t)
safe daily rate λs = B / (t1 - t)
```

Verdict:
- `Û <= 180`: Safe (green)
- `180 < Û <= 200`: Close (amber), show `λs` as "use under X units per day"
- `Û > 200`: Danger (red), show how much to cut per day: `λ - λs`

Uncertainty band: the 12-month history on the bill gives last year's same month `H(m)` and the month before it `H(m-1)`. Seasonal ratio `s = H(m) / H(m-1)` scales the forecast range:
```
Û_low  = Û * min(1, s)
Û_high = Û * max(1, s)
```
Show the band, not only the point estimate. Honest uncertainty is a design feature.

### 4.3 Cost functions (L = sanctioned load in kW)

Protected (one previous slab benefit):
```
C_prot(u) = 10.54*min(u,100) + 13.01*max(u-100,0) + F_prot(u)*L
F_prot(u) = 200 if u <= 100 else 300
```

Unprotected (no slab benefit, all units at the slab rate of the total):
```
C_unprot(u) = rate(slab(u)) * u + F_unprot(slab(u)) * L
```

### 4.4 Cost of crossing the line
Crossing month `m0` with forecast `Û > 200`. For the next `LOOKBACK_MONTHS` months, estimate units `u_k` from the bill history (same month last year, capped at 200 for the "you behave from now on" case).

```
ΔC = [C_unprot(Û) - C_prot(200)]  +  Σ_{k=1..6} [C_unprot(u_k) - C_prot(u_k)]
```

Headline output:
"Going over 200 this month costs you about Rs ΔC over the next 7 bills, even if you cut back."

### 4.5 Worked check (reproduce on screen before anything else)
2 kW load. Month 1 at 200 vs 201 units. Then 6 months at 180 units.

Month 1:
- Protected at 200: 100 x 10.54 + 100 x 13.01 = 2,355.00 energy, + 300 x 2 = 600 fixed. Total Rs 2,955.00
- Unprotected at 201: 201 x 33.10 = 6,653.10 energy, + 350 x 2 = 700 fixed. Total Rs 7,353.10
- Difference: Rs 4,398.10 for one extra unit

Each following month at 180 units:
- Protected: 1,054.00 + 80 x 13.01 = 2,094.80, + 600. Total Rs 2,694.80
- Unprotected: 180 x 28.91 = 5,203.80, + 600. Total Rs 5,803.80
- Difference: Rs 3,109.00 per month

Total over 7 bills: 4,398.10 + 6 x 3,109.00 = Rs 23,052.10, before GST, FPA and other charges.

## 5. Screens (mobile first)

1. **Home.** Title, one-line promise, three buttons:
   - "Try a sample bill" (always works, no upload)
   - "Snap my bill"
   - "Type it in" (present reading, reading date, last 6 months units)
2. **Result.** Big number "23 units left". Gauge 0 to 200. Forecast band. Verdict colour. Daily budget. Cost of crossing. Last 6 months mini bar chart with any month above 200 marked.
2b. **Late-reading flag (small, high value).** If the gap between the previous and present reading dates on the bill is more than 30 days, show: "Your meter was read N days apart. Extra days push units over 200." Below it, one line: "On reading day, upload your own meter photo in the government Power Smart app (Apna Meter Apni Reading)." No integration with that app, only the reminder.
3. **Mid-month check.** "Snap your meter" or "Type today's reading". Updates the result.
4. **Share card.** Generated image in Urdu and English for WhatsApp: "Is mahine sirf 23 units baqi. 200 cross kiye to agle 7 bills mein takreeban Rs 23,000 zyada." Includes the app link.

Language toggle: English / Urdu. No login. No database. History saved in the browser only.

### 5.1 Designed in Figma (16 Dec 2026)
All screens above, plus these, exist as a clickable prototype. The full screen map and every link are in `DESIGN.md`.
- **Pick a sample:** three samples (close to the line, comfortably safe, 6 kW Time of Use). "Try a sample bill" opens this screen.
- **Type it in:** company, sanctioned load, last bill reading and date, today's reading, units in the last 6 bills.
- **Today's meter reading:** viewfinder with the read value, a Fix link, "Use this reading" and "Type it instead".
- **Fix a value / Fix today's reading:** bottom sheets with one input, Save and Cancel.
- **Home in Urdu:** the Urdu toggle on every screen leads here. Only Home is translated in the mockup. Translate the rest in code if time allows, otherwise ship Urdu for Home and the share card only.

## 6. Stack (solo, minimum moving parts)

- Next.js (App Router), TypeScript, Tailwind. Deploy on Vercel in hour 1.
- One server route `/api/read` that sends the image to a Gemini vision model and returns strict JSON. API key stays server-side.
- Extraction schema:
```
{
  "disco": "IESCO",
  "tariff_code": "A-1(a)",
  "reading_date": "2026-12-08",
  "present_reading": 18452,
  "previous_reading": 18271,
  "units_this_bill": 181,
  "history": [{"month": "NOV 26", "units": 181}, ...],
  "sanctioned_load_kw": 2,
  "confidence": 0.0-1.0
}
```
- First check after extraction: if `tariff_code` contains A-1(b) or ToU, or `sanctioned_load_kw >= 5`, show "Your connection is on Time of Use billing. The 200-unit protection does not apply to you." and stop. Lifeline: show a note and offer manual entry.
- After extraction, show every value in editable fields before computing. The user confirms. This turns OCR errors into a one-tap fix instead of a wrong answer.
- All tariff maths runs client-side in one plain file `tariff.ts` with the dated table and config.
- Privacy line on screen: "Your photo is sent once to Google Gemini to read the values. This app does not store it."

## 7. Solo cut list (decided now, not on Sunday)

In:
- Sample bill flow, manual entry, bill photo, meter photo, result screen, late-reading flag, share card, Urdu toggle.

Out (say no even if time appears):
- Accounts, login, database, notifications, multiple households.
- Gas bills, solar, appliance calculator.
- K-Electric format if it differs heavily. Support IESCO, LESCO, FESCO, GEPCO first.
- A second app. Solo, the time goes into polish.

## 8. Demo assets to prepare tonight (allowed, no code)

- 3 to 4 real bills from family and friends across DISCOs. Redact name, address, reference number and CNIC.
- Three sample scenarios for the "Try a sample" button, each with a visible "SAMPLE" watermark:
  1. Safe: protected, 178 units forecast.
  2. Danger: protected, 194 units used with 5 days left to the next reading.
  3. Ineligible: sanctioned load 5 kW or above, ToU tariff.
- 2 meter photos: one clear digital meter, one older electromechanical meter.
- Expected JSON for each image, written by hand. This becomes the test set.

## 9. 72-hour plan

| When | Goal | Done means |
|---|---|---|
| Thu 22:00 | Repo, Vercel, first commit | Live URL shows a placeholder page |
| Thu 22:00-22:30 | Read the ticket | Score it against this spec (target to beat: about 78/100). Pick one. |
| Thu night | Tariff maths + manual entry | Worked check in 4.5 reproduced on screen |
| Fri | Bill photo reading + confirm screen | All test bills extract within one correction |
| Fri night | Vlog clip 1 | Uploaded unlisted, linked on dashboard |
| Sat | Result screen design, meter flow, Urdu | Looks finished on a phone |
| Sat night | Share card | WhatsApp preview looks right | 
| Sat night | Vlog clip 2 | Uploaded |
| Sun to 16:00 | Edge cases, empty and error states, speed | Nothing breaks in a private window |
| Sun 16:00 | Feature freeze | Only fixes after this |
| Sun 18:00 | Submit, then keep updating | Name, line, link, notes, repo, demo video |
| Sun | Vlog clip 3 | Uploaded |
| To Tue 22 Dec | Keep the link live | Check it once a day |

## 10. Risks and fallbacks

| Risk | Fallback |
|---|---|
| Rule changes or is wrong | Config values, dated tariff table, "estimate" label |
| Photo extraction fails | Editable confirm screen, manual entry always visible |
| Old meters unreadable | Type today's reading |
| Bill formats differ by DISCO | Ship four DISCOs well, list the rest as "type it in" |
| API rate limit during judging | Small paid quota with a hard budget cap. Sample flow uses cached JSON and makes no API call |
| Judges see "just a calculator" | Lead with the forecast and cost-of-crossing on the first screen, not the slab table |

## 11. Submission notes text (draft)

"No login needed. Tap 'Try a sample bill' for the full flow in 10 seconds. Tariffs are from NEPRA's [SRO number, date]. Your photo is sent once to Google Gemini to read the values. This app does not store it. Built solo in 72 hours. Daily clips on the dashboard."
