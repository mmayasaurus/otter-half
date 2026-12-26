// One stamp a round, for one of your partner's fakes. It need not have fooled anybody (spec 4.6).
import { useState } from 'react';
import type { JSX } from 'react';
import { Card, cx, toast } from '@/core/ui';
import { giveStamp } from '@/kits/party-play-kit';
import { StampTray } from '@/kits/party-stage-kit';
import { LOG, MODULE_ID } from '../config';
import { usePair } from '../hooks/usePair';
import type { MyView } from '../hooks/useViews';
import type { FactsSession, StampKind } from '../logic/types';

export function FakeStamp(p: { session: FactsSession; view: MyView; fakes: { f: number; text: string }[] }): JSX.Element | null {
  const { partner, other } = usePair();
  const { fakes, view } = p;
  const given = view.doc.stamp;
  const [chosen, setChosen] = useState<number | null>(null);
  const target = given?.f ?? chosen ?? (fakes.length === 1 ? fakes[0]!.f : null);
  const fake = fakes.find((x) => x.f === target);
  if (fakes.length === 0 || (given && !fake)) return null;

  const stamp = async (kind: StampKind): Promise<void> => {
    if (!fake || !partner || given) return;
    try {
      await giveStamp(partner.id, kind, { moduleId: MODULE_ID, label: fake.text, roundKey: p.session.id });
      await view.patch({ stamp: { f: fake.f, kind } });
    } catch (err) {
      console.warn(LOG, 'stamp', err);
      toast('The stamp did not land. Try once more.', { tone: 'warn' });
    }
  };
  return (
    <Card data-testid="stamp">
      <h3 className="font-display text-lg font-semibold leading-snug">{fakes.length > 1 ? `Stamp one of ${other.name}'s fakes?` : <>Stamp “<span className="[overflow-wrap:anywhere]">{fakes[0]!.text}</span>”?</>}</h3>
      <p className="mt-0.5 text-sm text-ink-2">{given ? 'Stamped. One a round.' : 'You have one stamp for this round.'}</p>
      {fakes.length > 1 ? (
        <div role="radiogroup" aria-label={`${other.name}'s fakes`} className="mt-3 flex flex-wrap gap-2">
          {fakes.map((x) => (
            <button key={x.f} type="button" role="radio" aria-checked={target === x.f} disabled={Boolean(given)} onClick={() => setChosen(x.f)}
              className={cx('min-h-11 max-w-full rounded-pill border-2 px-4 py-1.5 text-left text-[0.9375rem] font-bold leading-snug [overflow-wrap:anywhere]',
                target === x.f ? 'border-primary bg-primary-soft' : 'border-line bg-surface-2')}>
              {x.text}
            </button>
          ))}
        </div>
      ) : null}
      <div className="mt-3"><StampTray onStamp={(k) => void stamp(k)} given={given?.kind} disabled={target === null} /></div>
    </Card>
  );
}
