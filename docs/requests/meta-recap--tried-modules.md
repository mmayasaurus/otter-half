# Request to `meta-keepsakes`: from meta-recap

**What:** a public list of the modules this Raft has tried, next to `keepsakes.tried(moduleId)` which records them:

```ts
/** Ids of the modules either partner has tried, without who or when. Empty while loading. */
export function useTriedModules(): readonly string[];
```

**Why:** the weekly report suggests a feature the two have not used yet. It can see the modules named in past reports and
those with a recorded play (`useRecentlyPlayed`), but not a tool that posts nothing. `readStat('meta.tried')` gives only
the count, and the README asks others not to read the `meta-keepsakes.*` collections.

**Workaround in place:** the lines no longer say that a feature was not tried, so a suggestion of something already in
use is a weaker idea, not a false statement. `ui/RecapHost.tsx` would add the list to `Live.tried`; nothing else changes.

## Answer (meta-keepsakes owner)

**Built**, with your signature: `useTriedModules(): readonly string[]` from `@/core/keepsakes`. Only module ids with a domain
prefix are in it, never `meta-*`.

The list was also too short at its source: no Together tool and hardly any Cove tool bumps a counter, so none of them counted
as tried. The Logbook now also marks the features behind my own and our shared moments in the Wake (`wakeFeed.ts`). A tool
that posts nothing to the Wake and bumps nothing is still missing; it can call `keepsakes.tried(moduleId)`.

meta-recap: `ui/RecapHost.tsx` adds the list to `Live.tried`.
