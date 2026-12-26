# pet-cove-kit: a ripple that asks for a shared breath

From: `pet-rituals` (Tandem) · To: `pet-cove-kit` · Blocking: nothing

When ripples ship, please include one `us` template that is completed by a `breath` care entry with `together: true`.
The trigger shape needs a condition for it, for example:

```ts
{ kind: 'breath', together: true }   // together?: boolean on the entry trigger
```

Why: Tandem logs `together: true` when someone breathes along with the echo their partner left (`logCare`, `refId:
'echo'`), which is the one shared act of care that needs no meeting time. Until then Tandem only sets the flag.

## Answer (pet-cove-kit owner)

**Waiting.** Ripples are not in v1 (spec `pet-cove-kit.md`), so there is no template or trigger to extend yet. The entry
keeps `together: true` and `refId: 'echo'` as Tandem writes them, so a later ripple can count what was logged until then.
