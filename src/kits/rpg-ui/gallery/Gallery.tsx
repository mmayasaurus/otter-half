// Every export of the kit in its states, on made-up people and local state. Only the "Pair" page is live.
import { useState, type JSX, type ReactNode } from 'react';
import { Moon, Sun } from 'lucide-react';
import { Button, IconButton, Tabs } from '@/core/ui';
import { checkOdds, rollCheck, type MarkId, type Signal } from '@/kits/rpg-engine';
import {
  CHOICE_TAG, DiceTray, fmt, FocusPips, FrayBanner, HeroCard, ItemCard, MARK_INFO, MarkChip, OddsHint, orderText, PoiseBar, RewardSummary, RpgNotice, RpgScreen, rpgHaptics,
  rpgSfx, RpgUiProvider, RpgUiSettings, SceneFrame, SealedPairPanel, SignalBadge, SignalPicker, SkillCard, SpeedTag, TangleBar, TetherMeter, TogetherCard,
  type RevealStyle, type RpgNoticeKind, type RpgSfxName, type SealState, type SealWhat,
} from '../index';
import { PairDemo } from './PairDemo';
import { RevealStage } from '../reveal-art';
import * as S from './samples';

function Part({ name, children }: { name: string; children: ReactNode }): JSX.Element {
  return <section className="flex flex-col gap-3" data-part={name}><h2 className="text-sm font-bold text-ink-2">{name}</h2>{children}</section>;
}
const Panel = ({ children }: { children: ReactNode }): JSX.Element => <div className="flex flex-col gap-3 rounded-card bg-surface p-4 shadow-card">{children}</div>;
const MARKS = Object.keys(MARK_INFO) as MarkId[];

function Battle(): JSX.Element {
  const [poise, setPoise] = useState(62);
  const [tangle, setTangle] = useState(40);
  const [focus, setFocus] = useState(2);
  const [tether, setTether] = useState(2);
  const [pulse, setPulse] = useState(false);
  return (
    <>
      <Part name="PoiseBar">
        <Panel>
          <PoiseBar value={poise} max={88} cover={10} label="Mo" /><PoiseBar value={88} max={88} cover={24} label="Mo" /><PoiseBar value={21} max={88} label="Mo" />
          <PoiseBar value={0} max={88} frazzled label="Mo" /><PoiseBar value={60} max={88} size="sm" label="Mo" /><PoiseBar value={16} max={88} size="sm" label="Mo" /><PoiseBar value={0} max={0} label="Mo" />
          <div className="flex gap-2"><Button size="sm" onClick={() => { rpgSfx.hit(); setPoise(Math.max(0, poise - 18)); }}>Take a wave</Button><Button size="sm" variant="secondary" onClick={() => setPoise(Math.min(88, poise + 18))}>Steady</Button></div>
        </Panel>
      </Part>
      <Part name="TangleBar">
        <Panel>
          <TangleBar value={tangle} max={40} label="Odd Sock" /><TangleBar value={22} max={40} label="Odd Sock" /><TangleBar value={9} max={40} label="Odd Sock" />
          <TangleBar value={30} max={40} label="Odd Sock" preview={{ min: 8, max: 14 }} /><TangleBar value={12} max={40} label="Odd Sock" preview={{ min: 12, max: 18 }} />
          <TangleBar value={0} max={40} settled label="Odd Sock" /><TangleBar value={31} max={40} size="sm" label="Odd Sock" /><TangleBar value={0} max={40} size="sm" settled label="Odd Sock" />
          <div className="flex gap-2"><Button size="sm" onClick={() => setTangle(Math.max(0, tangle - 11))}>Untangle</Button><Button size="sm" variant="secondary" onClick={() => setTangle(40)}>Start over</Button></div>
        </Panel>
      </Part>
      <Part name="FocusPips">
        <Panel>
          <div className="flex flex-wrap items-center gap-5"><FocusPips value={focus} /><FocusPips value={3} preview={2} /><FocusPips value={1} preview={-1} /><FocusPips value={1} preview={3} /><FocusPips value={2} size="sm" /></div>
          <div className="flex gap-2"><Button size="sm" onClick={() => setFocus(Math.min(3, focus + 1))}>Gain</Button><Button size="sm" variant="secondary" onClick={() => setFocus(Math.max(0, focus - 1))}>Spend</Button></div>
        </Panel>
      </Part>
      <Part name="TetherMeter">
        <Panel>
          <TetherMeter value={tether} pulse={pulse} /><TetherMeter value={4} /><TetherMeter value={3} compact />
          <div className="flex gap-2"><Button size="sm" onClick={() => { setTether(tether >= 5 ? 0 : tether + 1); setPulse(true); setTimeout(() => setPulse(false), 500); }}>Tie one more</Button></div>
        </Panel>
      </Part>
      <Part name="FrayBanner">
        <div className="overflow-hidden rounded-card">
          <FrayBanner heroName="Juniper" />
          <FrayBanner heroName="Juniper" tone="acted" ruleIndex={1} rule={orderText({ when: { k: 'foeHasMark', mark: 'soaked' }, use: 'cold-shoulder', target: 'markedForMe' }, { skill: (id) => S.NAMES.skill?.(id) })} />
          <FrayBanner heroName="Juniper" tone="acted" />
        </div>
      </Part>
    </>
  );
}

