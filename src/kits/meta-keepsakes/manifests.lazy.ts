// Development: each module's keepsakes.ts by itself, so one broken file cannot take the Logbook down (see discover.ts).
export const manifests = import.meta.glob(
  ['/src/{features,kits}/*/keepsakes.ts', '!/src/kits/us-common-kit/keepsakes.ts'],
  { import: 'default' },
);
