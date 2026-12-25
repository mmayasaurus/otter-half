import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { Button } from '@/core/ui';
import { useResolved, wildcardDeck } from '@/kits/party-deck-kit';
import { CountdownRing, PromptCard } from '@/kits/party-stage-kit';

/** A wildcard in front of the next card: something small to do. It is never counted and never moves on by itself. */
export function Interlude({ cardId, onDone }: { cardId: string; onDone: () => void }) {
  const { status, cards } = useResolved(wildcardDeck, [cardId]);
  const dealt = cards[0];
  const gone = status === 'error' || (status === 'ready' && dealt?.source !== 'wildcard');
  useEffect(() => { if (gone) onDone(); }, [gone, onDone]);
  if (dealt?.source !== 'wildcard') return <PromptCard text="" />;
  const { text, seconds } = dealt.card;
  return (
    <PromptCard eyebrow="Wildcard" text={text}
      actions={seconds ? <div className="flex w-full justify-center"><Glass seconds={seconds} /></div> : undefined} />
  );
}

export function InterludeButtons({ onDone }: { onDone: () => void }) {
  return (
    <div className="flex gap-2">
      <Button className="flex-1" size="lg" icon={<Sparkles aria-hidden="true" />} onClick={() => { haptics.light(); sfx.play('success', { volume: 0.6 }); onDone(); }}>Done</Button>
      <Button variant="ghost" size="lg" onClick={onDone}>Skip</Button>
    </div>
  );
}

/** An hourglass for wildcards that like one. Starts when tapped; nothing happens when it runs out. */
function Glass({ seconds }: { seconds: number }) {
  const total = seconds * 1000;
  const [left, setLeft] = useState(total);
  const [end, setEnd] = useState<number | null>(null);
  useEffect(() => {
    if (end === null) return undefined;
    const id = setInterval(() => {
      const ms = Math.max(0, end - Date.now());
      setLeft(ms);
      if (ms === 0) setEnd(null);
    }, 200);
    return () => clearInterval(id);
  }, [end]);
  return (
    <span className="flex flex-col items-center gap-2">
      <CountdownRing calm ms={left} total={total} size={72} />
      {end === null ? (
        <Button size="sm" variant="secondary" onClick={() => { setLeft(total); setEnd(Date.now() + total); }}>
          {left === total ? 'Turn the glass' : 'Once more'}
        </Button>
      ) : null}
    </span>
  );
}
