// The reveal: what we both picked up slides in from both sides and meets in the middle. Skippable, once per phone.
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { sfx } from '@/core/fx';
import { useMe, usePartner } from '@/core/sdk';
import { Avatar, Button } from '@/core/ui';
import { many } from '../data/copy';
import type { Style } from '../logic/types';

const EACH_MS = 300;
const ONE_BY_ONE = 8;
const SETTLE_MS = 1100;

export function Haul({ shared, style, onDone }: { shared: readonly string[]; style: Style; onDone(): void }) {
  const me = useMe();
  const partner = usePartner();
  const [shown, setShown] = useState(0);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (shown >= shared.length) {
      const timer = setTimeout(() => done.current(), SETTLE_MS);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => {
      if (style === 'clash') sfx.play('pop', { pitch: 1 + 0.07 * shown });
      else {
        sfx.tone(330, 0.16, { volume: 0.4 });
        sfx.tone(495, 0.22, { volume: 0.4, delay: 0.08 });
      }
      setShown(shown + 1 >= ONE_BY_ONE ? shared.length : shown + 1);
    }, shown === 0 ? 500 : EACH_MS);
    return () => clearTimeout(timer);
  }, [shown, shared.length, style]);

  const clash = style === 'clash';
  const what = clash ? `${many(shown, 'word')} clashed` : `${shown} ${shown === 1 ? 'echo' : 'echoes'}`;
  return (
    <div className="mx-auto flex min-h-full w-full max-w-md flex-col gap-5" data-testid="haul">
      <div className="flex items-center justify-between gap-2 px-2">
        <Avatar member={me} size={56} mood="excited" />
        <p className="text-center font-display text-2xl leading-tight font-bold text-balance" role="status">{shared.length === 0 ? 'Not one word in common' : what}</p>
        <Avatar member={partner} size={56} mood="excited" />
      </div>
      <ul className={`flex grow flex-col items-center gap-2 overflow-hidden ${shared.length <= ONE_BY_ONE ? 'justify-center' : ''}`} aria-hidden="true">
        {shared.slice(0, shown).map((word) => (
          <li key={word} className="relative grid h-9 w-full shrink-0 place-items-center">
            {[-1, 1].map((side) => (
              <motion.span
                key={side} initial={{ x: 150 * side, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.25, ease: 'easeIn' }}
                className={`col-start-1 row-start-1 rounded-pill border-2 px-4 py-1 font-bold ${clash ? 'flotsam-burst border-cove bg-cove-soft' : 'border-accent bg-accent-soft shadow-card'}`}
              >
                {word}
              </motion.span>
            ))}
            <motion.span className={`col-start-1 row-start-1 font-bold ${clash ? 'text-ink-2' : 'translate-x-24 text-ink'}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.45, duration: 0.2 }}>
              {clash ? <><s>{word}</s> ±0</> : '×2'}
            </motion.span>
          </li>
        ))}
      </ul>
      <Button variant="secondary" block onClick={onDone}>Skip</Button>
    </div>
  );
}
