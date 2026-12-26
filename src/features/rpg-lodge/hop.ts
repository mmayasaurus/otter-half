// Items hop from the stepper into the pile, each with a slightly higher plink. Pure decoration.
import { sfx } from '@/core/fx';
import type { Part } from './model';

const MOST = 8;
const EVERY_MS = 60;
const FLIGHT_MS = 480;

/** At most eight, shared out so that every kind of thing is seen. */
export function hopList(part: Part): string[] {
  const left = Object.entries(part).map(([id, n]) => [id, id === 'shells' ? Math.ceil(n / 10) : n] as [string, number]);
  const out: string[] = [];
  while (out.length < MOST && left.some(([, n]) => n > 0)) {
    for (const row of left) if (row[1] > 0 && out.length < MOST) { out.push(row[0]); row[1] -= 1; }
  }
  return out;
}
export function hopItems(box: HTMLElement, part: Part): void {
  const sheet = box.parentElement ?? box;
  hopList(part).forEach((id, i) => {
    const from = box.querySelector(`[data-hop-from="${CSS.escape(id)}"]`)?.getBoundingClientRect();
    const pile = sheet.querySelector(`[data-pile="${CSS.escape(id)}"]`);
    const icon = pile?.querySelector('svg');
    const to = pile?.getBoundingClientRect();
    if (!from || !to || !icon) return;
    const el = document.createElement('span');
    el.className = 'lodge-fly';
    el.setAttribute('aria-hidden', 'true');
    const x = from.right - 70 - (i % 3) * 14;
    el.style.cssText = `left:${x}px;top:${from.top + 4}px;animation-delay:${i * EVERY_MS}ms;--dx:${to.left - x}px;--dy:${to.top - from.top}px`;
    el.append(icon.cloneNode(true));
    document.body.append(el);
    sfx.tone(660 * 2 ** ((i * 2) / 12), 0.08, { type: 'triangle', volume: 0.16, delay: (i * EVERY_MS) / 1000 });
    setTimeout(() => el.remove(), i * EVERY_MS + FLIGHT_MS);
  });
}