function Chips(): JSX.Element {
  const [signal, setSignal] = useState<Signal | undefined>('cover-me');
  return (
    <>
      <Part name="MarkChip">
        <Panel>
          <div className="flex flex-wrap gap-x-3 gap-y-1">{MARKS.map((m, i) => <MarkChip key={m} mark={m} turns={(i % 3) + 1} />)}</div>
          <div className="flex flex-wrap gap-x-4 gap-y-1"><MarkChip mark="soaked" turns={2} mine /><MarkChip mark="snagged" turns={1} mine={false} byName="Juniper" cashableByMe /><MarkChip mark="lit" cashableByMe /></div>
          <div className="flex flex-wrap gap-1">{MARKS.map((m, i) => <MarkChip key={m} mark={m} size="sm" turns={2} mine={[true, false, undefined][i % 3]} cashableByMe={i > 2} byName="Juniper" />)}</div>
        </Panel>
      </Part>
      <Part name="SpeedTag"><Panel><div className="flex flex-wrap items-center gap-2"><SpeedTag speed="swift" /><SpeedTag speed="steady" /><SpeedTag speed="slow" /><SpeedTag speed="swift" size="sm" /><SpeedTag speed="slow" size="sm" /></div></Panel></Part>
      <Part name="SignalPicker"><Panel><SignalPicker value={signal} onPick={setSignal} onClear={() => setSignal(undefined)} /></Panel><Panel><SignalPicker value="untying" onPick={setSignal} disabled /></Panel></Part>
      <Part name="SignalBadge"><div className="flex flex-wrap gap-2"><SignalBadge signal="going-big" fromName="Juniper" /><SignalBadge signal="saving-up" /></div></Part>
    </>
  );
}

function Cards(): JSX.Element {
  const [picked, setPicked] = useState('cold-shoulder');
  const none = (): void => undefined;
  return (
    <>
      <Part name="HeroCard">
        <HeroCard build={S.MO} stats={S.STATS_A} level={7} me onPress={none} />
        <HeroCard build={S.LONG} stats={S.STATS_B} level={12} heldByFray poise={{ value: 22, cover: 8 }} focus={1} />
        <HeroCard compact me build={S.MO} stats={S.STATS_A} level={7} poise={{ value: 62, cover: 10 }} focus={2} onPress={none} />
        <HeroCard compact build={S.JUNIPER} stats={S.STATS_B} level={7} heldByFray poise={{ value: 0, frazzled: true }} focus={0} />
        <HeroCard compact build={S.LONG} stats={S.STATS_B} level={12} me heldByFray />
        <HeroCard build={{ ...S.MO, name: S.UNBROKEN }} stats={S.STATS_A} level={30} me heldByFray />
      </Part>
      <Part name="SkillCard, dense">
        <div className="grid grid-cols-[repeat(auto-fit,minmax(9.25rem,1fr))] gap-2.5">
          {S.SKILLS.map((s, i) => <SkillCard key={s.id} dense skill={s} selected={picked === s.id} affordable={i !== 3} hot={i === 1} preview={i === 0 ? 'about 14 to 18' : undefined} onPress={() => setPicked(s.id)} />)}
        </div>
      </Part>
      <Part name="SkillCard">
        <SkillCard skill={S.SKILLS[0]} selected preview="about 14 to 18, leaves Soaked" onPress={none} /><SkillCard skill={S.SKILLS[1]} hot onPress={none} />
        <SkillCard skill={S.SKILLS[3]} affordable={false} onPress={none} /><SkillCard skill={S.SKILLS[2]} locked={{ level: 9 }} onPress={none} />
      </Part>
    </>
  );
}

