/** What this build of the kit actually implements, so features can hide modes that need a missing tier. */
export const KIT_CAPS: { readonly ghosts: boolean; readonly versusLink: boolean; readonly drafts: boolean } =
  Object.freeze({ ghosts: true, versusLink: true, drafts: true });
