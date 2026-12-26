// Every option of a line-up with its author and who picked it. Icon plus words, never colour alone (spec 3.6).
import type { JSX } from 'react';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { PartnerOtter } from '@/kits/party-stage-kit';
import type { Who } from '@/kits/party-stage-kit';
import { usePair } from '../hooks/usePair';
import { sameText } from '../logic/fake';
import { optionText } from '../logic/lineup';
import type { FactSnap, OptionId } from '../logic/types';
import { MonocleGlyph } from './glyphs';
import { Turn } from './motion';

function Pickers({ who }: { who: { who: Who; name: string }[] }): JSX.Element | null {
  if (who.length === 0) return null;
  return (
    <span className="flex flex-none items-center gap-1.5 text-[0.75rem] font-bold text-ink-2">
      <span className="flex -space-x-2">{who.map((w) => <span key={w.who.id} aria-hidden="true" className="rounded-full bg-surface p-0.5"><PartnerOtter who={w.who} size={26} silent /></span>)}</span>
      <span className="max-w-[5.5rem] leading-tight">{who.map((w) => w.name).join(' and ')} picked</span>
    </span>
  );
}

export function WhoWroteWhat(p: { fact: FactSnap; myFake: string | null; theirFake: string | null; myPick: OptionId; theirPick: OptionId }): JSX.Element {
  const { me, other } = usePair();
  const reduced = useReducedMotion();
  const { fact, myPick, theirPick } = p;
  const twin = sameText(p.myFake, p.theirFake);
  const chips = (mine: boolean, theirs: boolean) => [...(mine ? [{ who: me, name: 'You' }] : []), ...(theirs ? [{ who: other, name: other.name }] : [])];
  const house = (['D0', 'D1', 'D2'] as const).map((id) => ({
    id, text: optionText(id, fact, null), by: 'Barnacle', who: null as Who | null, picked: chips(myPick === id, theirPick === id),
  }));
  const rows = [
    { id: 'T', text: optionText('T', fact, null), by: 'The truth', who: null, picked: chips(myPick === 'T', theirPick === 'T') },
    ...(p.theirFake !== null ? [{ id: 'P', text: optionText('P', fact, p.theirFake), by: twin ? 'Both of you, thrown back' : `${other.name}'s fake`, who: other as Who, picked: chips(myPick === 'P', false) }] : []),
    ...(p.myFake !== null && !twin ? [{ id: 'M', text: optionText('P', fact, p.myFake), by: 'Your fake', who: me as Who, picked: chips(false, theirPick === 'P') }] : []),
    ...house,
  ];
  return (
    <section aria-label="Who wrote what">
      <h3 aria-hidden="true" className="mb-2 px-1 text-[0.75rem] font-extrabold uppercase tracking-[0.09em] text-ink-3">Who wrote what</h3>
      <ul className="flex flex-col gap-2">
        {rows.map((r, i) => {
          const bite = (r.id === 'P' || r.id === 'M') && r.picked.length > 0;
          return (
            <li key={r.id}>
              <Turn order={i}>
                <div data-source={r.id} className={cx('flex min-h-[3.25rem] items-center gap-3 rounded-[1.125rem] border-2 px-3 py-2',
                  r.id === 'T' ? 'border-good bg-good-soft' : bite ? 'border-pearl bg-pearl-soft' : 'border-line bg-surface')}>
                  <motion.span aria-hidden="true" className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-surface text-ink-2"
                    animate={r.picked.length > 0 && !reduced && !r.who && r.id !== 'T' ? { y: [0, 5, -3, 0] } : {}} transition={{ duration: 0.6, delay: 0.7 }}>
                    {r.id === 'T' ? <Check size={20} strokeWidth={3.5} className="text-good" /> : r.who ? <PartnerOtter who={r.who} size={34} mood={bite ? 'smug' : 'idle'} silent /> : <MonocleGlyph size={20} />}
                  </motion.span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold leading-snug [overflow-wrap:anywhere]">{r.text}</span>
                    <span className="block text-[0.8125rem] font-semibold leading-snug text-ink-2">{r.by}</span>
                  </span>
                  <Pickers who={r.picked} />
                </div>
              </Turn>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
