import { useEffect } from 'react';
import { ChevronsDown, Waves } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Button } from '@/core/ui';
import { motion } from 'motion/react';
import type { Cap } from '../logic/plan';

/** The one offer to go deeper. Nobody is waited for and nobody is named. */
export function TideRow({ cap, voted, onDeeper, onStay }: { cap: Cap; voted: boolean; onDeeper: () => void; onStay: () => void }) {
  return (
    <section aria-label="Go deeper?" data-tide="offer" className="rounded-card bg-surface p-4 text-ink shadow-card">
      <p className="mb-3 flex items-center gap-2 font-display text-lg font-semibold"><Waves aria-hidden="true" size={20} className="text-primary" />The water's fine here.</p>
      {voted ? (
        <p role="status" className="leading-snug text-ink-2">Noted. If you're both in, the next cards go deeper.</p>
      ) : (
        <div className="flex gap-2">
          <Button className="h-auto flex-1 py-2" onClick={() => { haptics.light(); sfx.tone(262, 0.2, { volume: 0.5 }); onDeeper(); }}>
            <span className="block leading-tight">Go deeper<span className="block text-xs font-semibold">Next stop: {cap === 2 ? 'Swim' : 'Dive'}</span></span>
          </Button>
          <Button variant="secondary" className="h-auto flex-1 py-2" onClick={() => { haptics.tap(); onStay(); }}>Stay here</Button>
        </div>
      )}
    </section>
  );
}

/** How the offer ended: the same words on both phones. */
export function TideResult({ text, deeper }: { text: string; deeper: boolean }) {
  const still = useReducedMotion();
  useEffect(() => { if (deeper) sfx.tone(196, 0.5, { volume: 0.5 }); }, [deeper]);
  return (
    <motion.p role="status" data-tide="result" initial={{ opacity: 0, y: still ? 0 : -8 }} animate={{ opacity: 1, y: 0 }}
      className="flex items-center justify-center gap-2 rounded-pill bg-surface-2 px-4 py-2.5 text-center font-semibold text-ink">
      {deeper ? <ChevronsDown aria-hidden="true" size={18} className="flex-none text-primary" /> : <Waves aria-hidden="true" size={18} className="flex-none text-primary" />}
      {text}
    </motion.p>
  );
}
