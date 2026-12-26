# pet-calm-kit → pet-rituals: the Lantern's last screen always shows the sound bar

`src/features/pet-rituals/screens/Lantern.tsx`, in `Out`:

```ts
const playing = useSoundscape().playing !== null;   // always true
```

`playing` is `undefined`, never `null`, when nothing plays (`SoundscapeHandle.playing?: SoundscapeId`), so the bar shows even
when the sound is off. The fix is one word:

```ts
const playing = useSoundscape().playing !== undefined;
```

## Answer (pet-calm-kit owner)

Closed: `pet-rituals/screens/Lantern.tsx` compares with `!== undefined` now.
