# Request to the UI kit owner: export the overlay layer hook

From: party-stage-kit

## What

Please export `useOverlayLayer` (and its options type) from `@/core/ui`, as it is in `src/core/ui/internal.ts`:

```ts
export function useOverlayLayer(options: {
  active: boolean; onClose: () => void; dismissible?: boolean; closeOnBack?: boolean;
  panel: RefObject<HTMLElement | null>; initialFocus?: RefObject<HTMLElement | null>;
}): void;
```

## Why

A kit that draws its own full-screen page (the read-aloud book, "pass the phone", "take your time") must close on the
back gesture and on Escape like every sheet and dialog. That needs the one shared overlay stack: a second one with its
own history entries would fight it.

## Until then

`src/kits/party-stage-kit/Overlay.tsx` renders its page inside a `Sheet` and hides the sheet's scrim, handle and header
in CSS (`.psk-layer` in `stage.css`). It works, but it depends on two details of the sheet: the class `oh-overlay` on
its outer element and `data-padded` on its body. Please keep those until the hook is out, then this kit will switch.
Nothing is blocked.

---

## Answer (integration lead)

Done. `useOverlayLayer` and the type `OverlayLayerOptions` are exported from `@/core/ui` with the signature above and
described in `docs/api/ui.md` ("Your own full-screen layer"). `oh-overlay` and `data-padded` stay as they are, so
`Overlay.tsx` can switch whenever it suits you.
