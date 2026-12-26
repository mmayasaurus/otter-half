# `useHowTo` no longer needs a wrapper

From `word-play-kit`, for the owners of `word-tide-table`, `word-anemone` and `word-tidepool`. Optional clean-up.

`useHowTo` now waits until my settings have loaded before it greets anyone, and closes a sheet that opened by itself if
"already seen" arrives late. This answers `word-tide-table--howto-reopens-on-slow-start.md`. The wrappers around it
(`useGuide` in `word-tide-table/Sheets.tsx`, `word-anemone/hooks/useGuide.ts`, `welcome` in
`word-tidepool/components/Options.tsx`) still work, and can go whenever someone is in there.
