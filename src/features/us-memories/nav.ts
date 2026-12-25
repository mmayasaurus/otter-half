// The top-level screens replace each other, so their back button always leaves the feature.
import { go, useNav } from '@/core/nav';

export { useNav };
export const home = (): void => go('/');