function Items(): JSX.Element {
  const none = (): void => undefined;
  return (
    <>
      <Part name="ItemCard"><ItemCard item={S.OAR} base={S.BASES['second-best-oar']} ownerLine="A gift from Juniper" onPress={none} /><ItemCard item={S.BELL} base={S.BASES['argument-bell']} selected onPress={none} /></Part>
      <Part name="ItemCard, compact"><ItemCard compact item={S.OAR} base={S.BASES['second-best-oar']} selected onPress={none} /><ItemCard compact item={S.GANSEY} base={S.BASES['sunday-gansey']} onPress={none} /></Part>
      <Part name="ItemCard, comparing">
        <ItemCard item={S.OAR} base={S.BASES['second-best-oar']} compareTo={S.OLD_OAR} compareBase={S.BASES['second-best-oar']} />
        <ItemCard item={S.OLD_OAR} base={S.BASES['second-best-oar']} compareTo={S.OAR} compareBase={S.BASES['second-best-oar']} />
        <ItemCard item={S.BELL} base={S.BASES['argument-bell']} compareTo={S.GANSEY} />
      </Part>
    </>
  );
}

function Rewards(): JSX.Element {
  const [n, setN] = useState(0);
  const [done, setDone] = useState(0);
  const again = (): void => setDone((x) => x + 1);
  return (
    <>
      <Part name="RewardSummary, together">
        <RewardSummary key={n} bundle={S.RECEIPT} item={(uid) => S.ITEMS[uid]} forBoth level={{ from: 4, to: 5, into: 60, toNext: 240 }} receipt={{ shells: 25, pearls: 1, bondXp: 10 }} onDone={again} />
        <Button variant="secondary" onClick={() => setN(n + 1)}>Play it again</Button><p className="text-center text-sm text-ink-2">Onward pressed {done} times</p>
      </Part>
      <Part name="RewardSummary, one hero with nothing, held by Fray">
        <RpgUiProvider party={{ ...S.PARTY, heroes: S.PARTY.heroes.map((h) => ({ ...h, heldByFray: h.memberId === 'm-ju' })) }}>
          <RewardSummary instant bundle={{ ...S.RECEIPT, joint: false, unlocks: [], level: { from: 4, to: 4 }, items: { 'm-mo': ['i-gan'] }, mats: {} }} item={(uid) => S.ITEMS[uid]} receipt={{ shells: 0, pearls: 0, bondXp: 5, resting: true }} onDone={again} />
        </RpgUiProvider>
      </Part>
      <Part name="RewardSummary, the longest names">
        <RpgUiProvider party={{ ...S.PARTY, heroes: S.PARTY.heroes.map((h) => ({ ...h, name: h.memberId === 'm-ju' ? S.LONG.name : S.UNBROKEN })) }}>
          <RewardSummary instant bundle={{ ...S.RECEIPT, unlocks: [] }} item={(uid) => S.ITEMS[uid]} onDone={again} />
        </RpgUiProvider>
      </Part>
      <Part name="RewardSummary, an engine bundle"><RewardSummary instant title="From the tide line" bundle={S.BUNDLE} onDone={again} doneLabel="Pocket it" /></Part>
      <Part name="RewardSummary, nothing at all"><RewardSummary instant bundle={{}} onDone={again} /></Part>
    </>
  );
}

