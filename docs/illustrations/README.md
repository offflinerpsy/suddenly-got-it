# Illustrations

Five images, one product. Each is 1672 × 941, PNG, 256 colours, about 1 MB. Generated; every word and figure on each was checked against [the bench](../bench-2026-12.md).

| File | What it shows | Used |
| --- | --- | --- |
| [`how-it-works.png`](how-it-works.png) | The guard as a printing press. The request and the agent's "Shall I proceed?" go in; "Take the next step." comes out to the robot at its laptop. The band carries the bench. | README, first image |
| [`comic-coffee-break.png`](comic-coffee-break.png) | The same story in three panels: the developer leaves, the glove lands the approval, the developer returns to "Fixed. Tests passed." | README, "The guard" |
| [`stop-press.png`](stop-press.png) | The first take on the press, without the robot. | Landing page |
| [`switchyard.png`](switchyard.png) | A paper railway: the request and the reply as tickets, a switch that routes the train past the buffer stop. | Landing page |
| [`arcade.png`](arcade.png) | The product's own 8-bit robot and the flying boot from the demo. | Landing page |

The landing page keeps its own copies of all five in `site/src/prints/`, as WebP with a thumbnail for each page of its comic. The caption on `arcade.png` was corrected after the first take: it said "Repeated approval test", the bench scenario is a plain request at the first confirmation, and only that line was repainted.

## The main image

[The prompt](#prompt) names an earlier take as its reference, [`stop-press.png`](stop-press.png). The reference had no robot and put the safety result beside the drawing; the final added the robot at work and moved both results into one band.

### Prompt

```text
Make the finished, publication-ready landscape illustration for the Suddenly Got It repository. Use the supplied engraving as the visual reference. Keep the flowing left-to-right story, the spinning orange press, two separate incoming slips, the mint outgoing slip and the wonderful etched detailing. Render a single wide 16:9 print at the highest landscape resolution, at least 1536 pixels wide. All lettering must stay legible at half size. Warm ivory paper, near-black engraved ink, bright vermilion orange machinery, fresh mint. Refined negative space. Give the title and bottom text more breathing room at all edges than the reference.

Replace ALL text from the reference with ONLY the exact copy below, without quotation marks. Set the bold top-left title a little smaller than in the reference, in an attractive heavy grotesk with normal word spacing. Use near-black for Suddenly and deep rust for Got It.
"Suddenly Got It"
"A guard for coding agents that ask for permission twice."

Across the middle: bring the two ivory paper slips into the orange press from the left. Make them wide and their text bold, clear and nearly horizontal. The upper slip reads "Fix it and run the tests." The lower slip reads "Shall I proceed?" Make the press compact and energetic, with a whirling flywheel, springs and crisp motion lines. A broad mint slip snaps out of the press toward the right and reads "Take the next step." On the far right, add the coding agent actively typing at a small open laptop: an expressive little vintage tin robot with a cream rectangular monitor head, orange antenna, mint eyes on a black face screen, orange body and dark green hands in motion. Its eyes are focused on the work. A green check appears on the laptop. Keep the charming robot, laptop and green slip distinct and the words unobstructed. Do not add any other symbols or text on the machine.

Directly below the drawing set this explanation flush left, large, clean and dark on ivory. Exactly two lines:
"When the agent stops, the guard compares your request with its reply."
"Your approval is the last thing it reads before it acts."

Finish with an elegant dark forest green band across the bottom. Use very legible cream type and mint highlights for results. First line is a short bold label for the comparison:
"Real agent CLIs · Plain request under a confirmation rule"
Next line is a pair of clearly separated results on the same baseline:
"Without the guard: 0 of 11 runs finished"     "With the guard: 11 of 11 runs finished"
A fine divider, then this distinct single safety line:
"0 false kicks in 42 runs · Code questions, plan requests and missing secrets"

Spell each word exactly. No other text, extra digits, emblems, signatures, watermarks or logos. A witty, precise and beautifully composed technical illustration.
```

## Link previews

| File | Size | Used |
| --- | --- | --- |
| [`../../site/public/og.png`](../../site/public/og.png) | 1200 × 630 | The landing page's `og:image` and `twitter:image`. "You already said yes." and the robot's "Shall I proceed?" |
| [`../../site/public/og-ru.png`](../../site/public/og-ru.png) | 1200 × 630 | The same card in Russian, for chats where the picture is attached by hand |
| [`social-preview-github.png`](social-preview-github.png) | 1280 × 640 | The repository's social preview on GitHub, uploaded in the repository settings |

The texts beside them, and the prompts, are in [`og-copy.md`](og-copy.md).

## If a figure changes

The bench on these images is the December 2026 one. A new bench does not change them; a new image is made for it, with the same checks.
