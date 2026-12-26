// /hub: the whole Raft on one page.
import { useCallback, useRef, useState, type ReactElement } from 'react';
import { ChevronRight } from 'lucide-react';
import { go } from '@/core/nav';
import { useReducedMotion } from '@/core/fx';
import { Section, cx } from '@/core/ui';
import { Compass, PinMark } from '../art';
import { HubPage } from '../HubPage';
import { FeaturedTile } from '../PillarPage';
import { OurPlank, RightNowCard, SurpriseButton, TileRow, YourTurnStrip } from '../parts';
import { PILLARS, PILLAR_ORDER } from '../shelves';
import { useFavorites, useFeatured, useFeatures, useNewIds, useRecents } from '../stores';
import { t } from '../strings';
import type { Pillar } from '../types';

const SOFT: Record<Pillar, string> = { cove: 'bg-cove-soft', together: 'bg-together-soft', play: 'bg-play-soft', adventure: 'bg-adventure-soft' };

function Places(): ReactElement {
  const features = useFeatures();
  return (
    <Section title={t('sec.places')}>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-3">
        {PILLAR_ORDER.map((id) => {
          const p = PILLARS[id];
          const n = features.filter((f) => f.pillar === id).length;
          return (
            <li key={id}>
              <button type="button" data-pillar={id} onClick={() => go(`/${id}`)} className={cx('flex h-full min-h-28 w-full flex-col items-start rounded-card p-3.5 text-left transition-transform active:scale-[0.97]', SOFT[id])}>
                <span className="flex w-full items-center justify-between text-[1.6rem] leading-none" aria-hidden="true">
                  {p.icon} <ChevronRight size={20} className="text-ink-3" />
                </span>
                <span className="mt-2.5 font-display text-[1.15rem] font-semibold leading-tight text-ink">{p.title}</span>
                <span className="text-[0.85rem] leading-snug text-ink-2">{n > 0 ? `${n} ${p.noun[n === 1 ? 0 : 1]}` : p.blurb}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

export function HubScreen(): ReactElement {
  const { ids, ours } = useFavorites();
  const recents = useRecents();
  const fresh = useNewIds();
  const choices = useFeatures().filter((f) => f.featurable).length;
  const { game, together } = useFeatured();
  const [angle, setAngle] = useState(-35);
  const reduced = useReducedMotion();
  const compass = useRef<HTMLSpanElement>(null);

  // The needle leans toward the place nearest the middle of the screen.
  const lean = useCallback(() => {
    const from = compass.current?.getBoundingClientRect();
    if (!from || reduced) return;
    const middle = window.innerHeight / 2;
    let best = Infinity;
    let next = 0;
    document.querySelectorAll('[data-pillar]').forEach((el) => {
      const box = el.getBoundingClientRect();
      const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
      const away = Math.hypot(y - middle, (x - window.innerWidth / 2) / 4);
      if (away >= best) return;
      best = away;
      next = (Math.atan2(x - (from.left + from.width / 2), from.top + from.height / 2 - y) * 180) / Math.PI;
    });
    setAngle(Math.round(next));
  }, [reduced]);

  const mine = ids.filter((id) => !ours.includes(id));
  return (
    <HubPage title={t('hub.title')} subtitle={t('hub.blurb')} tone="primary" onBodyScroll={lean} actions={<span ref={compass}><Compass size={44} angle={angle} /></span>}>
      <YourTurnStrip />
      <RightNowCard />
      <OurPlank ids={ours} />
      {(mine.length > 0 || ids.length === 0) && (
        <Section title={t('sec.mine')}>
          {mine.length > 0 ? (
            <TileRow ids={mine} size="sm" label={t('sec.mine')} />
          ) : (
            <p className="flex items-center gap-3.5 rounded-card border-2 border-dashed border-line-strong px-4 py-3.5 leading-snug text-ink-2">
              <PinMark kind="mine" size={30} /> {t('sec.mine.hint')}
            </p>
          )}
        </Section>
      )}
      {recents.length > 0 && (
        <Section title={t('sec.recents')}>
          <TileRow ids={recents} size="sm" label={t('sec.recents')} />
        </Section>
      )}
      {choices >= 2 && <SurpriseButton />}
      <Places />
      {(game || together) && (
        <Section title={t('sec.featured')}>
          <div className="flex flex-col gap-3">
            {game && <FeaturedTile id={game} />}
            {together && <FeaturedTile id={together} />}
          </div>
        </Section>
      )}
      {fresh.length > 0 && (
        <Section title={t('sec.new')}>
          <TileRow ids={fresh} size="sm" label={t('sec.new')} />
        </Section>
      )}
    </HubPage>
  );
}
export default HubScreen;
