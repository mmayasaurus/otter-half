// The long story of one otter. My own page has a pencil, switches and counts; the partner's (`readOnly`) shows what
// is, and nothing that could be read as a gap: no tide-day numbers, no "days to next", no controls (spec 3.5, 3.6).
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Info, Pencil, Sparkles } from 'lucide-react';
import { useNav } from '@/core/nav';
import { now, usePartner } from '@/core/sdk';
import { Button, Card, IconButton, ListRow, Section, Sheet, Switch, cx } from '@/core/ui';
import { COATS, OtterPair, STAGES, StageBadge, TRAITS, TraitBars, bibPath, daysToNextStage, pronounFill, stageIndex, useDuoTitle } from '@/kits/pet-otter-kit';
import type { OtterProfile } from '@/kits/pet-otter-kit';
import { dayLine, pronounLine, timelineRows, traitLine } from './about';
import { chooseStone, setBabyCoat } from './actions';
import { ItemArt, stoneOf, useStones } from './bridge';
import { TRAIT_FOOTER, WORDS } from './content';
import { ceremonyPath, namePath } from './links';
import { Tile } from './Tile';

export type AboutFocus = 'keepstone' | 'bib' | null;

let storyTold = false;
/** The emblems arrive one after another the first time the page is opened in a session. */
function useFirstTelling(): boolean {
  const [first] = useState(() => !storyTold);
  useEffect(() => {
    storyTold = true;
  }, []);
  return first;
}

function NameCard({ profile, readOnly }: { profile: OtterProfile; readOnly: boolean }): ReactNode {
  const nav = useNav();
  return (
    <Card className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <h2 className="m-0 font-display text-2xl leading-tight text-ink [overflow-wrap:anywhere]">{profile.name}</h2>
        <p className="m-0 mt-1 text-ink-2 [overflow-wrap:anywhere]">{pronounLine(profile.pronouns, profile.name)}</p>
        <p className="m-0 text-ink-2">Afloat since {dayLine(profile.bornAt, now())}</p>
      </div>
      {!readOnly && <IconButton label="Edit name and pronouns" icon={Pencil} variant="soft" onClick={() => nav.go(namePath, { replace: true })} />}
    </Card>
  );
}

function StageCard({ profile, readOnly, onWatch }: { profile: OtterProfile; readOnly: boolean; onWatch: (() => void) | null }): ReactNode {
  const [explained, setExplained] = useState(false);
  const at = stageIndex(profile.stage);
  const left = daysToNextStage(profile.tideDays);
  const next = STAGES[at + 1];
  return (
    <Card className="grid gap-3">
      <div className="text-lg"><StageBadge stage={profile.stage} size={48} showName /></div>
      <p className="m-0 text-ink">{pronounFill(STAGES[at]?.blurb ?? '', profile)}</p>
      {!readOnly && (
        <>
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <p className="m-0 font-bold text-ink">{next && left !== null ? `${left} tide ${left === 1 ? 'day' : 'days'} to ${next.name}` : WORDS.stageBlurbKeystone}</p>
              <p className="m-0 text-sm text-ink-2">Tide days so far: {profile.tideDays}</p>
            </div>
            <IconButton label="What is a tide day?" icon={Info} aria-expanded={explained} onClick={() => setExplained((v) => !v)} />
          </div>
          {explained && <p role="note" className="m-0 rounded-control bg-surface-2 px-3 py-2 text-sm text-ink">{WORDS.tideDayInfo}</p>}
          {onWatch && <Button size="sm" variant="secondary" icon={Sparkles} onClick={onWatch}>Watch the moment</Button>}
          <ol className="m-0 grid list-none grid-cols-3 gap-x-2 gap-y-3 p-0" aria-label="The stages of an otter">
            {STAGES.map((s, i) => (
              <li key={s.id} className="grid justify-items-center gap-1 text-center">
                <span aria-hidden="true" className={cx('rounded-pill border-2', i <= at ? 'border-cove' : 'border-dashed border-line-strong opacity-50 grayscale')}><StageBadge stage={s.id} size={36} /></span>
                <span className={cx('text-sm leading-tight', i <= at ? 'font-bold text-ink' : 'text-ink-3')}>{s.name}<span className="sr-only">{i <= at ? ', reached' : ', later'}</span></span>
              </li>
            ))}
          </ol>
        </>
      )}
    </Card>
  );
}

function Timeline({ profile, readOnly }: { profile: OtterProfile; readOnly: boolean }): ReactNode {
  const nav = useNav();
  const first = useFirstTelling();
  const who = readOnly ? profile.memberId : undefined;
  return (
    <Section title="Growing up">
      <Card padded={false}>
        {timelineRows(profile).map((r, i) => (
          <div key={r.stage} className={first ? 'wd-rise' : undefined} style={first ? { animationDelay: `${i * 80}ms` } : undefined}>
            <ListRow leading={<StageBadge stage={r.stage} size={36} />} title={r.name} subtitle={r.at === undefined ? WORDS.noDate : dayLine(r.at, now())} onClick={() => nav.go(ceremonyPath(r.stage, who))} />
          </div>
        ))}
      </Card>
    </Section>
  );
}

