# DESIGN.md: visual system for 200 Units Guard

Figma mockups and clickable prototype: https://www.figma.com/design/43jaFzHIMbKJqdGWXFQvlM
Status: built 16 Dec 2026, during the planning window. 12 frames, every button wired. Press Play on "1 Home" (flow "Sample bill flow").
The code must match these frames. When the frame and this file disagree, ask before choosing.

## Screen map (Figma frame names)
| Frame | Route in code | Purpose |
|---|---|---|
| 1 Home | `/` | Register at 199, headline, three entry buttons |
| 6 Pick a sample | `/sample` | Three sample households |
| 2 Result, close to the line | `/result?sample=close` | Danger sample: 6 units left, forecast 233 |
| 7 Result, comfortably safe | `/result?sample=safe` | Safe sample: 111 units left, forecast 178 |
| 4 Time of Use, rule does not apply | `/result?sample=tou` | Eligibility gate stop screen |
| 3 Check what we read | `/check` | Editable values read from the bill photo |
| 8 Type it in | `/manual` | Manual entry form |
| 9 Today's meter reading | `/meter` | Mid-month meter photo with the read value |
| 10 Fix a value (sheet) | bottom sheet on `/check` | Edit one bill value |
| 11 Fix today's reading (sheet) | bottom sheet on `/meter` | Edit the meter value |
| 5 WhatsApp share card | overlay on result, image export 1080 x 1080 | Share card |
| 12 Home in Urdu | `/` with Urdu on | Urdu version of Home. Other screens are English only in the mockup |

## Prototype flow (what each control does)
| Screen | Control | Goes to | Transition |
|---|---|---|---|
| Home | Try a sample bill | Pick a sample | Smart Animate 0.35 s |
| Home | Snap my bill | Check what we read | Smart Animate 0.35 s |
| Home | Type it in | Type it in | Smart Animate 0.35 s |
| Pick a sample | Close to the line / Comfortably safe | Result (danger / safe) | Smart Animate 0.8 s, wheels roll |
| Pick a sample | Large connection, 6 kW | Time of Use | Smart Animate 0.5 s |
| Pick a sample | Back | Home | Smart Animate 0.35 s |
| Result (both) | Share on WhatsApp | Share card overlay, tap to close | Dissolve 0.25 s |
| Result (both) | Update with today's meter | Today's meter reading | Smart Animate 0.35 s |
| Check what we read | Any value row, September note | Fix a value sheet | Move in from bottom 0.3 s |
| Check what we read | Looks right, show my units / Retake photo | Result / Home | Smart Animate |
| Type it in | Show my units / Back | Result / Home | Smart Animate |
| Today's meter reading | Fix | Fix today's reading sheet | Move in from bottom 0.3 s |
| Today's meter reading | Use this reading / Type it instead | Result / Type it in | Smart Animate |
| Sheets | Save / Cancel | Close the sheet | |
| Time of Use | Check a different bill / Back to start | Pick a sample / Home | Smart Animate |
| Every screen | App name | Home | Smart Animate |
| Every screen | اردو / English | Urdu Home / Home | Dissolve 0.2 s |

## Idea
The world of the electricity meter, not a fintech dashboard. The one memorable element is the meter register: black number wheels in a grey bezel, with the last wheel in phase red, as on real Pakistani meters. Everything else stays quiet.

Status colours come from wiring phase colours (red, yellow, blue), so colour carries meaning:
- Red: over 200, danger, cost of crossing.
- Yellow: near miss, needs attention (late reading, unclear value).
- Blue: safe pace.

## Colour tokens
| Token | Hex | Use |
|---|---|---|
| enamel | #E3E8E4 | Page background (switchboard enamel) |
| ink | #18212B | Text, primary button, used-units bar |
| soft | #4A5561 | Secondary text |
| paper | #F8FAF7 | Raised surfaces (cost block, bill photo) |
| rule | #C3CAC4 | Track, dividers, field row lines |
| bezel | #C7CDC6 | Meter register housing |
| red | #C8352E | Phase red |
| yellow | #E3A20B | Phase yellow (text on enamel uses #8A6200 for contrast) |
| blue | #2456A6 | Phase blue |
| wheel | gradient #14171A to #3A4148 to #14171A, vertical | Meter wheel |
| wheel-red | gradient #8E1F1A to #D2453C to #8E1F1A | Last wheel |

## Type
- Archivo (Regular 400, Medium 500, SemiBold 600, Bold 700): all UI text.
- Archivo Narrow Bold: numbers only (wheels, rupee figures, pace numbers).
- Noto Nastaliq Urdu: Urdu text. Give it generous line height (about 2.4x font size).
- Scale (px): 12 footer, 13 to 15 small and labels, 16 to 17 body, 26 to 30 section headings, 36 home headline, 40 to 50 numbers.
- Headlines: letter-spacing -1 to -2%, line height about 1.1. Body line height about 1.45.
- No all-caps labels. No monospace. No arrows in buttons.

## Layout
- Mobile first, 390 wide, 24 px side padding. Content left-aligned. Max content width 420 on desktop, centred column.
- Sections separated by space, not by cards. Only the cost block gets a paper surface.
- Status blocks use a 4 px phase stripe on the left, full height of the block.
- Buttons: 52 px tall, radius 12. Primary = ink fill, paper text. Secondary = 1.5 px ink outline.
- Radius: 12 for buttons and surfaces, 5 for wheels, 3 for chart bars. Nothing else rounded.
- No drop shadows.

## Components (all exist in Figma)
- Meter wheel (rolling): a 50 x 72 clipped window over a strip of digits 0 to 9, each 72 tall. Digit d shows when the strip sits at y = -72 x d. In code: a column of digits inside an overflow-hidden box, moved with translateY. Variants Digit=0 to Digit=9 in Figma.
- Meter register: 3 to 5 wheels, gap 4, bezel padding 10, radius 12, 1.5 px ink stroke. Digit size 50. Last wheel uses the red gradient.
- Sample option: paper surface, phase stripe on the left, title and one-line description.
- Input field: label above, paper box with 1 px rule border, 2 px ink border when focused.
- Bottom sheet: paper, 20 px top corners, grabber bar, title, one input, Save and Cancel.
- Buttons: Button / Primary, Button / Secondary.
- Cliff bar: 0 to 250 scale. Track 16 tall. Used units in ink. Forecast segment in red at 45% with dashed red outline. A 2 px red line at 200 with "200" above it. Light red zone (9%) beyond 200.
- History bars: 12 bars, 20 wide, dashed red line at 200. Ink bars, yellow for any month at 199 or 200, red for any month over 200.
- Field row: label left in soft, value right in ink SemiBold, 1 px rule underneath.
- Top bar: app name left, "اردو" toggle right.

## Motion
One moment only: on the result screen, the wheels roll from 199 to the units-left number (800 ms, ease-out), exactly as the Figma Smart Animate from "6 Pick a sample" to "2 Result" shows. Wheels that start and end on the same digit stay still. Respect prefers-reduced-motion. Page changes elsewhere: a quick 300 to 350 ms fade or slide. Sheets slide up from the bottom in 300 ms.

## Accessibility
- Visible focus ring: 2 px ink outline, 2 px offset.
- Never rely on colour alone. Every status also has words ("cross 200 tomorrow", "Safe pace").
- Tap targets at least 44 px.
