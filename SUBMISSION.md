# SUBMISSION.md: what goes on the Banao dashboard

## Fields
- **App name:** 200 Units Guard
- **One-line description:** Snap your bijli bill. See how many units you have left before the 200-unit cliff, and what crossing it costs you.
- **Live link:** (Vercel URL)
- **Repo:** (public GitHub URL)
- **Demo video:** 60 to 90 seconds, phone screen recording.

## Notes for judges (paste as is)
No login needed. Tap "Try a sample bill" for the full flow in 10 seconds. Three samples cover a safe household, a household 6 units from losing protected status, and a 6 kW Time of Use connection the rule does not apply to. Tariffs are from S.R.O. 279(I)/2026, checked 16 Dec 2026.

"Snap my bill" reads a photo of a real electricity bill and shows every value for you to check before any maths. "Update with today's meter" takes a meter photo or a typed reading in the middle of the month. The share card sends the result to WhatsApp in Urdu and English. The اردو button switches Home and the result screen into Urdu. Your photo is sent once to Google Gemini to read the values. This app does not store it. Because photo reading runs on Gemini's free tier, it can be slow or busy at times. The samples and "Type it in" always work.

Rupee figures are estimates, excluding taxes and adjustments. The app is not affiliated with NEPRA, PITC or any DISCO.

Built solo within the 72 hours. The Figma mockups were made during the planning window before kickoff. All app code was written after Thu 17 Dec, 10 PM. The public commit history shows each step from the first commit on Sat 19 Dec. All app code came in through pull requests with automated tests. The app now has 146 unit tests and 138 browser tests.

If the Day 3 clip is posted, add this line to the notes: "A build clip is on the dashboard."

## Who would pay for this, and how much? (paste as is)
Bill-payment and banking apps in Pakistan already show customers their electricity bill. They could offer a monthly "units left before 200" alert inside their own app and pay a per-user licence fee for it. The stakes are high for households near the line. In the app's "close to the line" sample, crossing 200 would cost about Rs 24,100 over this bill and the next six.

## Demo video script (90 s)
1. 0-10 s: "One unit over 200 can cost a Pakistani family thousands. Most find out when the bill arrives."
2. 10-35 s: Tap "Try a sample bill", pick "Close to the line". Let the wheels roll to 006. Show the daily budget and the cost of crossing.
3. 35-55 s: Snap a real bill. Show fields filling, one correction, result.
4. 55-70 s: Show the late-reading flag and the ToU sample stopping correctly.
5. 70-90 s: Share card on WhatsApp. End on the link.

## Daily clips (20-30 s each, YouTube Unlisted)
- **Thu night / Fri:** Empty repo, first commit time on screen, then the worked check showing Rs 23,052 on screen.
- **Sat:** Bill photo turning into filled fields on a phone.
- **Sun:** Finished app in a private window, share card on WhatsApp.

## Final checks before pressing Submit
- [ ] Opens in a private window on laptop and phone.
- [ ] All three samples work with the API key removed (cached JSON).
- [ ] No API key in the repo history.
- [ ] Footer shows tariff source and date.
- [ ] Commit history shows steady commits from the first commit on Sat 19 Dec, all after Thu 17 Dec, 10 PM.
- [ ] Link stays live until Tue 22 Dec.
