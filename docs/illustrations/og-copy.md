# Suddenly Got It link previews

The [English README](../../README.md) and [Russian README](../../README.ru.md) supply the coffee break, the agent’s question and the guard’s response. The [landing page](../../site/index.html) uses the English title and description in its static HTML, Open Graph and Twitter tags. The Russian card is for sharing by hand.

| Placement | English | Русский | Why |
| --- | --- | --- | --- |
| Title | Suddenly Got It · A guard for coding agents that ask twice | Внезапно понял всё · Когда агент снова просит разрешения | The name and the habit it catches fit on one line of copy. |
| Description | You ask for a fix and a test. While you grab coffee, the guard catches “Shall I proceed?” and sends the agent back to work. | Вы просите исправить ошибку и добавить тест. Пока вы ходите за кофе, сторож ловит «Приступать?» и возвращает агента к работе. | The coffee break in the README gives the guard a moment to act. |
| Headline | You already said yes. | Вы уже сказали «да». | The page’s opening line gives the reader’s side of the exchange. |
| Speech balloon | Shall I proceed? | Приступать? | The agent asks the question the reader has just answered. |
| Image alt | “You already said yes.” Beside a steaming cup of coffee, a robot pauses at its laptop and asks “Shall I proceed?” | Вы уже сказали «да». Робот замер за ноутбуком и спрашивает «Приступать?». Рядом дымится чашка кофе. | Both lines of the exchange come through without the image. |

The English title and description are 58 and 123 characters long. The Russian pair are 56 and 125. The site name is Suddenly Got It.

## Exports

- [English card](../../site/public/og.png), 1200 × 630. The cup fills the gap after “said” and leaves the big red “yes.” on a line of its own.
- [Russian card](../../site/public/og-ru.png), 1200 × 630. Moving the cup to the right makes room for «сказали» and keeps «да» in the same spot.
- [GitHub preview](social-preview-github.png), 1280 × 640. The wider crop keeps the top of the speech balloon clear of the edge and trims the bottom of the laptop.

## Image prompts

### First composition

Reference: [the README illustration](how-it-works.png). The close-up puts the robot’s reaction where a small thumbnail can show it.

```text
Design a finished, punchy wide landscape social sharing poster, aspect ratio 1.905:1 (1200 by 630), art edge to edge. Reference is the project's own print illustration. Retain that little cream and orange robot's exact personality, round orange ear, wire antenna ending in a ball, dark screen face with two mint eyes and orange suit, and the lovely engraved shadows. Completely NEW composition, an extreme close-up comic gag, no printing press, NO infographic. A single three-second read, beautiful bold shapes with restrained tactile ink detail.

Warm ivory uncoated paper #f3efe3, near-black #211e19, vermilion orange, dark rust and mint. LEFT half: a meticulously typeset huge ultra-heavy grotesk headline, clean like a vintage Swiss poster, flush left, on exactly three tight lines:
You already
said
yes.
First two lines black. The single lowercase word "yes." in deep rust red is the enormous punchline, nearly as wide as the first line. Make the three lines cohere as a tight sculptural lockup. Place a small steaming orange enamel coffee cup with black coffee, drawn in the same wood engraving style in the natural negative space just right of "said" if it fits neatly. No other left-side marks. Leave a 6% outer safe margin around all text.

RIGHT half: dramatic large close-up, the same delightful, startled little retro robot at its open laptop, leaning slightly back with its two vivid mint eyes wide, one hand hovering over the keys, looking toward the headline. Orange metal, glossy black face. The back of the laptop has a single big mint green checkmark. The bottom crops its torso. A few confident impact lines and a strong vermilion flat sunburst behind the robot bleed off right and bottom only. Over the robot at top right, a SINGLE large mint green speech balloon outlined in thick black with a clear tail to the robot, a little tilted. In bold black readable sans serif type, it says exactly "Shall I proceed?" (no quote marks). Lettering must be legible at 300 pixels wide. Leave space above the bubble. Large simplified silhouettes, masterful retro commercial screen print with engraved hatch shading only on objects. Matte, crisp. NO frame, no labels, no logo or other lettering, no subtitle, no extra icons, no flecks on type, no drop shadows on text, no texture overlay. Exactly seven words total. Do not reproduce any of the reference's other text or layout.
```

### English revision

Reference: the first composition. At a width of 300 pixels the bubble almost touched the edge, so this pass makes more room for both speakers.

```text
Polish this exact existing poster for social media cropping. Wide landscape 1.905:1 aspect. Keep its stunning ink illustration, coffee cup, orange burst, robot with mint eyes and open laptop intact. Keep exactly the same 7 words, spelling, casing and punctuation: “You already” / “said” / “yes.” and the robot asks “Shall I proceed?” without any quotation marks. 
IMPORTANT: Give it breathing room! The text currently runs into the edges. Shrink the entire left headline block with cup to 84% of its original size about its center, move it in from the left edge so there is a generous blank cream gutter on the left and below the y of yes. Leave natural, readable letter spacing, especially a clear word space between You and already. Keep the last line rust red. Shrink the mint speech balloon by 15% around its center and lower the balloon slightly so it has at least a thumb-width of empty cream background above it and to its right, and space between it and “already”. Leave the words bold and legible. Retain big expressive robot and impact burst, still bleeding off bottom right. NO border, no new lettering, do not add anything. Final should feel like the same masterfully inked poster with a little more space around all text.
```

### Russian lettering

Reference: the revised English poster. The single word «Приступать?» comes from the Russian README and fits the same bubble.

```text
Localize this finished poster into Russian. Output the same wide 1.905:1 landscape poster. Only replace lettering, retaining the exact illustration, crop, spacing, generous margins, expression, mint bubble, orange starburst and checkmark. On the left, use heavy black Cyrillic poster grotesk, the first line "Вы уже", second line "сказали", and the last line in enormous lowercase deep rust red type including Russian angled quotation marks and final period: «да». 
The EXACT three lines on the left must be:
Вы уже
сказали
«да».
Retain the coffee cup just to the right of the word сказали, slightly smaller or moved to the right if necessary. The entire speech bubble contains just the following one Russian word with capital П and a question mark, in bold black Cyrillic, centered, no quotes:
Приступать?
Check all letters, particularly the soft sign ь before the question mark. Keep all artwork exactly in place. No English words, no extra lettering.
```

### Export details

Both messenger cards use the full 1731 × 909 originals, resized with Lanczos to RGB PNG. The GitHub file uses the revised English original, cropped to 1730 × 865 from (0, 10), resized with Lanczos and converted to a 256-colour palette with Sierra2_4A dithering to stay under 1 MB. It needed no separate prompt.