function Dice(): JSX.Element {
  const [n, setN] = useState(0);
  const [paw, setPaw] = useState(true);
  const roll = n === 0
    ? { dice: [5, 2, 5], kept: [5, 5] as [number, number], modifier: 2, band: 'flourish' as const }
    : rollCheck({ seed: 'gallery', key: `roll-${n}`, trait: 2, difficulty: 1, pawLent: paw, gritSpent: 1 });
  return (
    <>
      <Part name="DiceTray">
        <DiceTray {...roll} rollKey={`r${n}`} modifierParts={[{ label: 'Wits', value: 2 }, { label: 'Tricky', value: -1 }, { label: 'Grit', value: 1 }]} />
        <div className="flex gap-2"><Button size="sm" onClick={() => { setPaw(true); setN(n + 1); }}>Roll with a paw</Button><Button size="sm" variant="secondary" onClick={() => { setPaw(false); setN(n + 1); }}>Roll two</Button></div>
      </Part>
      <Part name="DiceTray, settled">
        <DiceTray instant dice={[1, 3]} kept={[3, 1]} modifier={0} band="setback" note="Grit +1" /><DiceTray instant dice={[4, 4]} kept={[4, 4]} modifier={-1} band="mixed" /><DiceTray instant dice={[6, 2, 4]} kept={[6, 4]} modifier={1} band="clean" />
      </Part>
      <Part name="OddsHint"><Panel><OddsHint odds={checkOdds(1, false)} withPaw={checkOdds(1, true)} /></Panel><Panel><OddsHint compact odds={checkOdds(1, false)} /></Panel><Panel><OddsHint compact odds={checkOdds(-2, false)} withPaw={checkOdds(-2, true)} /></Panel></Part>
    </>
  );
}

const Plan = ({ lines }: { lines: string[] }): JSX.Element => <ul className="flex flex-col gap-1 font-semibold">{lines.map((l) => <li key={l}>{l}</li>)}</ul>;
function Reveal({ style, what, by }: { style: RevealStyle; what: SealWhat; by?: 'fray' }): JSX.Element {
  const [state, setState] = useState<SealState>('draft');
  const [round, setRound] = useState(1);
  const cap = `${style[0].toUpperCase()}${style.slice(1)}`;
  return (
    <Part name={`${cap} reveal`}>
      <SealedPairPanel
        state={state} what={what} partnerName="Juniper" revealStyle={style} revealKey={`${round}`} theirsBy={by} partnerActive={state === 'draft'} mine={<Plan lines={['Cold Shoulder, then Guard']} />}
        theirs={<Plan lines={['Step In', 'Hear Me Out on Mo']} />} onSeal={() => setState(state === 'theirs-sealed' ? 'both' : 'mine-sealed')} onUnseal={() => setState('draft')}
        footer={(
          <div className="flex flex-wrap justify-center gap-2">
            {state === 'draft' && <Button size="sm" variant="ghost" onClick={() => setState('theirs-sealed')}>Juniper seals</Button>}
            {state === 'mine-sealed' && <Button size="sm" variant="ghost" onClick={() => setState('both')}>Juniper seals too</Button>}
            {state === 'both' && <Button size="sm" variant="ghost" onClick={() => { setState('draft'); setRound(round + 1); }}>Next round</Button>}
          </div>
        )}
      />
    </Part>
  );
}
/** Three full cards a side: taller than the phone, and the art and Skip still in sight. */
function TallReveal(): JSX.Element {
  const [state, setState] = useState<SealState>('mine-sealed');
  const cards = (ids: number[]): JSX.Element => <div className="flex flex-col gap-2">{ids.map((i) => <SkillCard key={i} skill={S.SKILLS[i]} />)}</div>;
  return (
    <Part name="Tall reveal">
      <Button size="sm" variant="secondary" onClick={() => setState(state === 'both' ? 'mine-sealed' : 'both')}>{state === 'both' ? 'Close again' : 'Juniper seals'}</Button>
      <SealedPairPanel state={state} partnerName="Juniper" mine={cards([0, 1, 2])} theirs={cards([1, 2, 3])} />
    </Part>
  );
}
function Sealed(): JSX.Element {
  const none = (): void => undefined;
  const mine = <Plan lines={['Fair Warning on everyone']} />;
  return (
    <>
      <Reveal style="shell" what="plan" by="fray" /><Reveal style="kettle" what="answer" /><Reveal style="envelope" what="ingredient" />
      <Part name="Sealed, offline"><SealedPairPanel state="mine-sealed" partnerName="Juniper" mine={mine} offline onUnseal={none} /></Part>
      <Part name="Split, waiting for a pick"><SealedPairPanel layout="split" state="theirs-sealed" what="vote" partnerName="Juniper" mine={<p className="text-ink-2">Left or right?</p>} canSeal={false} sealHint="Pick a road first" onSeal={none} /></Part>
      <Part name="A long name without a break"><SealedPairPanel state="theirs-sealed" what="answer" revealStyle="kettle" partnerName={S.UNBROKEN} mine={mine} onSeal={none} /></Part>
      <TallReveal />
      <Part name="Open table"><SealedPairPanel open partnerActive state="draft" partnerName="Juniper" mine={mine} theirs={<Plan lines={['Step In']} />} onSeal={none} /></Part>
      <Part name="Reveal art, held still">
        <div className="grid gap-2">
          {(['shell', 'kettle', 'envelope'] as const).flatMap((style) => [100, 700].map((t) => <div key={`${style}${t}`} className="relative h-32 rounded-card bg-surface"><RevealStage style={style} t={t} lively={false} /></div>))}
        </div>
      </Part>
    </>
  );
}

