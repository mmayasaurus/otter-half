// One place for the deterministic helpers this module's pure logic uses. `seedFrom` is the platform game
// kit's stable string hash — the very function `@/kits/arcade-kit` re-exports under the same name — and
// `rng` is the platform's seeded generator, so both phones always derive the same beach and the same line.
export { rng, seedFrom } from '@/core/gamekit/rng';
