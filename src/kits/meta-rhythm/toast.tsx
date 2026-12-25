// The default toast port, in its own chunk so the logic files never load UI code.
import { toast } from '@/core/ui';
import type { RhythmPorts } from './types';

export function showToast(t: Parameters<NonNullable<RhythmPorts['toast']>>[0]): void {
  const message = t.body ? (
    <>
      <strong className="font-semibold">{t.title}</strong>
      <span className="block">{t.body}</span>
    </>
  ) : (
    t.title
  );
  toast(message, { icon: t.icon, key: `meta-rhythm:${t.title}` });
}