function Scenes(): JSX.Element {
  const [i, setI] = useState(0);
  const lines = [
    '"{hero}, that ferry is going nowhere until the paperwork does," says Marigold. She has three pens. None of them work.',
    'The tide considers the form, and initials it.',
  ];
  return (
    <>
      <Part name="SceneFrame with choices">
        <SceneFrame
          regionId="unposted-coast" speaker={{ npcId: 'marigold-bilge', name: 'Marigold Bilge' }} text={fmt(lines[i % 2], { hero: 'Mo' })} onChoice={() => setTimeout(() => setI(i + 1), 500)}
          choices={[
            { id: 'pen', label: 'Offer your own pen, which is also a feather', tag: CHOICE_TAG.onlyYou, tone: 'me' }, { id: 'stamp', label: 'Ask about the stamp', tag: CHOICE_TAG.partnerPicked, tone: 'partner' },
            { id: 'sing', label: 'Sing the form aloud', tag: CHOICE_TAG.bothPicked, tone: 'both' }, { id: 'row', label: 'Row it yourselves', tag: CHOICE_TAG.needsPaw, disabled: true },
          ]}
        />
      </Part>
      <Part name="SceneFrame, a hero, Next"><SceneFrame regionId="kettle-reach" side="right" speaker={{ hero: S.LOOK_B, name: 'Juniper' }} text="I brought rope. I also brought a second rope, in case the first one gets lonely." textKey={`${i}`} onNext={() => setI(i + 1)} /></Part>
      <Part name="Yarn voice"><SceneFrame regionId="fogbank" voice="yarn" text="Dabble writes: both Tenders were asked to be quick about it. The kettle had other plans, and the kettle outranks everyone." /></Part>
      <Part name="Form voice, with dice"><SceneFrame regionId="harbor" voice="form" formTitle="Form 7-C" text="The undersigned (both) agree that the knot was already like that."><DiceTray instant dice={[4, 6]} kept={[6, 4]} modifier={0} band="clean" /></SceneFrame></Part>
    </>
  );
}

function Waiting(): JSX.Element {
  const [invited, setInvited] = useState(false);
  const none = (): void => undefined;
  return (
    <>
      <Part name="TogetherCard, later"><TogetherCard what="The Harbor Knot" nowMs={0} waitUntil={5 * 3_600_000 + 600_000} partnerName="Juniper" invited={invited} onInvite={() => setInvited(true)} onContinueWithFray={none} onElsewhere={none} meanwhile={[{ id: 'jobs', label: 'Odd Jobs', onPress: none }, { id: 'fish', label: 'Fishing', onPress: none }, { id: 'pot', label: 'The Galley', onPress: none }]} /></Part>
      <Part name="TogetherCard, Fray may step in"><TogetherCard what="This Crossroads" onContinueWithFray={none} onElsewhere={none} /></Part>
      <Part name="TogetherCard, only for two"><TogetherCard what="The Two-Ended Pull" onElsewhere={none} onInvite={none} /></Part>
    </>
  );
}

