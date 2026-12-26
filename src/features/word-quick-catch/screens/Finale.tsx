// The weighing (spec 3.5): totals, the verdict line, what stood out, and the next cast.
import { useEffect, useState } from 'react';
import { ArrowRight, Flag, Star } from 'lucide-react';
import { motion } from 'motion/react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import type { Member } from '@/core/sdk';
import { Badge, Button, Card, Currency, ListRow, OtterAvatar, Screen, Section, toast } from '@/core/ui';
import { OwnerBadge } from '@/kits/word-play-kit';
import { OPEN_CASTS_MAX } from '../config';
import { t } from '../data/strings';
import { CastOutOfReach, LetterPebble, LoadingScreen } from '../parts/bits';
import { createCast, forgetHaul, haulOf, useCast, useCasts, useStars } from '../store';
import type { CastView } from '../store';
import type { GameFinal } from '../types';

const COUNT_MS = 1200;

/** Runs from 0 to 1 once, ticking along. */
function useCountUp(live: boolean, steps: number): number {
  const [at, setAt] = useState(live ? 0 : 1);
  useEffect(() => {
    if (!live) return;
    const start = performance.now();
    let frame = 0;
    let ticked = 0;
    const run = () => {
      const next = Math.min(1, (performance.now() - start) / COUNT_MS);
      const tick = Math.floor((next * steps) / 4);
      if (tick > ticked) {
        ticked = tick;
        sfx.play('tick', { volume: 0.4, pitch: 1 + next * 0.5 });
      }
      setAt(next);
      if (next < 1) frame = requestAnimationFrame(run);
    };
    frame = requestAnimationFrame(run);
    return () => cancelAnimationFrame(frame);
  }, [live, steps]);
  return at;
}

function verdictLine(final: GameFinal, id: string, [me, partner]: [Member, Member]): string {
  const d = Math.abs((final.totals[me.id] ?? 0) - (final.totals[partner.id] ?? 0));
  if (final.winner === 'draw' || d === 0) return t.any('clash.level', {}, { seed: id });
  const w = final.winner === me.id ? me.name : partner.name;
  if (d === 1) return t('clash.whisker', { w });
  return t.any(d >= 15 ? 'clash.landslide' : 'clash.by', { w, d }, { seed: id });
}

