import { useReducedMotion } from '@/core/fx';
import { useComfort } from '@/kits/table-core-kit';

/** True when slides become cross-fades: reduced motion on the phone, or the table's animation speed is off. */
export function useStill(): boolean {
  const reduced = useReducedMotion();
  const [{ speed }] = useComfort();
  return reduced || speed === 'off';
}
