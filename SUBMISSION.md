# SUBMISSION.md: what was submitted on the Banao dashboard

Submitted on Sun 20 Dec 2026, before the 22:00 PKT close. Results come on Tue 22 Dec, 22:00 PKT, and the app stays live and unchanged until then.

## Fields (as submitted)
- **App name:** 200 Units Guard
- **One-line description:** Snap your bijli bill. See how many units you have left before the 200-unit cliff, and what crossing it costs you.
- **Live link:** https://200-units-guard.vercel.app
- **Repo:** https://github.com/codesadam94/200-Units-Guard
- **Screenshot:** 1600 x 1000, three phone screens from the live app (Home, the "close to the line" result, the share card).
- **Demo video:** https://youtu.be/fY7gK3jFkPE (91 s, Unlisted)

## Notes for judges (as submitted, 600-character limit)
No login needed. Tap "Try a sample bill" for the full flow in 10 seconds. "Snap my bill" reads a bill photo (or a sample photo) and lets you check every value before any maths. "Update with today's meter" takes a meter photo or a typed reading. Results switch to Urdu and share to WhatsApp. Photos are sent once to Google Gemini and never stored. Bill numbers stay only on your phone. Photo reading runs on a free tier, so it can be slow. Samples always work. Tariffs: S.R.O. 279(I)/2026. Estimates exclude taxes. Not affiliated with NEPRA, PITC or any DISCO.

## Who would pay for this, and how much? (as submitted, 300-character limit)
Bill-payment and banking apps in Pakistan already show customers their electricity bill. They could add a monthly "units left before 200" alert and pay a per-user licence fee. For a household near the line, crossing 200 can cost about Rs 24,100 over seven bills.

## Demo video (as made)
- 91 s at 1920 x 1080, with an English voiceover and captions.
- Scenes: the 199 to 201 intro, the "close to the line" sample, a bill photo, a meter photo, the 6 kW Time of Use stop, the Urdu result with the share card, and an end card with the link, tariff source and the not-affiliated line.
- Footage is the live app at phone size, with a hand pointer for each tap. The bill photo is a TEST bill and the meter is a drawing, so no personal data appears.

## Daily clips
- Day 1 and Day 2: not posted. The build started on Sat 19 Dec, 19:29 PKT.
- Day 3: https://youtu.be/wJIPysEj1S4 (a 28 s cut of the demo video, Unlisted).

## Final checks
- [x] Opens in a fresh browser at phone and laptop sizes (the browser tests run in new contexts at both sizes). Not checked on a physical phone.
- [x] All three samples work with no API call (cached JSON).
- [x] No API key in the repo history (CI scans every push).
- [x] Footer shows tariff source and date.
- [x] Commit history shows steady commits from the first commit on Sat 19 Dec, all after Thu 17 Dec, 10 PM.
- [ ] Link stays live until Tue 22 Dec. Ongoing: nothing merges to main before the results.
