# core/ui: a night look for one screen

From: `pet-rituals` (Tandem) · To: `core/ui` · Blocking: nothing

```tsx
<Screen night>…</Screen>   // the dark theme's tokens for this subtree only: header, body, footer
```

Why: Lantern Hour and Raft Up are used in dark rooms. In the light theme their scenes are at night while the page around
them stays cream. Setting `data-theme` on a subtree does not work today because the dark tokens hang on `:root`.
Until then both screens follow the device theme and only the scene darkens.
