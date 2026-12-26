// Naming things together: offer, counter, yes, or both in the hat (spec 3.9, 4.11).
import { useState } from 'react';
import type { JSX } from 'react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { now } from '@/core/sdk';
import { Button, TextField } from '@/core/ui';
import { WorldMap, starSlot } from '@/kits/rpg-art-world';
import { manifest } from '@/kits/rpg-content';
import { hash32 } from '@/kits/rpg-engine';
import { useChart } from './LineLit';
import { Note, t } from './parts';
import { postStar } from './rewards';
import { STAR_MAX, canHat, canShine, starOk, starTurn } from './rules/festival';
import { STAR_IDEAS, STRINGS } from './strings';
import { realCast } from './types';
import type { FestivalDoc, Id } from './types';
import { book, useAct } from './useScene';
import type { Scene } from './useScene';

const MAP = { w: 360, h: 460, sky: 118 };

/** The top of the chart, where this chapter's star has its place. */
function Sky({ scene, name, offered }: { scene: Scene; name: string | undefined; offered: string | undefined }): JSX.Element {
  const chart = useChart(scene, false);
  const chapter = manifest.chapters.find((c) => c.id === scene.ref.chapterId);
  const at = starSlot(chapter?.index ?? 0);
  const others = chart.stars.filter((s) => s.x !== at.x || s.y !== at.y);
  const x = `${(100 * at.x) / MAP.w}%`;
  const y = `${(100 * at.y) / MAP.sky}%`;
  return (
    <div className="relative w-full overflow-hidden rounded-card" style={{ aspectRatio: `${MAP.w} / ${MAP.sky}` }}>
      <div className="absolute inset-x-0 top-0" style={{ aspectRatio: `${MAP.w} / ${MAP.h}` }}>
        <WorldMap islands={chart.islands} lines={chart.lines} stars={name ? [...others, { name, ...at }] : others} still />
      </div>
      {!name && (
        <span className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: x, top: y }} aria-hidden="true">
          <span className="story-star-pulse block size-6 rounded-full border-2 border-dashed" style={{ borderColor: '#F3E7B8' }} />
        </span>
      )}
      {!name && offered && (
        <span dir="auto" className="absolute max-w-40 -translate-x-1/2 truncate rounded-pill border border-dashed px-2 text-xs font-bold" style={{ left: `clamp(5rem, ${x}, calc(100% - 5rem))`, top: `calc(${y} + 14px)`, color: '#F3E7B8', borderColor: '#F3E7B8', background: 'rgb(20 28 48 / 0.55)' }}>{offered}</span>
      )}
    </div>
  );
}

const TITLES = { star: STRINGS.starTitle, legend: STRINGS.legendTitle, 'guest-room': STRINGS.bunkTitle } as const;

