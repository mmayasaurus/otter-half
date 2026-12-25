// Production: every module's keepsakes.ts in one chunk (see discover.ts).
export const manifests = import.meta.glob(
  ['/src/{features,kits}/*/keepsakes.ts', '!/src/kits/us-common-kit/keepsakes.ts'],
  { eager: true, import: 'default' },
);