function Bars({ cast, final }: { cast: CastView; final: GameFinal }) {
  const still = useReducedMotion();
  const { me, partner, rounds } = cast;
  const most = Math.max(1, ...final.byRound.flatMap((r) => Object.values(r)));
  return (
    <Card>
      <ul className="flex flex-col gap-4">
        {rounds.map((view, i) => (
          <li key={view.n} className="flex items-center gap-3">
            <LetterPebble letter={view.def.letter} faceUp px={40} />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              {[me, partner].map((m) => {
                const points = final.byRound[i]?.[m.id] ?? 0;
                return (
                  <div key={m.id} className="flex items-center gap-2">
                    <OwnerBadge owner={m.id} size="xs" />
                    <span className="h-3 min-w-0 flex-1 overflow-hidden rounded-pill bg-surface-2">
                      <motion.span
                        className="block h-full origin-left rounded-pill bg-tone" style={{ width: `${(points / most) * 100}%`, opacity: m.id === me.id ? 1 : 0.6 }}
                        initial={still ? false : { scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.6, delay: 0.2 + i * 0.15, ease: 'easeOut' }}
                      />
                    </span>
                    <span className="nums w-6 text-right font-bold text-ink"><span className="sr-only">{`Round ${view.n}, ${m.name}: `}</span>{points}</span>
                  </div>
                );
              })}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Weighed({ cast, final }: { cast: CastView; final: GameFinal }) {
  const nav = useNav();
  const still = useReducedMotion();
  const { open } = useCasts();
  const { stars } = useStars();
  const { id, game, me, partner, rounds } = cast;
  const [haul] = useState(() => haulOf(id));
  const fresh = haul !== undefined;
  useEffect(() => () => void forgetHaul(id), [id]);
  const [busy, setBusy] = useState(false);

  const clash = game.style === 'clash';
  const mine = final.totals[me.id] ?? 0;
  const theirs = final.totals[partner.id] ?? 0;
  const at = useCountUp(fresh && !still, mine + theirs);
  const counted = at >= 1;
  const won = final.winner === me.id;
  const draw = final.winner === 'draw';

  useEffect(() => {
    if (!counted || !fresh) return;
    if (clash) {
      sfx.play(won ? 'win' : draw ? 'match' : 'success');
      if (won) haptics.success();
      if (!still && won) celebrate('confetti');
      if (!still && draw) celebrate('hearts');
    } else {
      sfx.play('success');
      haptics.medium();
      if (!still && (final.tier ?? 0) >= 2) celebrate('stars');
    }
    // One celebration, when the counting stops.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counted]);

  const again = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const next = await createCast({ style: game.style, secs: game.secs, packs: game.packs, custom: game.custom, home: game.home });
      sfx.play('whoosh');
      nav.go(`/g/${next}`);
    } catch (error) {
      console.warn('word-quick-catch: cast not created', error);
      toast(t('packs.error'), { tone: 'warn' });
      setBusy(false);
    }
  };

  const mood = (m: Member) => (draw || (final.tier ?? 0) === 4 ? 'love' : final.winner === m.id ? 'excited' : 'happy');
  const kept = stars.filter((s) => s.data.game === id);
  const full = open.length >= OPEN_CASTS_MAX;
  const paid = haul && haul.shells + haul.pearls > 0;

  return (
    <Screen
      title={t(`style.${game.style}.with`, { p: partner.name })} subtitle="The catch, weighed" back={() => nav.go('/')}
      footer={
        <div className="flex flex-col gap-2">
          {full && <p role="status" className="text-center text-sm font-semibold text-ink-2">{t('lobby.full')}</p>}
          <Button block size="lg" icon="🎣" loading={busy} disabled={full} onClick={() => void again()}>{t('btn.again')}</Button>
          <Button block variant="ghost" onClick={() => nav.go('/')}>{t('gone.back')}</Button>
        </div>
      }
    >
      <div className="mx-auto flex max-w-lg flex-col gap-4">
        <Card tone={clash ? 'accent' : 'good'} className="flex flex-col items-center gap-3 text-center">
          {/* On a draw the two of them hold paws: they simply float closer. */}
          <div className={draw || !clash ? 'flex items-end justify-center' : 'flex items-end justify-center gap-10'}>
            {[me, partner].map((m) => (
              <div key={m.id} className="flex min-w-24 flex-col items-center gap-1">
                <OtterAvatar look={m.otter} size={92} mood={counted ? mood(m) : 'calm'} />
                <span className="max-w-32 truncate text-sm font-bold text-ink-2">{m.name}</span>
                {clash && <span className="nums font-display text-5xl leading-none font-bold text-ink">{Math.round((m.id === me.id ? mine : theirs) * at)}</span>}
              </div>
            ))}
          </div>
          {!clash && <p className="nums font-display text-2xl font-bold text-ink">{t('final.matches', { n: Math.round(final.matches * at) })}</p>}
          <div className="min-h-[2lh]">
            {counted && (
              <motion.div initial={still ? { opacity: 0 } : { scale: fresh ? 1.5 : 1, opacity: fresh ? 0 : 1, rotate: fresh ? -6 : 0 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 17 }}>
                {clash ? <p className="font-display text-xl font-bold text-balance text-ink">{verdictLine(final, id, [me, partner])}</p> : (
                  <>
                    <p className="font-display text-3xl font-bold text-good">{t(`tier.${final.tier ?? 0}`)}</p>
                    <p className="text-ink-2">{t(`tier.${final.tier ?? 0}.line`)}</p>
                  </>
                )}
              </motion.div>
            )}
          </div>
          {!clash && <p className="nums text-sm font-bold text-ink-2">{t('final.combined', { n: mine + theirs })}</p>}
          {paid && counted && (
            <div className="flex flex-wrap justify-center gap-2" role="status">
              {haul.shells > 0 && <Currency kind="shells" amount={haul.shells} signed pill />}
              {haul.pearls > 0 && <Currency kind="pearls" amount={haul.pearls} signed pill />}
              {haul.improved && <Badge tone="accent" icon={Star}>New best</Badge>}
            </div>
          )}
        </Card>

        <Bars cast={cast} final={final} />

        <div className="flex flex-wrap justify-center gap-2">
          <Badge icon="🟰">{`Matches: ${final.matches}`}</Badge>
          <Badge icon="🤨">{`Really? count: ${me.name} ${final.reallys[me.id] ?? 0} · ${partner.name} ${final.reallys[partner.id] ?? 0}`}</Badge>
          <Badge icon={Flag}>{`Appeals spent: ${me.name} ${final.appeals[me.id] ?? 0} · ${partner.name} ${final.appeals[partner.id] ?? 0}`}</Badge>
          {final.sweeps.length > 0 && <Badge tone="good" icon="🧹">{`Sweeps: ${final.sweeps.length}`}</Badge>}
        </div>

        {kept.length > 0 && (
          <Section title="Keepers from this cast">
            <Card padded={false}>
              {kept.map((s) => <ListRow key={s.id} leading={<OwnerBadge owner={s.data.author} />} title={s.data.answer} subtitle={s.data.catText} clamp={false} />)}
            </Card>
          </Section>
        )}

        <Section title="Look back">
          <Card padded={false}>
            {rounds.map((view) => (
              <ListRow
                key={view.n} leading={<LetterPebble letter={view.def.letter} faceUp px={40} />} title={`Round ${view.n}`}
                trailing={<ArrowRight size={18} aria-hidden="true" />} onClick={() => nav.go(`/g/${id}/r/${view.n}`)}
              />
            ))}
          </Card>
        </Section>
      </div>
    </Screen>
  );
}

export function Finale({ id }: { id: string }) {
  const nav = useNav();
  const state = useCast(id);
  const cast = state.status === 'ready' ? state.cast : null;
  const early = cast !== null && !(cast.game.final && cast.weighed);
  useEffect(() => {
    if (early) nav.go(`/g/${id}`, { replace: true });
  }, [early, nav, id]);
  if (state.status !== 'ready') return <CastOutOfReach status={state.status} />;
  return early ? <LoadingScreen /> : <Weighed cast={state.cast} final={state.cast.game.final!} />;
}