export function StarCard({ scene, f, slot = null, what = 'star' }: { scene: Scene; f: FestivalDoc | undefined; slot?: Id | null; what?: keyof typeof TITLES }): JSX.Element | null {
  const act = useAct();
  const [text, setText] = useState('');
  const [writing, setWriting] = useState(false);
  const [ideas, setIdeas] = useState(-1);
  const { me, ref, cast, regionName } = scene;
  if (scene.seat === null) return null;
  const isStar = slot === null;
  const state = book.nameIn(f, slot);
  const name = (isStar ? scene.star : undefined) ?? state?.settled?.name;
  const turn = name ? 'settled' : starTurn(state, me);
  const last = state?.offers.at(-1);
  const alone = realCast(cast).length < 2 || scene.partner === null;
  const shine = canShine(state, me, { now: now(), alone, ashore: scene.ashore });

  const settled = (work: Promise<string> | undefined): Promise<void> => (work ?? Promise.resolve('')).then((real) => {
    if (!real) return;
    haptics.success();
    celebrate('stars');
    sfx.play('success');
    if (isStar) void postStar(scene, real);
  });
  const offer = (): void => act.go('offer', async () => {
    await book.offerName(ref, slot, me, text);
    setWriting(false);
    setText('');
  });
  const three = Array.from({ length: 3 }, (_, i) => STAR_IDEAS[(hash32(ref.chapterId + me) + Math.max(0, ideas) * 3 + i) % STAR_IDEAS.length]!);
  const form = (
    <>
      <TextField label={STRINGS.starLabel} value={text} maxLength={STAR_MAX} showCount onChange={setText} onSubmit={() => { if (starOk(text)) offer(); }}
        {...(text.trim() && !starOk(text) ? { error: STRINGS.starBad } : {})} />
      {ideas >= 0 && (
        <div className="flex flex-wrap gap-2" data-testid="ideas">
          {three.map((s) => <button key={s} type="button" className="story-rise min-h-11 rounded-pill bg-surface-2 px-3.5 text-sm font-semibold active:scale-[0.97]" onClick={() => setText(s)}>{s}</button>)}
        </div>
      )}
      <Button block variant="ghost" onClick={() => setIdeas((n) => n + 1)}>{STRINGS.starSuggest}</Button>
      <Button block disabled={!starOk(text)} loading={act.busy === 'offer'} onClick={offer}>{STRINGS.starOffer}</Button>
    </>
  );
  return (
    <section className="flex flex-col gap-3 rounded-card bg-surface p-4 shadow-card" data-testid="star-card" data-turn={turn}>
      <h2 className="font-display text-xl leading-tight font-semibold">{isStar && turn === 'settled' ? STRINGS.starSettled : TITLES[what]}</h2>
      {isStar && <Sky scene={scene} name={name} offered={last?.name} />}
      {turn === 'settled' && <p dir="auto" className="text-center font-display text-lg leading-snug font-semibold wrap-anywhere" data-testid="star-name">{isStar ? t(STRINGS.starDone, { star: name! }) : name}</p>}
      {turn === 'open' && (
        <>
          {isStar && <p className="leading-snug text-ink-2">{t(STRINGS.starIntro, { region: regionName })}</p>}
          {form}
        </>
      )}
      {turn === 'mine-stands' && last && (writing ? form : (
        <>
          <p dir="auto" className="rounded-card border-2 border-dashed border-line-strong px-3 py-2 text-center font-display text-xl font-semibold wrap-anywhere">{last.name}</p>
          {!alone && <p className="leading-snug text-ink-2" role="status">{t(STRINGS.starMine, { partner: scene.partnerName })}</p>}
          {shine && <Button block size="lg" loading={act.busy === 'shine'} onClick={() => act.go('shine', () => settled(book.settleName(ref, slot, last.name)))}>{STRINGS.starShine}</Button>}
          <Button variant="ghost" onClick={() => { setText(last.name); setWriting(true); }}>{STRINGS.starChange}</Button>
        </>
      ))}
      {turn === 'theirs-stands' && last && (
        <>
          <p className="text-sm font-bold text-ink-2">{t(STRINGS.starTheirs, { partner: scene.partnerName })}</p>
          <p dir="auto" className="rounded-card border-2 border-dashed border-line-strong px-3 py-2 text-center font-display text-xl font-semibold wrap-anywhere" data-testid="offer">{last.name}</p>
          {writing ? form : (
            <>
              <Button block size="lg" loading={act.busy === 'yes'} disabled={act.busy !== null} onClick={() => act.go('yes', () => settled(book.settleName(ref, slot, last.name)))}>{STRINGS.starYes}</Button>
              <Button block variant="secondary" onClick={() => setWriting(true)}>{STRINGS.starCounter}</Button>
              {canHat(state, me) && <Button block variant="ghost" loading={act.busy === 'hat'} onClick={() => act.go('hat', () => settled(book.drawName(ref, slot, cast)))}>{STRINGS.starHat}</Button>}
            </>
          )}
        </>
      )}
      <Note text={act.note} />
    </section>
  );
}