function ScreenPage(): JSX.Element {
  const [free, setFree] = useState(false);
  const [at, setAt] = useState(0);
  return (
    <div className="flex flex-col gap-4">
      <div className="relative h-[560px] overflow-hidden rounded-card shadow-card [&_.oh-screen]:h-full" data-part="RpgScreen">
        <RpgScreen
          title="The Unposted Letter Office" subtitle="Two stops from the tie-up" regionId={['unposted-coast', 'kettle-reach', undefined][at % 3]} onBack={() => setAt(at + 1)} steps={{ banked: 2, freeNow: free }} party={S.PARTY} names={S.NAMES}
          banner={<FrayBanner heroName="Juniper" />} footer={<Button block size="lg" onClick={() => setFree(!free)}>{free ? 'Just me here' : 'Both here'}</Button>}
        >
          <div className="flex flex-col gap-3"><TetherMeter value={3} /><HeroCard compact me build={S.MO} stats={S.STATS_A} level={7} poise={{ value: 62 }} focus={2} /><HeroCard compact build={S.JUNIPER} stats={S.STATS_B} level={7} heldByFray poise={{ value: 90 }} focus={1} /></div>
        </RpgScreen>
      </div>
      <Panel><RpgUiSettings /></Panel>
    </div>
  );
}
const NOTICES: RpgNoticeKind[] = ['loading', 'needs-update', 'missing-chapter', 'offline', 'error', 'no-hero'];
function Notices(): JSX.Element {
  const none = (): void => undefined;
  return <>{NOTICES.map((k) => <Part key={k} name={k}><Panel><RpgNotice kind={k} onAction={none} onRetry={none} /></Panel></Part>)}<Part name="compact"><RpgNotice compact kind="offline" onRetry={none} /></Part></>;
}

const SOUNDS: RpgSfxName[] = ['reveal', 'hit', 'mark', 'cash', 'knot', 'settle', 'splice', 'dice', 'levelUp', 'kettle', 'lineLit'];
function Sounds(): JSX.Element {
  return (
    <>
      <Part name="rpgSfx"><div className="flex flex-wrap gap-2">{SOUNDS.map((s) => <Button key={s} size="sm" variant="secondary" onClick={() => rpgSfx[s]()}>{s}</Button>)}</div></Part>
      <Part name="rpgHaptics"><div className="flex flex-wrap gap-2">{(Object.keys(rpgHaptics) as (keyof typeof rpgHaptics)[]).map((h) => <Button key={h} size="sm" variant="secondary" onClick={() => rpgHaptics[h]()}>{h}</Button>)}</div></Part>
    </>
  );
}

const PAGES = { battle: Battle, chips: Chips, cards: Cards, items: Items, rewards: Rewards, dice: Dice, sealed: Sealed, scenes: Scenes, waiting: Waiting, screen: ScreenPage, notices: Notices, sounds: Sounds, pair: PairDemo } as const;
type Page = keyof typeof PAGES;
const TABS = (Object.keys(PAGES) as Page[]).map((value) => ({ value, label: `${value[0].toUpperCase()}${value.slice(1)}` }));

export default function Gallery(): JSX.Element {
  const [page, setPage] = useState<Page>(() => {
    const wanted = new URLSearchParams(window.location.search).get('page');
    return TABS.find((t) => t.value === wanted)?.value ?? 'battle';
  });
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark');
  const Body = PAGES[page];
  const flip = (): void => {
    document.documentElement.dataset.theme = dark ? 'light' : 'dark';
    setDark(!dark);
  };
  return (
    <main className="mx-auto min-h-dvh max-w-[480px] bg-bg text-ink">
      <header className="flex items-center justify-between px-4 pt-3"><h1 className="font-display text-2xl">Adventure UI</h1><IconButton label={dark ? 'Day theme' : 'Night theme'} icon={dark ? Sun : Moon} onClick={flip} /></header>
      <div className="px-4"><Tabs label="Pages" tabs={TABS} value={page} onChange={setPage} /></div>
      <div className="flex flex-col gap-6 px-4 pt-4 pb-16"><RpgUiProvider party={S.PARTY} names={S.NAMES}><Body /></RpgUiProvider></div>
    </main>
  );
}
