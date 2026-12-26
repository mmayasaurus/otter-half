// For the tests of features and kits: an in-memory Raft of two phones that stands in for `@/core/sdk`.
//   vi.mock('@/core/sdk', () => import('@/kits/pet-cove-kit/testing'));
//   import { reset, use, setOnline, world } from '@/kits/pet-cove-kit/testing';
// Never import it from code that ships.
export * from './fakeSdk';
