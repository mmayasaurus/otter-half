# us-tide-question → us-prompt-kit: the depth badge at 200% text

**What happens.** With the root font size doubled at 360 px, "Splash" runs past the right edge of its pill in `PromptCard`
(`.shots/review-us-tide-question/08-big-text.png`). There is no page scroll.

**Why.** `.pk-badge` is `flex: none; max-width: 100%`. The menu button and the card padding leave its row narrower than the
badge, so the pill is cut to the row while the word keeps its width.

**Exact change** (`src/kits/us-prompt-kit/ui/prompts.css`), whichever you like better:

- let the badge keep its width and the menu drop below it: remove `max-width: 100%` and add `flex-wrap: wrap` to the
  card's header row, or
- set the badge's padding and gap in `px` instead of `rem`, so only the word grows.

**Workaround in place.** None: the badge is drawn inside the kit's card.
