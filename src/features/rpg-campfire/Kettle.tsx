// One question for two people, a lid, and what becomes of the evening.
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useFeature } from '@/core/registry';
import { Button } from '@/core/ui';
import { rollInt, rollKey } from '@/kits/rpg-engine';
import { SealedPairPanel, useRpgUiPrefs } from '@/kits/rpg-ui';
import { WHISTLES } from './content/lines';
import { MAX_SWAPS } from './deal';
import { Answer, halves, Joined, spoken } from './forms';
import type { Answering } from './forms';
import { isBurnt, isOpen, onShelf } from './keep';
import { t } from './strings';
import type { NightView } from './useNight';

/** Paper going up as sparks. Decoration only. */
function Sparks() {
  return (
    <span className="pointer-events-none absolute inset-0 overflow-visible" aria-hidden="true">
      {Array.from({ length: 14 }, (_, i) => (
        <motion.span
          key={i} className={i % 3 ? 'absolute bottom-0 size-1.5 rounded-pill bg-warn' : 'absolute bottom-0 size-2 rounded-pill bg-accent'} style={{ left: `${6 + i * 6.5}%` }}
          initial={{ y: 0, opacity: 0 }} animate={{ y: -90 - (i % 5) * 26, x: ((i % 4) - 1.5) * 14, opacity: [0, 1, 0] }} transition={{ delay: (i % 6) * 0.08, duration: 1.2, ease: 'easeOut' }}
        />
      ))}
    </span>
  );
}

