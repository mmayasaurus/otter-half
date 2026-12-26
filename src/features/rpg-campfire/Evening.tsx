// One kept evening: the question, both answers, and what the two of you did about supper.
import { useState } from 'react';
import { useNav } from '@/core/nav';
import { useMe, usePartner } from '@/core/sdk';
import { Button } from '@/core/ui';
import { HeroPortrait } from '@/kits/rpg-art';
import { FrayMascot } from '@/kits/rpg-art-world';
import { useParty } from '@/kits/rpg-save';
import { RpgNotice, RpgScreen } from '@/kits/rpg-ui';
import { chapterStar } from './Shelf';
import { regionName } from './Camp';
import { isNewer } from './campfire';
import { COMBOS } from './content/combos';
import { halves, Joined } from './forms';
import { isOpen, onShelf } from './keep';
import { ACTION_COPY, t } from './strings';
import type { Seat } from './types';
import { fire, useNights } from './useNight';

export function Evening({ runId }: { runId: string }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const party = useParty();
  const all = useNights();
  const night = all.nights.find((n) => n.runId === runId);
  const pair = all.pair(runId);
  const seat: Seat = party.seat ?? 'a';
  const partnerName = partner?.name ?? t('someday');
  /** Tucked away from this very screen: the way back stays until I leave. */
  const [tucked, setTucked] = useState(false);
  const [busy, setBusy] = useState(false);
  const write = (what: 'keep' | 'hidden'): void => {
    setBusy(true);
    fire.keep(runId, what).then(() => setTucked(what === 'hidden'), (err: unknown) => console.warn('[rpg-campfire] evening', err)).finally(() => setBusy(false));
  };
  const back = '/f/rpg-campfire';
  if (all.loading) return <RpgScreen title={t('title.evening')} back={back}><RpgNotice kind="loading" /></RpgScreen>;
  if (night && isNewer(night)) return <RpgScreen title={t('title.evening')} back={back}><RpgNotice kind="needs-update" onAction={() => window.location.reload()} /></RpgScreen>;
  if (!night || !isOpen(pair) || !onShelf(pair)) {
    return (
      <RpgScreen title={t('title.evening')} back={back}>
        <div className="flex flex-col items-center gap-4 py-10 text-center">
          <span className="text-5xl" aria-hidden="true">🏷️</span>
          <p className="font-display text-lg">{tucked ? t('kettle.tucked') : t('evening.gone')}</p>
          {tucked || (night && pair.mine?.keep === 'hidden')
            ? <Button variant="secondary" loading={busy} onClick={() => write('keep')}>{t('evening.back')}</Button> : null}
          <Button variant="ghost" onClick={() => nav.go('/', { replace: true })}>{t('banked.shelf')}</Button>
        </div>
      </RpgScreen>
    );
  }
  const text = halves(night, pair, seat, partnerName);
  const camp = night.camp;
  const looks = { [seat]: party.me?.look, [seat === 'a' ? 'b' : 'a']: party.partner?.look };
  return (
    <RpgScreen
      title={regionName(night.regionId)} subtitle={chapterStar(night.chapterId) || undefined} regionId={night.regionId} back={back}
      footer={<Button block variant="ghost" loading={busy} onClick={() => write('hidden')}>{t('evening.tuck')}</Button>}
    >
      <article className="flex flex-col gap-4">
        <h2 className="font-display text-xl leading-snug font-semibold wrap-anywhere">{night.prompt.text}</h2>
        {(['mine', 'theirs'] as const).map((who) => (
          <section key={who} className="flex items-start gap-3 rounded-card border-2 border-line bg-surface p-3">
            {(() => {
              const s: Seat = who === 'mine' ? seat : seat === 'a' ? 'b' : 'a';
              const look = looks[s];
              return look ? <HeroPortrait look={look} size={56} title={night.heroes[s]} /> : <FrayMascot mood="proud" size={56} decorative />;
            })()}
            <div className="min-w-0 flex-1"><h3 className="text-sm font-bold text-ink-2">{who === 'mine' ? me.name : partnerName}</h3>{text[who]}</div>
          </section>
        ))}
        <Joined night={night} pair={pair} seat={seat} still />
        <section className="rounded-card bg-surface-2 px-4 py-3">
          <h3 className="text-sm font-bold text-ink-2">{t(camp ? 'evening.did' : 'evening.festival')}</h3>
          {camp && (
            <>
              <p className="font-display text-lg font-semibold">{COMBOS[camp.comboId]?.name ?? camp.comboId}</p>
              {(['a', 'b'] as const).map((s) => <p key={s}>{ACTION_COPY[camp[s].action].icon} {t('outcome.did', { hero: night.heroes[s], action: ACTION_COPY[camp[s].action].name })}</p>)}
            </>
          )}
        </section>
      </article>
    </RpgScreen>
  );
}
