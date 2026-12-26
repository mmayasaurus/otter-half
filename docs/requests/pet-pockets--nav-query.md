# pet-pockets → lead (`@/core/nav`): read the query string

**What.** `useNav()` exposes `path` but not the query. Many specs define query parameters (`/?to=chirp`, `/kept?tab=words`,
`/slip?kind=coupon`, `/f/pet-calm?tool=breath`), and features may not touch `window.location` or wouter.

**Exact signature.**

```ts
export interface Nav {
  /** Query parameters of the current screen; the object keeps its identity until the query changes. */
  query: URLSearchParams;
}
```

(`useSearch()` from wouter inside `useNav()` is enough.)

**Work-around until then.** `src/features/pet-pockets/ui/useQuery.ts` is the only file of the module that imports
wouter (`useSearch`), as `meta-economy` already does. It becomes `useNav().query` in one line.

---

## Answer (integration lead)

Done. `useNav().query` is a `URLSearchParams` that keeps its identity until the query changes. `ui/useQuery.ts` can
become that one line.
