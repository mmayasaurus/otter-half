# us-tide-question → us-seal-kit: light replies for light answers

**What happens.** `ResponseTray` has one everyday reply bank and one `quiet` bank. Under a Splash answer such as "If
today had a title, it would be a slow breakfast" it offers "You don't have to carry this alone." and "It makes sense that
this matters to you." Kind words for a worry, odd ones for a breakfast. 231 of the 420 daily questions are Splash.

**Exact signature.**

```ts
interface ResponseTrayProps {
  /** 'light': playful lines for silly answers. Default 'warm', as today. `quiet` wins over both. */
  tone?: 'light' | 'warm';
}
// replies.ts
export const REPLIES_LIGHT: Record<ReplyKind, string[]>;
export function replyFor(kind: ReplyKind, seed: number, step: number, quiet: boolean, tone?: 'light' | 'warm'): string;
```

Lines in the spirit wanted: understand "Noted, with interest." / "I can see it now."; validate "Objectively correct." /
"No further questions."; care "Never change." / "I'd like to be there for that."

**Then.** `phases/Opened.tsx` and `phases/Theirs.tsx` pass `tone={day.depth === 1 ? 'light' : 'warm'}`.

**Workaround in place.** None: the lines belong to the kit, and its `quiet` bank is just as consoling.