function TraitSection({ profile }: { profile: OtterProfile }): ReactNode {
  return (
    <Section title="Character">
      <Card className="grid gap-4">
        <TraitBars traits={profile.traits} />
        <ul className="m-0 grid list-none gap-2 p-0">{TRAITS.map((t) => <li key={t.id} className="text-ink">{traitLine(t.id, profile.traits[t.id], profile)}</li>)}</ul>
        <p className="m-0 text-sm text-ink-2">{TRAIT_FOOTER}</p>
      </Card>
    </Section>
  );
}

function DuoCard(): ReactNode {
  const duo = useDuoTitle();
  const partner = usePartner();
  if (!duo || !partner) return null;
  return (
    <Section title="The two of you">
      <Card className="grid justify-items-center gap-1 text-center">
        <OtterPair scene="side-by-side" size={220} />
        <p className="m-0 font-display text-xl text-ink">{duo.title}</p>
        <p className="m-0 text-ink-2">{duo.blurb}</p>
      </Card>
    </Section>
  );
}

function StonePicker({ profile, open, onClose }: { profile: OtterProfile; open: boolean; onClose: () => void }): ReactNode {
  const stones = useStones(profile.memberId);
  return (
    <Sheet open={open} onClose={onClose} title={WORDS.keepstonePicker}>
      <div className="grid grid-cols-2 gap-3 pb-2">
        {stones.map((s) => {
          const kept = profile.look.keepstone === s.id;
          return <Tile key={s.id} itemId={s.id} label={kept ? `${s.name}, kept` : s.name} pressed={kept} state={kept ? 'Kept' : null}
            onPress={() => {
              onClose();
              if (!kept) void chooseStone(s, profile);
            }} />;
        })}
      </div>
      {profile.look.keepstone && (
        <Button block variant="ghost" onClick={() => {
          onClose();
          void chooseStone(null, profile);
        }}>{WORDS.keepstoneAway}</Button>
      )}
    </Sheet>
  );
}

function StoneSection({ profile, readOnly }: { profile: OtterProfile; readOnly: boolean }): ReactNode {
  const [picking, setPicking] = useState(false);
  const choices = useStones(profile.memberId);
  const stone = stoneOf(profile.look.keepstone);
  if (readOnly && !stone) return null;
  if (stageIndex(profile.stage) < stageIndex('pocketer') || (choices.length === 0 && !stone)) return null;
  return (
    <Section title="Keepstone">
      <Card className="grid justify-items-center gap-2 text-center">
        {stone ? (
          <>
            <ItemArt itemId={stone.id} size={96} decorative />
            <p className="m-0 font-bold text-ink">{stone.name}</p>
            <p className="m-0 text-ink-2">{stone.blurb}</p>
            {!readOnly && <Button variant="ghost" onClick={() => setPicking(true)}>Swap stone</Button>}
          </>
        ) : (
          <>
            <p className="m-0 text-ink">{WORDS.keepstoneEmpty}</p>
            <Button onClick={() => setPicking(true)}>Choose a keepstone</Button>
          </>
        )}
      </Card>
      {!readOnly && <StonePicker profile={profile} open={picking} onClose={() => setPicking(false)} />}
    </Section>
  );
}

function BibSection({ profile, readOnly }: { profile: OtterProfile; readOnly: boolean }): ReactNode {
  const coat = COATS[profile.look.coat];
  return (
    <Section title="Bib">
      <Card className="grid justify-items-center gap-3 text-center">
        <svg width={200} height={144} viewBox="-5 -5 50 36" role="img" aria-label={`${profile.name}'s bib`} className="max-w-full rounded-control">
          <rect x={-5} y={-5} width={50} height={36} fill={coat.base} />
          <path d={bibPath(profile.memberId)} fill={coat.belly} />
        </svg>
        <p className="m-0 text-ink-2">{readOnly ? `This bib is ${profile.name}'s alone. Nobody else has this one.` : WORDS.bib}</p>
      </Card>
    </Section>
  );
}

export function OtterPage({ profile, readOnly = false, focus = null, onWatch = null, children }: {
  profile: OtterProfile;
  readOnly?: boolean;
  focus?: AboutFocus;
  /** a ceremony is waiting and does not open by itself */
  onWatch?: (() => void) | null;
  /** goes between the timeline and the traits */
  children?: ReactNode;
}): ReactNode {
  const stone = useRef<HTMLDivElement>(null);
  const bib = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const target = focus === 'keepstone' ? stone.current : focus === 'bib' ? bib.current : null;
    target?.scrollIntoView?.({ block: 'center' });
  }, [focus]);
  return (
    <div className="grid gap-5 [&_.oh-section]:mt-1">
      <NameCard profile={profile} readOnly={readOnly} />
      <StageCard profile={profile} readOnly={readOnly} onWatch={onWatch} />
      <Timeline profile={profile} readOnly={readOnly} />
      {!readOnly && stageIndex(profile.stage) >= stageIndex('paddler') && (
        <Card><Switch label="Keep the baby coat" description="Stay fluffy. Everything else still grows." value={profile.keepBabyCoat ?? false} onChange={(on) => void setBabyCoat(on)} /></Card>
      )}
      {children}
      <TraitSection profile={profile} />
      <DuoCard />
      <div ref={stone} className="empty:hidden"><StoneSection profile={profile} readOnly={readOnly} /></div>
      <div ref={bib}><BibSection profile={profile} readOnly={readOnly} /></div>
    </div>
  );
}
