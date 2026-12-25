// S9 /welcome/aboard: up to six short beats, one thing at a time, and a way past all of them.
import { useEffect, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Button, Spinner, toast } from '@/core/ui';
import { RaftScene } from '../art/scene';
import { CrateArt } from '../art/things';
import { useBasket, useFirstQuestion } from '../basket';
import { ConceptLine } from '../concepts';
import { defaultColor, sameColor, swatchName } from '../content/colors';
import { CRATES } from '../content/crates';
import { useBasketDocs, useBusy, useCrew, useMine, type Crew } from '../hooks';
import { hash } from '../logic/text';
import { stillWrapped } from '../logic/basket';
import { useEnv } from '../ports';
import { t } from '../strings';
import { BasketReveal } from './BasketOpen';
import { FirstQuestionBeat } from './FirstQuestion';
import { Beat, Frame, Swatches, TextButton } from './parts';

const ORDER = ['knot', 'twin', 'basket', 'question', 'paw', 'done'] as const;
type BeatId = (typeof ORDER)[number];

/** Nobody could see the other's colour before joining, so two of the same get sorted out here. */
function Twin({ crew, value, onChange }: { crew: Crew; value: string; onChange(c: string): void }): ReactElement {
  return (
    <div className="flex flex-col gap-5">
      <p className="text-ink-2">{t('aboard.twin.body', { colour: swatchName(crew.me.color) })}</p>
      <Swatches value={value} onChange={onChange} taken={crew.partner} />
    </div>
  );
}

export function PawBeat(): ReactElement {
  const env = useEnv();
  const crew = useCrew();
  const paw = env.hooks.usePaw();
  const { mine: rec, patch } = useMine();
  useEffect(() => {
    // The "only mine" sentence explains Pearls too.
    if (paw.mine && !paw.complete && !rec.seen?.pearls) void patch({ seen: { pearls: true } });
  }, [paw.mine, paw.complete, rec.seen?.pearls, patch]);
  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <p className="max-w-[21rem] text-ink-2">{t('aboard.paw.body')}</p>
      <env.parts.PawPad size={200} />
      <div aria-live="polite" className="min-h-[4.5rem] max-w-[21rem]">
        {paw.complete ? (
          <><p className="mb-1 font-display text-xl text-ink">{t('aboard.paw.both')}</p><ConceptLine concept="pearls" /></>
        ) : paw.mine ? <p className="text-ink">{t('aboard.paw.mine')}</p> : null}
      </div>
      {crew && paw.complete && <motion.div className="h-9 w-9 rounded-pill shadow-card" style={{ background: 'radial-gradient(circle at 34% 30%, #fff, #e6def2 55%, #b9a8d6)' }} initial={{ y: -90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 170, damping: 9 }} aria-hidden="true" />}
    </div>
  );
}

export function Aboard(): ReactElement {
  const env = useEnv();
  const crew = useCrew();
  const reduced = useReducedMotion();
  const { basket } = useBasket();
  const { docs, loading } = useBasketDocs(crew?.raft.firstAboard);
  const { mine } = useFirstQuestion();
  const paw = env.hooks.usePaw();
  const { busy, run } = useBusy();
  const [at, setAt] = useState<BeatId>('knot');
  const [color, setColor] = useState<string | null>(null);
  const home = () => env.nav.go('/', { replace: true });
  useEffect(() => {
    if (at !== 'knot') return;
    sfx.play('splash', { volume: 0.6 });
    haptics.light();
  }, [at]);
  if (!crew) return <Frame back={false}><div className="grid h-full place-items-center"><Spinner /></div></Frame>;
  const { me, partner, raft } = crew;
  const twin = sameColor(me.color, partner?.color);
  const freeColor = color ?? defaultColor(hash(me.id), partner?.color);

  const wanted = (id: BeatId): boolean => {
    if (id === 'twin') return twin;
    if (id === 'basket') return raft.me !== raft.firstAboard && basket.tuckedCount > 0 && stillWrapped(docs);
    if (id === 'question') return Boolean(partner) && mine === undefined;
    if (id === 'paw') return !paw.mine;
    return true;
  };
  const next = () => {
    if (at === 'done') return home();
    setAt(ORDER.slice(ORDER.indexOf(at) + 1).find(wanted) ?? 'done');
  };
  const recolour = () => run(async () => {
    const res = await env.identity.updateMe({ color: freeColor });
    if (res.ok) next();
    else toast(t('confirm.remove.offline'), { tone: 'warn' });
  });

  const footer = (
    <div className="flex flex-col gap-1">
      {at === 'done' ? <Button size="lg" block onClick={home}>{t('invite.btn.raft')}</Button>
        : at === 'twin' ? <Button size="lg" block loading={busy} onClick={() => void recolour()}>Next</Button>
          : at === 'question' && mine === undefined ? null
            : <Button size="lg" block variant={at === 'paw' && !paw.mine ? 'secondary' : 'primary'} disabled={at === 'knot' && loading} onClick={next}>Next</Button>}
      {at !== 'done' && <TextButton small onClick={home}>{t('aboard.btn.skip')}</TextButton>}
    </div>
  );
  const title = at === 'twin' ? t('aboard.twin.title') : at === 'basket' ? t('basket.receive.title', { name: partner?.name ?? t('friend') })
    : at === 'question' ? t('first.title') : at === 'paw' ? t('aboard.paw.title') : at === 'done' ? t('aboard.done.title') : t('aboard.welcome', { raft: raft.name });

  return (
    <Frame back={false} footer={footer}>
      <Beat id={at}>
        <div className="mx-auto w-full max-w-[26rem] pb-6 pt-6" data-beat={at}>
          {at === 'knot' && (
            <div className="-mx-4 -mt-10 mb-8 bg-primary-soft pt-20">
              <RaftScene otters={[partner && { look: partner.otter, color: partner.color, memberId: partner.id, mood: 'excited' as const }, { look: me.otter, color: me.color, memberId: me.id, mood: 'excited' as const }].map((o) => o ?? null)} together lit height={250} />
            </div>
          )}
          <h1 className={`text-center leading-tight text-ink ${at === 'knot' ? 'text-[2rem]' : 'mb-5 text-[1.7rem]'}`}>{title}</h1>
          {at === 'twin' && <Twin crew={crew} value={freeColor} onChange={setColor} />}
          {at === 'basket' && <BasketReveal />}
          {at === 'question' && <FirstQuestionBeat />}
          {at === 'paw' && <PawBeat />}
          {at === 'done' && (
            <div className="flex flex-col items-center gap-6 text-center">
              <p className="max-w-[20rem] text-ink-2">{t('aboard.done.body')}</p>
              <div className="flex flex-wrap justify-center gap-2">
                {CRATES.map((c, i) => (
                  <motion.div key={c.id} initial={reduced ? { opacity: 0 } : { y: -34, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: reduced ? 0 : i * 0.07, type: 'spring', stiffness: 220, damping: 15 }}>
                    <CrateArt emblem={c.emblem} size={70} />
                  </motion.div>
                ))}
              </div>
            </div>
          )}
        </div>
      </Beat>
    </Frame>
  );
}
