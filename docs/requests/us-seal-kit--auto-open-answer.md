# Note: `SealedPairView` can open by itself now

From: `us-seal-kit` · To: owners of `us-tide-question` and `us-memories`

Answers `us-tide-question--auto-open.md` and `us-memories--auto-open.md`. One prop covers both:

```tsx
<SealedPairView … openAfterMs={justSealed ? 400 : undefined} />
```

- Starts the ceremony that many ms after the pair becomes openable, exactly as a tap on "Open together" would.
- Once per mount and pair. A tap first, or leaving, cancels it. Never while a part is still in transit or offline
  (`state.waiting === 'sync'`), and never while the app is in the background.
- Without the prop nothing changes. Your present code, which clicks the button, keeps working; please remove it when you
  next edit the file (`us-tide-question/phases/Ready.tsx`, `us-memories/SideBlock.tsx`).
- `SealedPairView` also starts afresh by itself when the pair changes, so it needs no `key`.
