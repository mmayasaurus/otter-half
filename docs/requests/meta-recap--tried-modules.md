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
