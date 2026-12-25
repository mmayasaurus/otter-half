// Every outgoing link of the Float (spec 4.5): one function per target, each returning null when the target
// feature is not installed, so the caller renders nothing (never a disabled or "coming soon" control).
// Sub-paths follow the sibling specs' documented query parameters; every target also works at its root.
export interface LinkTarget { feature: string; sub: string }
export type Installed = (featureId: string) => boolean;

const FROM = 'from=pet-cove';
const to = (has: Installed, feature: string, sub: string): LinkTarget | null => (has(feature) ? { feature, sub } : null);

export const links = {
  fluffUp: (has: Installed) => to(has, 'pet-checkin', `/?${FROM}`),
  breath: (has: Installed) => to(has, 'pet-calm', `/?tool=breath&pattern=even-tide&seconds=60&${FROM}`),
  voyages: (has: Installed) => to(has, 'pet-voyages', `/?${FROM}`),
  forage: (has: Installed) => to(has, 'pet-goals', `/?${FROM}`),
  forageAdd: (has: Installed) => to(has, 'pet-goals', `/new?${FROM}`),
  lookingPool: (has: Installed) => to(has, 'pet-wardrobe', `/?${FROM}`),
  chirp: (has: Installed) => to(has, 'pet-pockets', `/?to=chirp&${FROM}`),
  pocket: (has: Installed) => to(has, 'pet-pockets', `/?to=pocket&${FROM}`),
  /** A Today row with no launch link of its own opens in the module that owns it. */
  item: (has: Installed, module: string, itemId: string) =>
    to(has, module, `/?item=${encodeURIComponent(itemId)}&${FROM}`),
};
