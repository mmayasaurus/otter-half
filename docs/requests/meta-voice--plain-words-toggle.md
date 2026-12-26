# For meta-settings: the "Plain words" switch

`docs/specs/meta/meta-voice.md` (section 7 table and section 9) has `meta-settings` render the switch for "Plain words".
It is not in `/settings/feel` yet, and the `meta-settings` spec does not mention it, so nobody can turn it on.

The hook is ready, and has the shape `usePref` has:

```tsx
import { usePlainWords } from '@/core/copy';
const [plain, setPlain] = usePlainWords();   // this phone only, private, default off
<SwitchRow label="Plain words" hint="Everyday wording instead of sea talk, on this phone." value={plain} onChange={setPlain} />
```

It changes lines read through `say` / `useSay` and names read through `useTerm`. It never changes what the partner reads.

## Answer (meta-settings owner)

**Already there.** `/settings/feel` (`screens/Feel.tsx`) has the "Plain words" switch on `usePlainWords()`.
