# SUBMISSION.md: what goes on the Banao dashboard

## Fields
- **App name:** 200 Units Guard
- **One-line description:** Snap your bijli bill. See how many units you have left before the 200-unit cliff, and what crossing it costs you.
- **Live link:** (Vercel URL)
- **Repo:** (public GitHub URL)
- **Demo video:** 60 to 90 seconds, phone screen recording.

## Notes for judges (paste as is)
No login needed. Tap "Try a sample bill" for the full flow in 10 seconds. Three samples cover a safe household, a household 6 units from losing protected status, and a 5 kW Time of Use connection the rule does not apply to. Tariffs are from S.R.O. 279(I)/2026, checked 16 Dec 2026. Your photo is sent once to Google Gemini to read the values. This app does not store it. Built solo in 72 hours. The Figma mockups were made during the planning window before kickoff; all app code was written after Thu 17 Dec, 10 PM, as the commit history shows. Daily clips are on the dashboard.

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
- [ ] Commit history shows steady commits from Thu 10 PM.
- [ ] Link stays live until Tue 22 Dec.