function Afterwards({ v }: { v: NightView }) {
  const nav = useNav();
  const calm = useReducedMotion();
  const { quickReveals } = useRpgUiPrefs();
  const chat = useFeature('us-chat').feature;
  const [justNow, setJustNow] = useState<'keep' | 'burn' | null>(null);
  const { mine } = v.pair;
  const lively = !calm && !quickReveals;
  const talk = chat && v.hasPartner && <Button variant="ghost" onClick={() => nav.open('us-chat', '/')}>{t('kettle.talk')}</Button>;
  if (mine?.keep === 'keep' || mine?.keep === 'hidden') {
    const kept = mine.keep === 'keep';
    return (
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="-mb-3 flex flex-col items-center text-xl" aria-hidden="true">⭐<span className="h-3 w-0.5 bg-line-strong" /></span>
        <motion.p
          role="status" className="origin-top rounded-control border-2 border-line bg-warn-soft px-4 py-2 font-display font-semibold"
          initial={justNow === 'keep' && lively ? { rotate: -14, scale: 1.4, opacity: 0 } : false} animate={{ rotate: justNow === 'keep' && lively ? [-14, 9, -5, 2, 0] : 0, scale: 1, opacity: 1 }} transition={{ duration: 0.9 }}
        >
          <span aria-hidden="true">🏷️ </span>{t(!kept ? 'kettle.tucked' : onShelf(v.pair) ? 'kettle.kept.both' : 'kettle.kept')}
        </motion.p>
        <Button variant="ghost" size="sm" onClick={() => v.act.keep(kept ? 'hidden' : 'keep')}>{t(kept ? 'evening.tuck' : 'evening.back')}</Button>
        {talk}
      </div>
    );
  }
  if (isBurnt(mine)) {
    return (
      <div className="relative flex flex-col items-center gap-2 text-center">
        {justNow === 'burn' && lively && <Sparks />}
        <p role="status" className="font-display font-semibold">{t('kettle.burnt')}</p>
        {talk}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" className="flex-1" onClick={() => { setJustNow('keep'); sfx.play('flip'); v.act.keep('keep'); }}>{t('kettle.keep')}</Button>
        <Button variant="secondary" className="flex-1" onClick={() => { setJustNow('burn'); sfx.play('whoosh'); v.act.keep('burn'); }}>{t('kettle.burn')}</Button>
      </div>
      {talk}
    </div>
  );
}

export function Kettle({ v, answer, onPass }: { v: NightView; answer: Answering; onPass(): void }) {
  const night = v.night!;
  const { prompt } = night;
  const { pair } = v;
  const both = isOpen(pair);
  // a lid I have looked under before is simply off
  const [seen, setSeen] = useState(pair.mine?.seenAt !== undefined);
  const [heard, setHeard] = useState('');
  const canSwap = !pair.mine && !pair.theirs && night.setAside.length < MAX_SWAPS && v.online;
  const { mine, theirs } = halves(night, pair, v.seat, v.partnerName);
  const whistle = WHISTLES[rollInt(v.seed, rollKey('camp', v.runId, 0, 'whistle', 'pick'), WHISTLES.length)];
  useEffect(() => { if (!both) setSeen(false); }, [both]);

  const controls = (
    <div className="grid grid-cols-2 gap-2">
      <Button variant="secondary" size="lg" className="col-span-2" disabled={!answer.written} onClick={answer.seal}>{t('kettle.seal')}</Button>
      {canSwap && <Button variant="secondary" onClick={() => { sfx.play('flip'); answer.swap(); }}>{t('kettle.swap')}</Button>}
      <Button variant="secondary" className={canSwap ? undefined : 'col-span-2'} onClick={onPass}>{t('kettle.pass')}</Button>
    </div>
  );
  const sealed = (
    <div className="flex flex-col items-center gap-2 text-center">
      <p className="text-ink-2">{t(v.hasPartner ? 'kettle.keeps' : 'kettle.keeps.fray')}</p>
      <Button variant="secondary" disabled={!v.online} onClick={v.act.unseal}>{t('kettle.out')}</Button>
      {v.hasPartner && !v.partnerHere && (
        <Button variant="ghost" disabled={pair.mine?.told || !v.online} onClick={() => { sfx.play('whoosh'); v.act.tell(); }}>
          {pair.mine?.told ? t('kettle.told') : t('kettle.tell', { partner: v.partnerName })}
        </Button>
      )}
    </div>
  );
  return (
    <section className="flex flex-col gap-3" data-testid="stage-kettle">
      <header className="flex flex-col gap-1.5">
        <p className="text-ink-2 italic">{night.kind === 'festival' ? t('kettle.festival') : whistle}</p>
        {prompt.round > 1 && <p className="text-sm font-bold">{t('kettle.return')}</p>}
        <motion.h2 key={prompt.id} data-testid="prompt" className="font-display text-xl leading-snug font-semibold wrap-anywhere" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>{prompt.text}</motion.h2>
        {answer.changed && !pair.mine && <p role="status" className="text-sm font-bold text-ink-2">{t('kettle.changed')}</p>}
      </header>
      <SealedPairPanel
        state={both ? 'both' : pair.mine ? 'mine-sealed' : pair.theirs ? 'theirs-sealed' : 'draft'} partnerName={v.partnerName} what="answer" revealStyle="kettle"
        revealKey={`kettle.${v.runId}`} revealed={seen} partnerActive={v.partnerHere} offline={!v.online}
        mine={mine ?? <Answer v={v} answer={answer} />} theirs={both ? theirs : undefined}
        onRevealed={() => { setSeen(true); setHeard(both ? spoken(night, pair, v.me.name, v.partnerName) : ''); v.act.look(); }}
        footer={both ? (
          <>
            <Joined night={night} pair={pair} seat={v.seat} still={pair.mine.seenAt !== undefined && !heard} />
            {v.before && (
              <details className="rounded-control bg-surface-2 px-3 py-2">
                <summary className="min-h-8 cursor-pointer font-semibold">{t('kettle.before')}</summary>
                {(() => {
                  const then = halves(v.before.night, v.before.pair, v.seat, v.partnerName);
                  return <div className="flex flex-col gap-2 pt-1">{then.mine}{then.theirs}</div>;
                })()}
              </details>
            )}
            <Afterwards v={v} />
          </>
        ) : pair.mine ? sealed : controls}
      />
      <p className="oh-sr" aria-live="polite">{heard}</p>
    </section>
  );
}
