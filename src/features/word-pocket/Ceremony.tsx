// The count ceremony (spec 4.7, 8): once per member, for the highest milestone reached. It pays and posts nothing.
import { useEffect, useState } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Button, Dialog, cx } from '@/core/ui';
import { LetterTile } from '@/kits/word-play-kit';
import { PocketOtter } from './art';
import { CEREMONY, copy, sr } from './content';
import { milestoneProgress } from './logic/album';
import { markMilestone, usePocket } from './store';

/** The album can arrive in two parts, from this phone and then from the server; wait for the second. */
const CALM_MS = 700;
const TILES = 5;

export function Ceremony({ milestoneSeen }: { milestoneSeen: number | null }) {
  const { me, album, stats } = usePocket();
  const still = useReducedMotion();
  const [showing, setShowing] = useState<number | null>(null);
  const { reached } = milestoneProgress(stats.count);

  useEffect(() => {
    if (milestoneSeen === null || reached <= milestoneSeen) return;
    const timer = setTimeout(() => {
      setShowing(reached);
      markMilestone(reached);
      sfx.play('levelup');
      haptics.success();
    }, CALM_MS);
    return () => clearTimeout(timer);
  }, [reached, milestoneSeen]);

  const words = [...album].sort((a, b) => b.find.foundAt - a.find.foundAt).slice(0, TILES).map((item) => item.word);
  return (
    <Dialog
      open={showing !== null} onClose={() => setShowing(null)} title={copy.total(showing ?? 0)} body={CEREMONY[showing ?? 0]}
      actions={<Button block onClick={() => setShowing(null)}>{copy.tuck}</Button>}
    >
      <PocketOtter look={me.otter} mood="excited" />
      <div className={cx('wpo-spill', still && 'wpo-still')} role="img" aria-label={sr.ceremony(words)}>
        {words.map((word, i) => (
          <span key={word} style={{ '--i': i } as React.CSSProperties}><LetterTile letter={word[0]!} size="md" index={i} /></span>
        ))}
      </div>
    </Dialog>
  );
}
