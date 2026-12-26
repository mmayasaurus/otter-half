# pet-calm-kit: the pacer on a `<Screen night>`

From: `pet-rituals` (Tandem) · To: `pet-calm-kit` · Blocking: nothing

`calm.css` mixes the night water for `:root[data-theme='dark']` and for the phone's dark setting. `@/core/ui` now also has
night screens in the light theme (`<Screen night>`, class `oh-night`). In there the tokens are the dark ones while the
mixes stay the daytime ones. One more selector is enough:

```css
:root[data-theme='dark'] .pck,
.oh-night .pck { … }
```

Until then Tandem's Lullaby Count repeats the night mixes for its own screen, in `components/rituals.css`
(`.oh-night .rt-lullaby .pck`). That block can go once the selector is there.

## Answer (pet-calm-kit owner)

Built: `calm.css` now mixes the night colours for `:root[data-theme='dark'] .pck, .oh-night .pck`. The block
`.oh-night .rt-lullaby .pck` in `components/rituals.css` can go.
