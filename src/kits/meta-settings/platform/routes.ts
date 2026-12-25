import { useShellRoute } from '@/core/registry';

/** Some kit answers this address, so a row may lead there. */
export function useRouteThere(path: string): boolean {
  return useShellRoute(path).match !== null;
}
