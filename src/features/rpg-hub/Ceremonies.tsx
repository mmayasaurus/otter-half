// Four moments that get the whole screen, once per member (spec 3.6, 4.9). Only a button ends them.
import { useEffect, useId, useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { celebrate, haptics, sfx } from '@/core/fx';
import { useMe, usePartner } from '@/core/sdk';
import { Button, useOverlayLayer } from '@/core/ui';
import { HeroFigure, HeroPair } from '@/kits/rpg-art';
import type { PairScene } from '@/kits/rpg-art';
import { FrayMascot, RegionBackdrop } from '@/kits/rpg-art-world';
import { manifest } from '@/kits/rpg-content';
import type { Unlock } from '@/kits/rpg-engine';
import { rpgLinks } from '@/kits/rpg-save';
import type { PartyView } from '@/kits/rpg-save';
import { CALLING_LABEL, rpgHaptics, rpgSfx } from '@/kits/rpg-ui';
import { useGoTo } from './actions';
import { regionName, unlockRows } from './derive';
import type { Ceremony } from './derive';
import type { Hub } from './input';
import { S, say } from './strings';

const UNLOCK_ICON: Record<Unlock['kind'], string> = { skill: '📖', path: '🧭', trait: '💪', knack: '🪢', capstone: '🌟' };

function Stage({ regionId, art, title, children, actions, onClose }: {
  regionId: string; art: ReactNode; title: string; children?: ReactNode; actions: ReactNode; onClose(): void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const heading = useId();
  // no history entry of its own: leaving with the back gesture keeps the moment for the next visit
  useOverlayLayer({ active: true, onClose, panel, closeOnBack: false });
  const keepFocus = (e: KeyboardEvent): void => {
    if (e.key !== 'Tab') return;
    const all = [...(panel.current?.querySelectorAll<HTMLElement>('button') ?? [])];
    const [first, last] = [all[0], all.at(-1)];
    const leaving = e.shiftKey ? document.activeElement === first || !all.includes(document.activeElement as HTMLElement) : document.activeElement === last;
    if (!leaving) return;
    e.preventDefault();
    (e.shiftKey ? last : first)?.focus();
  };
  return createPortal(
    <div
      ref={panel} role="dialog" aria-modal="true" aria-labelledby={heading} tabIndex={-1} onKeyDown={keepFocus} data-testid="hub-ceremony"
      className="fixed inset-0 flex flex-col bg-bg text-ink outline-none transition-opacity duration-300 starting:opacity-0" style={{ zIndex: 'var(--oh-z-dialog)' }}
    >
      <div className="relative min-h-0 flex-1 basis-1/2 overflow-hidden">
        <RegionBackdrop regionId={regionId} variant="scene" decorative />
        <div className="hub-pop absolute inset-0 flex items-end justify-center pb-6">{art}</div>
      </div>
      <div className="mx-auto flex max-h-[70%] w-full max-w-lg flex-none flex-col gap-4 px-5 pt-6 pb-safe">
        <div className="hub-rise flex min-h-0 flex-col gap-2 overflow-y-auto text-center">
          <h2 id={heading} className="font-display text-3xl leading-tight font-semibold text-balance wrap-anywhere">{title}</h2>
          {children}
        </div>
        <div className="flex flex-col gap-2 pb-4">{actions}</div>
      </div>
    </div>,
    document.body,
  );
}

function Pair({ party, scene }: { party: PartyView; scene: PairScene }) {
  const meId = useMe().id;
  const partnerId = usePartner()?.id;
  const { me, partner, seat } = party;
  if (!me) return null;
  if (!partner || !partnerId) return <div className="flex items-end gap-3"><HeroFigure look={me.look} pose="cheer" size={168} /><FrayMascot mood="proud" size={96} decorative /></div>;
  const mineFirst = seat !== 'b';
  return (
    <HeroPair
      a={(mineFirst ? me : partner).look} b={(mineFirst ? partner : me).look} ids={mineFirst ? [meId, partnerId] : [partnerId, meId]}
      scene={scene} size={176} expressions={['grin', 'grin']}
    />
  );
}

export function CeremonyView({ ceremony, hub, onClose }: { ceremony: Ceremony; hub: Hub; onClose(): void }) {
  const goTo = useGoTo();
  const meId = useMe().id;
  const { party, chapter, campaign } = hub;
  const { t } = ceremony;
  const to = t === 'level-up' ? ceremony.to : 0;
  useEffect(() => {
    if (t === 'line-tied') {
      celebrate('stars');
    } else if (t === 'level-up') {
      rpgSfx.levelUp();
      rpgHaptics.levelUp();
      if (to % 5 === 0) celebrate('confetti');
    } else {
      sfx.play('success');
      haptics.success();
    }
  }, [t, to]);

  const done = (label: string, variant: 'primary' | 'ghost' = 'primary') => <Button block size="lg" variant={variant} data-autofocus={variant === 'primary' || undefined} onClick={onClose}>{label}</Button>;
  switch (ceremony.t) {
    case 'sworn': {
      const me = party.me;
      if (!me) return null;
      return (
        <Stage
          regionId="pebble-harbor" title={say('sworn.title', { name: me.name, calling: CALLING_LABEL[me.calling] })} onClose={onClose} actions={done(S['sworn.go'])}
          art={<div className="flex items-end gap-3"><HeroFigure look={me.look} pose="cheer" size={176} /><FrayMascot mood="bouncy" size={88} decorative /></div>}
        >
          <p className="text-lg text-ink-2">{ceremony.second ? S['sworn.two'] : S['sworn.one']}</p>
        </Stage>
      );
    }
    case 'joined': {
      const them = party.partner;
      if (!them) return null;
      return (
        <Stage
          regionId="pebble-harbor" title={say('joined.title', { partnerHero: them.name })} onClose={onClose} actions={done(S['joined.go'])}
          art={<div className="flex items-end gap-3"><HeroFigure look={them.look} pose="wave" size={176} /><FrayMascot mood="proud" size={88} decorative /></div>}
        >
          <p className="text-lg leading-snug text-ink-2">{say('joined.body', { n: party.level })}</p>
        </Stage>
      );
    }
    case 'line-tied': {
      const tied = manifest.chapters.filter((c) => ceremony.chapterIds.includes(c.id));
      const last = tied.at(-1);
      const next = manifest.chapters.find((c) => last && c.index === last.index + 1);
      const stars = campaign?.stars.filter((s) => ceremony.chapterIds.includes(s.chapterId)) ?? [];
      return (
        <Stage
          regionId={last?.regionId ?? chapter.regionId} title={tied.map((c) => say('line.title', { region: regionName(c.regionId) })).join(' ')}
          onClose={onClose} actions={done(S['line.go'])} art={<Pair party={party} scene="high-paw" />}
        >
          {next && <p className="text-lg text-ink-2">{say('line.next', { next: regionName(next.regionId) })}</p>}
          {stars.map((s) => <p key={s.name} className="font-semibold">{say('line.star', { star: s.name })}</p>)}
        </Stage>
      );
    }
    case 'level-up': {
      const news = unlockRows(ceremony.unlocks);
      return (
        <Stage
          regionId={chapter.regionId} title={say('level.title', { n: ceremony.to })} onClose={onClose} art={<Pair party={party} scene="side-by-side" />}
          actions={news.length === 0 ? done(S['level.close'])
            : <><Button block size="lg" data-autofocus onClick={() => { onClose(); goTo(rpgLinks.hero(meId, 'skills')); }}>{S['level.see']}</Button>{done(S['level.close'], 'ghost')}</>}
        >
          <p className="text-lg text-ink-2">{S['level.pair']}</p>
          {news.length > 0 && <ul className="mt-1 flex flex-col gap-2 px-1 pb-2 text-left">
            {news.map((u) => (
              <li key={u.kind} className="flex min-h-11 items-center gap-3 rounded-control bg-surface px-4 py-2 font-semibold shadow-card"><span aria-hidden="true" className="text-xl">{UNLOCK_ICON[u.kind]}</span>{u.text}</li>
            ))}
          </ul>}
        </Stage>
      );
    }
  }
}
