# TESTS.md: expected numbers

All rupee values: energy plus fixed charge only, sanctioned load L = 2 kW unless stated. Values checked by script on 16 Dec 2026. Tolerance: 0.01 rupee.

## A. Protected cost C_prot(u)
| Units | Working | Expected Rs |
|---|---|---|
| 50 | 50 x 10.54 + 200 x 2 | 927.00 |
| 100 | 100 x 10.54 + 200 x 2 | 1,454.00 |
| 150 | 1,054 + 50 x 13.01 + 300 x 2 | 2,304.50 |
| 200 | 1,054 + 100 x 13.01 + 300 x 2 | 2,955.00 |

## B. Unprotected cost C_unprot(u), no slab benefit
| Units | Working | Expected Rs |
|---|---|---|
| 100 | 100 x 22.44 + 275 x 2 | 2,794.00 |
| 101 | 101 x 28.91 + 300 x 2 | 3,519.91 |
| 180 | 180 x 28.91 + 300 x 2 | 5,803.80 |
| 201 | 201 x 33.10 + 350 x 2 | 7,353.10 |
| 250 | 250 x 33.10 + 350 x 2 | 8,975.00 |
| 350 | 350 x 36.46 + 400 x 2 | 13,561.00 |

Boundary checks: 100 uses the 1-100 slab, 101 uses 101-200, 200 uses 101-200, 201 uses 201-300.

## C. Cost of crossing (SPEC 4.5)
- Month 1: C_unprot(201) - C_prot(200) = 7,353.10 - 2,955.00 = 4,398.10
- Each of next 6 months at 180: C_unprot(180) - C_prot(180) = 5,803.80 - 2,694.80 = 3,109.00
- Total: 4,398.10 + 6 x 3,109.00 = 23,052.10

## D. Forecast (30-day cycle)
Inputs: units used so far u, days elapsed d.
`λ = u/d`, `Û = 30λ`, `B = 200 - u`, `λs = B/(30 - d)`, cut needed = `λ - λs`.

| Case | u | d | λ | Û | B | λs | Verdict |
|---|---|---|---|---|---|---|---|
| Safe sample | 89 | 15 | 5.933 | 178.0 | 111 | 7.400 | Safe (green) |
| Mid-month danger | 108 | 15 | 7.200 | 216.0 | 92 | 6.133 | Danger, cut 1.067/day |
| Danger sample | 194 | 25 | 7.760 | 232.8 | 6 | 1.200 | Danger, cut 6.560/day |

Verdict thresholds: Û <= 180 Safe, 180 < Û <= 200 Close, Û > 200 Danger.

## E. Eligibility gate
| Input | Expected |
|---|---|
| tariff_code "A-1(b)" | Ineligible: Time of Use |
| sanctioned_load_kw 5 | Ineligible: Time of Use |
| sanctioned_load_kw 4.9, A-1(a) | Eligible |
| tariff_code mentions lifeline | Note + manual flow |

## F. Protected status from history
History newest first, current month first.
| Units (current, then 6 previous) | Expected |
|---|---|
| 180, 190, 170, 160, 150, 140, 130 | Protected |
| 180, 190, 201, 160, 150, 140, 130 | Unprotected (crossing 2 months ago) |
| 180, 190, 170, 160, 150, 140, 201 | Unprotected (crossing 6 months ago, last penalty month) |
| 180, 190, 170, 160, 150, 140, 130, 201 | Protected (crossing 7 months ago is outside the window) |

## G. Late-reading flag
| Previous reading date | Present reading date | Gap | Flag |
|---|---|---|---|
| 2026-11-08 | 2026-12-08 | 30 | No |
| 2026-11-05 | 2026-12-09 | 34 | Yes |

## H. Extraction test set (fill tonight from real redacted bills)
For each image in `public/samples/`, write the expected JSON by hand.
```
sample-1-safe.jpg       -> { disco, tariff_code, reading_date, present_reading, previous_reading, units_this_bill, history[12], sanctioned_load_kw }
sample-2-danger.jpg     -> { ... }
sample-3-tou.jpg        -> { ... }
```
Pass = every field correct after at most one manual correction on the confirm screen.
