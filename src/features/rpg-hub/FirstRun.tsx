// The beginning (spec 3.1): three cards, a roster with two blank lines, and the way to one's own Tender.
import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { haptics, sfx } from '@/core/fx';
import { Button, SegmentedControl, cx } from '@/core/ui';
import { FrayMascot, LooseEnd, NpcPortrait, RegionBackdrop } from '@/kits/rpg-art-world';
import { RpgError, rpg, rpgLinks, useCampaign, useParty } from '@/kits/rpg-save';
import { HeroCard, RpgNotice, RpgScreen } from '@/kits/rpg-ui';
import { errorLine, useGoTo } from './actions';
import { choosePace, paceLabel } from './asks';
import type { Pace } from './derive';
import { NO_STATS } from './PartyStrip';
import type { SeenApi } from './seen';
import { PROLOGUE, S, say } from './strings';

const LAST = PROLOGUE.length - 1;
const SWIPE = 48;

/** `low` leaves room for the form below it. */
function Stage({ low, children }: { low?: boolean; children?: ReactNode }) {
  return (
    <div className={cx('relative overflow-hidden rounded-card shadow-card', low ? 'h-[clamp(11rem,24dvh,24rem)]' : 'h-[clamp(14rem,40dvh,24rem)]')}>
      <RegionBackdrop regionId="pebble-harbor" variant="scene" decorative />
      <div className="absolute inset-0 flex items-end justify-center gap-6 pb-5">{children}</div>
    </div>
  );
}

const ART: readonly ReactNode[] = [
  null,
  <LooseEnd key="sock" defId="odd-sock" family="left-behinds" tier={1} mood="wary" size={148} />,
  <><NpcPortrait key="keeper" npcId="marigold-bilge" expression="huffy" size={132} /><FrayMascot key="fray" mood="bouncy" size={92} /></>,
];

function Prologue({ seen }: { seen: SeenApi }) {
  const { campaign } = useCampaign();
  const party = useParty();
  const [card, setCard] = useState(0);
  const [pace, setPace] = useState<Pace>('daily');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<unknown>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const theirs = party.partner?.name;

  const move = (to: number): void => {
    if (to === card || to < 0 || to > LAST) return;
    sfx.play('whoosh', { volume: 0.4 });
    setCard(to);
  };
  const sign = async (): Promise<void> => {
    setFailed(null);
    setBusy(true);
    try {
      if (!campaign) {
        await rpg.createCampaign();
        if (pace !== 'daily') await choosePace(pace);
      }
      sfx.play('place');
      haptics.success();
      seen.patch({ prologue: true });
    } catch (err) {
      if (!(err instanceof RpgError)) console.warn('rpg-hub', err);
      setFailed(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <RpgScreen
      title={S.title} regionId="pebble-harbor"
      footer={(
        <div className="flex flex-col gap-2">
          <div className="flex justify-center gap-2" role="img" aria-label={say('prologue.dots', { n: card + 1 })}>
            {PROLOGUE.map((_, n) => <span key={n} className={cx('h-2 rounded-pill transition-all duration-200', n === card ? 'w-6 bg-adventure' : 'w-2 bg-line-strong')} />)}
          </div>
          {card < LAST ? (
            <>
              <Button block size="lg" onClick={() => move(card + 1)}>{S['prologue.next']}</Button>
              <Button block variant="ghost" onClick={() => move(LAST)}>{S['prologue.skip']}</Button>
            </>
          ) : (
            <Button block size="lg" loading={busy} onClick={() => void sign()}>
              {campaign && theirs ? say('roster.beside', { partnerHero: theirs }) : S['roster.sign']}
            </Button>
          )}
        </div>
      )}
    >
      <div
        className="flex flex-col gap-4 pb-2"
        onPointerDown={(e) => { touch.current = { x: e.clientX, y: e.clientY }; }}
        onPointerUp={(e) => {
          const from = touch.current;
          touch.current = null;
          if (!from) return;
          const dx = e.clientX - from.x;
          if (Math.abs(dx) > SWIPE && Math.abs(dx) > 2 * Math.abs(e.clientY - from.y)) move(card + (dx < 0 ? 1 : -1));
        }}
        onPointerCancel={() => { touch.current = null; }}
        style={{ touchAction: 'pan-y' }}
      >
        <Stage low={card === LAST}><div key={card} className="hub-rise flex items-end gap-6">{ART[card]}</div></Stage>
        <p key={card} aria-live="polite" className="hub-rise text-lg leading-relaxed">{PROLOGUE[card]}</p>
        {card === LAST && (
          <div className="hub-rise flex flex-col gap-4 rounded-card border border-dashed border-line-strong bg-surface p-4">
            <p className="leading-snug font-bold">{S['roster.form']}</p>
            {!campaign && (
              <div className="flex flex-col gap-2">
                <p className="text-sm font-bold text-ink-2">{S['roster.pace']}</p>
                {/* wider than the text around it: both answers fit in full at 360 px */}
                <div className="-mx-3">
                  <SegmentedControl
                    block label={S['roster.pace']} value={pace} onChange={setPace}
                    options={(['daily', 'weekends'] as const).map((value) => ({ value, label: paceLabel(value) }))}
                  />
                </div>
                <p className="text-sm leading-snug text-ink-2">{S['roster.pace.help']}</p>
              </div>
            )}
          </div>
        )}
        {failed !== null && (
          <RpgNotice compact kind={failed instanceof RpgError && failed.reason === 'offline' ? 'offline' : 'error'} detail={errorLine(failed)} onRetry={() => void sign()} />
        )}
      </div>
    </RpgScreen>
  );
}

function HandOff() {
  const goTo = useGoTo();
  const nav = useNav();
  const { partner, level } = useParty();
  return (
    <RpgScreen
      title={S.title} regionId="pebble-harbor" onBack={() => nav.home()}
      footer={<Button block size="lg" onClick={() => goTo(rpgLinks.hero())}>{S['handoff.go']}</Button>}
    >
      <div className="flex flex-col gap-5">
        <Stage><div className="hub-rise"><FrayMascot mood={partner ? 'proud' : 'holding'} size={116} /></div></Stage>
        <div className="flex flex-col gap-3">
          <h2 className="font-display text-2xl leading-tight font-semibold">{S['handoff.title']}</h2>
          <p className="text-lg leading-relaxed">{partner ? say('handoff.partner', { partnerHero: partner.name }) : S['handoff.fray']}</p>
          {partner && <HeroCard compact build={partner} stats={NO_STATS} level={level} />}
        </div>
      </div>
    </RpgScreen>
  );
}

export function FirstRun({ seen }: { seen: SeenApi }) {
  const { campaign } = useCampaign();
  if (campaign && seen.seen.prologue) return <HandOff />;
  if (seen.asking) return <RpgScreen title={S.title} regionId="pebble-harbor"><RpgNotice kind="loading" /></RpgScreen>;
  return <Prologue seen={seen} />;
}
