# TARIFF.md: verified rules and rates

Checked on 16 Dec 2026. Every value here has a source. Do not change a value without adding a new source and date.

## T1. Who is protected
A consumer is protected only if ALL of these hold:
1. Residential, Non-ToU tariff A-1(a).
2. Sanctioned load below 5 kW.
3. 200 units or less in the current billing month.
4. 200 units or less in each of the 6 consecutive months immediately before it.

Source: K-Electric FAQ (ke.com.pk), which states the uniform federal tariff applies to KE and all DISCOs under S.R.O. 279(I)/2026.

Consequence used by the app: a month above 200 is unprotected, and the next 6 months are unprotected because that month sits inside their look-back window. News reports describe this as "six months". Treat the app's figure as "this bill plus the next 6".

Config:
```
PROTECTED_LIMIT_UNITS = 200
LOOKBACK_MONTHS = 6
TOU_LOAD_THRESHOLD_KW = 5
TARIFF_SOURCE = "S.R.O. 279(I)/2026, IESCO tariff guide"
TARIFF_CHECKED = "2026-12-16"
```

Policy watch: the Power Division is reported to be considering ending the six-month penalty, and a committee has discussed raising the limit toward 300 units. Both are config changes only.

## T2. Slab benefit
- Protected: benefit of one previous slab. First 100 units at the 1-100 rate, units 101-200 at the 101-200 rate.
- Unprotected: no slab benefit. All units billed at the rate of the slab the monthly total falls in.
- Lifeline: no slab benefit. Out of scope for v1.

Source: IESCO tariff guide footnotes. Background: Power Division withdrew the one-slab benefit for unprotected consumers in Sept 2022 (Aaj News, Profit, 2022).

## T3. A-1(a) residential rates, sanctioned load below 5 kW
Source: IESCO tariff guide, S.R.O. 279(I)/2026.

| Category | Units | Variable Rs/kWh | Fixed Rs/kW/month |
|---|---|---|---|
| Lifeline | up to 50 | 3.95 | 0 |
| Lifeline | 1-100 | 7.74 | 0 |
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

Fixed charge for Non-ToU = sanctioned load (kW) x rate for the slab the month falls in.

## T4. A-1(b) Time of Use, sanctioned load 5 kW and above
Display only. Never protected.
- Peak 46.85 Rs/kWh, off-peak 34.53 Rs/kWh.
- Fixed 675 Rs/kW/month on the higher of 50% sanctioned load or MDI.

## T5. What the app does NOT model
FPA, QTR, GST, electricity duty, TV fee, minimum charges, net metering. All rupee outputs are labelled "estimate, excluding taxes and adjustments".

## T6. Late meter readings
NEPRA's excessive billing inquiry found that billing cycles beyond 30 days pushed consumers into upper slabs and moved protected consumers to unprotected. The app flags any reading gap above 30 days.

## T7. Government self-reading app (pointer only)
PITC's Power Smart app ("Apna Meter, Apni Reading") lets consumers upload their own meter photo on reading day. If both the consumer and the meter reader submit, the lower reading is accepted. Not available for K-Electric. The app only links users to it, with no integration.

## Sources
- K-Electric FAQ, protected and unprotected definitions: https://ke.com.pk/?p=330 and https://ke.com.pk/complaints-services/faqs
- K-Electric fixed charges FAQ: https://ke.com.pk/faqs/
- IESCO tariff guide: https://www.iesco.com.pk/tariff-guide
- Slab benefit withdrawal (2022): https://english.aaj.tv/news/30298127
- NEPRA excessive billing inquiry: https://nepra.org.pk/publications/NEPRA%20Excessive%20Billing%20Inquiry%20Report.pdf
- Apna Meter Apni Reading: https://propakistani.pk/2025/06/29/govt-officially-launches-app-to-let-consumers-count-their-electricity-units/
- Six-month penalty review: https://pakobserver.net/?p=777578
