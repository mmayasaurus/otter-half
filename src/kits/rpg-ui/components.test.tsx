// @vitest-environment happy-dom
import { act, type JSX } from 'react';
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { RewardReceipt } from '@/core/rewards';
import type { Bundle, CheckBand, HeroBuild, HeroLook, HeroStats, Id, ItemBaseDef, ItemInstance, MarkId, Signal, SkillDef, Speed } from '@/kits/rpg-engine';
import type { ReactNode } from 'react';
import * as kit from './index';
import * as S from './gallery/samples';
import { stage } from './testkit';

const { FocusPips, FrayBanner, HeroCard, ItemCard, MarkChip, OddsHint, PoiseBar, RpgNotice, RpgUiProvider, SignalBadge, SignalPicker, SkillCard, SpeedTag, TangleBar, TetherMeter, TogetherCard } = kit;
let s: ReturnType<typeof stage>;
let errors: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  errors = vi.spyOn(console, 'error');
  s = stage();
});
afterEach(async () => {
  await s.close();
  expect(errors.mock.calls).toEqual([]);
  vi.restoreAllMocks();
  vi.useRealTimers();
});
const meter = (): Element => s.host.querySelector('[role="meter"]')!;
const told = (): string | null => meter().getAttribute('aria-valuetext');
const none = (): void => undefined;

describe('every component in every state, cold', () => {
  const odds: Record<CheckBand, number> = { setback: 20, mixed: 40, clean: 30, flourish: 10 };
  const cases: [string, JSX.Element, string][] = [
    ['HeroCard', <HeroCard build={S.MO} stats={S.STATS_A} level={7} me />, 'Weatherhand'],
    ['HeroCard compact', <HeroCard compact build={S.LONG} stats={S.STATS_A} level={7} heldByFray poise={{ value: 0, frazzled: true }} focus={1} />, 'Frazzled'],
    ['SkillCard', <SkillCard skill={S.SKILLS[1]} affordable={false} hot />, 'needs Focus'],
    ['SkillCard dense', <SkillCard dense skill={S.SKILLS[0]} selected preview="about 9" />, 'one Loose End'],
    ['SkillCard locked', <SkillCard skill={S.SKILLS[2]} locked={{ level: 9 }} />, 'Level 9'],
    ['ItemCard', <ItemCard item={S.OAR} base={S.BASES['second-best-oar']} ownerLine="Found by Mo" />, 'Second-Best Oar +2'],
    ['ItemCard compact', <ItemCard compact item={S.OAR} base={S.BASES['second-best-oar']} />, 'Power'],
    ['ItemCard compare', <ItemCard item={S.OAR} base={S.BASES['second-best-oar']} compareTo={S.OLD_OAR} />, 'Gives up: Dry Socks'],
    ['OddsHint', <OddsHint odds={odds} withPaw={odds} />, 'with a paw'],
    ['OddsHint compact', <OddsHint compact odds={odds} />, 'likely fine'],
    ['SpeedTag', <SpeedTag speed="slow" />, 'Slow'],
    ['SignalBadge', <SignalBadge signal="cover-me" fromName="Mo" />, 'Mo signaled: Cover me'],
    ['FrayBanner', <FrayBanner heroName="Mo" />, "Fray is holding Mo's end"],
    ['FrayBanner rule', <FrayBanner heroName="Mo" tone="acted" ruleIndex={1} rule="Always: Guard." />, 'Standing Order 2: “Always: Guard.”'],
    ['FrayBanner stance', <FrayBanner heroName="Mo" tone="acted" />, 'By stance'],
    ['RpgNotice', <RpgNotice kind="needs-update" onAction={none} />, 'Update to keep adventuring'],
    ['RpgNotice offline', <RpgNotice kind="offline" detail="The harbor is asleep." compact />, 'The harbor is asleep.'],
  ];
  it.each(cases)('%s', async (_name, node, text) => {
    await s.show(<RpgUiProvider party={S.PARTY} names={S.NAMES}>{node}</RpgUiProvider>);
    expect(s.text()).toContain(text);
  });
});

describe('bars', () => {
  it('Poise clamps, floors and says cover and Frazzled', async () => {
    await s.show(<PoiseBar value={62.7} max={88} cover={10} label="Mo" />);
    expect(told()).toBe('Mo Poise 62 of 88, cover 10');
    expect(s.text()).toBe('62 / 88 +10');
    await s.show(<PoiseBar value={900} max={88} />);
    expect(told()).toBe('Poise 88 of 88');
    await s.show(<PoiseBar value={-4} max={88} label="Mo" />);
    expect(told()).toBe('Mo Poise 0 of 88, Frazzled');
    await s.show(<PoiseBar value={3} max={0} />);
    expect(meter().getAttribute('aria-valuemax')).toBe('0');
  });
  it('Tangle previews, settles, and changes its loops', async () => {
    const loops = (): string | null | undefined => s.host.querySelector('[data-loops]')?.getAttribute('data-loops');
    await s.show(<TangleBar value={40} max={40} label="Odd Sock" preview={{ min: 8, max: 14 }} />);
    expect(told()).toBe('Odd Sock Tangle 40 of 40, about 8 to 14');
    expect(loops()).toBe('3');
    await s.show(<TangleBar value={20} max={40} preview={{ min: 5, max: 5 }} />);
    expect(told()).toContain('about 5');
    expect(loops()).toBe('2');
    await s.show(<TangleBar value={9} max={40} preview={{ min: 9, max: 30 }} />);
    expect(told()).toContain('settles it');
    expect(loops()).toBe('1');
    await s.show(<TangleBar value={9} max={40} settled label="Odd Sock" />);
    expect(told()).toBe('Odd Sock, settled');
  });
  it('a lost piece lingers, then goes', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const ghost = (): string => (s.host.querySelector('.rpgu-ghost') as HTMLElement).style.width;
    await s.show(<PoiseBar value={80} max={100} />);
    expect(ghost()).toBe('80%');
    await s.show(<PoiseBar value={50} max={100} />);
    expect(ghost()).toBe('80%');
    await act(async () => { vi.advanceTimersByTime(520); });
    expect(ghost()).toBe('50%');
  });
  it('a gain grows on the same element, with one light over it', async () => {
    const fill = (): HTMLElement => s.host.querySelector<HTMLElement>('[data-testid="poise-fill"]')!;
    await s.show(<PoiseBar value={0} max={100} frazzled />);
    const first = fill();
    expect(first.style.width).toBe('0px');
    await s.show(<PoiseBar value={20} max={100} />);
    await s.show(<PoiseBar value={90} max={100} />);
    expect(fill()).toBe(first);
    expect([fill().style.width, fill().classList.contains('rpgu-a-grow'), fill().querySelectorAll('.rpgu-a-glow').length]).toEqual(['90%', true, 1]);
    expect((s.host.querySelector('.rpgu-ghost') as HTMLElement).style.visibility).toBe('hidden');
    await s.show(<PoiseBar value={50} max={100} />);
    expect([fill().classList.contains('rpgu-a-grow'), s.host.querySelector('.rpgu-glow')]).toEqual([false, null]);
  });
  it('Focus says what a move does', async () => {
    const label = (): string | null | undefined => s.host.querySelector('[role="img"]')?.getAttribute('aria-label');
    const pips = (): (string | null)[] => [...s.host.querySelectorAll('[data-pip]')].map((p) => p.getAttribute('data-pip'));
    await s.show(<FocusPips value={3} preview={2} />);
    expect([label(), pips()]).toEqual(['Focus 3 of 3, this move uses 2', ['full', 'spend', 'spend']]);
    await s.show(<FocusPips value={1} preview={3} />);
    expect([label(), pips()]).toEqual(['Focus 1 of 3, needs 2 more', ['spend', 'short', 'short']]);
    await s.show(<FocusPips value={1} preview={-1} />);
    expect([label(), pips()]).toEqual(['Focus 1 of 3, this move gives 1', ['full', 'gain', 'empty']]);
  });
  it('the Tether says when a Splice is ready', async () => {
    await s.show(<TetherMeter value={2} />);
    expect(told()).toBe('Tether 2 of 5');
    await s.show(<TetherMeter value={3} pulse compact />);
    expect(told()).toBe('Tether 3 of 5 · Splice ready');
    expect(s.host.querySelectorAll('[data-knot="tied"]')).toHaveLength(3);
  });
});

describe('HeroCard', () => {
  it('a pressable card keeps its live values in its name', async () => {
    await s.show(<HeroCard compact build={S.MO} stats={S.STATS_A} level={7} onPress={none} heldByFray poise={{ value: 0, frazzled: true }} focus={2} />);
    expect(s.host.querySelector('button')?.getAttribute('aria-label')).toBe('Mo, Weatherhand, level 7, Poise 0 of 88, Frazzled, Focus 2 of 3, held by Fray');
    await s.show(<HeroCard build={S.MO} stats={S.STATS_A} level={7} onPress={none} />);
    expect(s.host.querySelector('button')?.getAttribute('aria-label')).toBe('Mo, Weatherhand, level 7');
  });
});

describe('chips', () => {
  it('names a mark in full and opens its sheet', async () => {
    await s.show(<MarkChip mark="soaked" turns={1} mine={false} byName="Juniper" cashableByMe />);
    await s.tap('Soaked, 1 turn left, set by Juniper, you can cash this');
    expect(document.body.textContent).toContain('A Tender who cashes a mark lands 50 percent harder.');
  });
  it('uses onPress instead of the sheet, and drops what it does not know', async () => {
    const onPress = vi.fn();
    await s.show(<MarkChip mark="lit" size="sm" onPress={onPress} />);
    await s.tap('Lit');
    expect(onPress).toHaveBeenCalledTimes(1);
    await s.show(<MarkChip mark="lit" mine={false} byName="" onPress={onPress} />);
    expect(s.button(/Lit/).getAttribute('aria-label')).toBe('Lit, set by your partner');
  });
  it('picks, clears, moves by arrow key and rests when disabled', async () => {
    const onPick = vi.fn();
    const onClear = vi.fn();
    await s.show(<SignalPicker value="cover-me" onPick={onPick} onClear={onClear} />);
    expect(s.host.querySelectorAll('[role="radio"]')).toHaveLength(6);
    await s.tap('Going big');
    await s.tap('Cover me');
    expect([onPick.mock.calls, onClear.mock.calls.length]).toEqual([[['going-big']], 1]);
    await act(async () => { s.button('Cover me').focus(); });
    await act(async () => { s.button('Cover me').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); });
    expect(document.activeElement?.textContent).toBe('Going big');
    await s.show(<SignalPicker onPick={onPick} disabled />);
    await s.tap('Untying');
    expect(onPick).toHaveBeenCalledTimes(1);
  });
});

describe('TogetherCard', () => {
  const HOUR = 3_600_000;
  const card = (over: Partial<kit.TogetherCardProps> = {}): JSX.Element => <TogetherCard what="The Harbor Knot" onElsewhere={none} onContinueWithFray={none} {...over} />;
  it('says about 6 hours for 5 h 10 min and keeps Fray waiting', async () => {
    await s.show(card({ nowMs: 1000, waitUntil: 1000 + 5 * HOUR + 600_000, partnerName: 'Juniper', invited: true, onInvite: none }));
    expect(s.text()).toContain('Fray can take the other end in about 6 hours');
    expect(s.text()).toContain('An invitation is with Juniper.');
    expect(() => s.button('Continue with Fray')).toThrow();
    expect(() => s.button('Send an invitation')).toThrow();
    expect(s.text()).not.toMatch(/ago|since|last|days?/i);
  });
  it('opens the option by itself when the time comes', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] });
    await s.show(card({ nowMs: 0, waitUntil: 90_000 }));
    expect(s.text()).toContain('Fray is almost ready');
    await act(async () => { vi.advanceTimersByTime(90_100); });
    expect(s.text()).toContain('Fray is ready when you are');
    expect(s.button('Continue with Fray')).toBeTruthy();
  });
  it('may start now without a time, never without the callback, and not on half a clock', async () => {
    const go = vi.fn();
    await s.show(card({ onContinueWithFray: go }));
    await s.tap('Continue with Fray');
    expect(go).toHaveBeenCalledTimes(1);
    await s.show(card({ onContinueWithFray: undefined }));
    expect(s.text()).not.toContain('Continue with Fray');
    expect(s.text()).not.toContain('Fray is ready');
    const warn = vi.spyOn(console, 'warn').mockImplementation(none);
    await s.show(card({ waitUntil: 5 }));
    expect(s.text()).not.toContain('Continue with Fray');
    expect(s.host.querySelector('[data-testid="fray-line"]')).toBeNull();
    expect(warn).toHaveBeenCalled();
  });
  it('shows at most three other things', async () => {
    await s.show(card({ meanwhile: ['One', 'Two', 'Three', 'Four'].map((label) => ({ id: label, label, onPress: none })) }));
    expect(s.text()).toContain('Three');
    expect(s.text()).not.toContain('Four');
  });
});

describe('RpgNotice loading', () => {
  it('waits 250 ms before it says anything', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await s.show(<RpgNotice kind="loading" />);
    expect(s.text()).toBe('');
    await act(async () => { vi.advanceTimersByTime(260); });
    expect(s.text()).toMatch(/…$/);
  });
});

it('exports every name of the spec', () => {
  expect(Object.keys(kit)).toEqual(expect.arrayContaining([
    'RpgUiProvider', 'useRpgUiPrefs', 'RpgUiSettings', 'RpgScreen', 'RpgNotice', 'PoiseBar', 'TangleBar', 'FocusPips', 'TetherMeter', 'MarkChip', 'SpeedTag', 'SignalPicker',
    'SignalBadge', 'FrayBanner', 'HeroCard', 'SkillCard', 'ItemCard', 'compareItems', 'toRewardView', 'RewardSummary', 'DiceTray', 'OddsHint', 'diceLayout', 'rollSentence',
    'sealStateOf', 'SealedPairPanel', 'SceneFrame', 'CHOICE_TAG', 'TogetherCard', 'rpgSfx', 'rpgHaptics', 'sfxForEvent', 'fmt', 'lintTemplate', 'cleanName', 'orderText',
    'skillMarks', 'MARK_INFO', 'SIGNAL_INFO', 'SPEED_INFO', 'BAND_INFO', 'CALLING_LABEL', 'TRAIT_LABEL', 'SLOT_LABEL', 'RARITY_LABEL', 'STAT_LABEL', 'RpgUiGallery',
  ]));
});

it('still accepts every call shape of the domain overview (checked by the compiler)', () => {
  type Props<F> = F extends (p: infer P) => unknown ? P : never;
  type V = () => void;
  expectTypeOf<{ title: string; back?: string; steps?: { banked: number; freeNow: boolean }; regionId?: Id; children: ReactNode }>().toExtend<Props<typeof kit.RpgScreen>>();
  expectTypeOf<{ value: number; max: number; cover?: number; frazzled?: boolean }>().toExtend<Props<typeof PoiseBar>>();
  expectTypeOf<{ value: number; max: number; settled?: boolean }>().toExtend<Props<typeof TangleBar>>();
  expectTypeOf<{ value: number; preview?: number }>().toExtend<Props<typeof FocusPips>>();
  expectTypeOf<{ value: number; pulse?: boolean }>().toExtend<Props<typeof TetherMeter>>();
  expectTypeOf<{ mark: MarkId; turns?: number; mine?: boolean; cashableByMe?: boolean }>().toExtend<Props<typeof MarkChip>>();
  expectTypeOf<{ speed: Speed }>().toExtend<Props<typeof SpeedTag>>();
  expectTypeOf<{ value?: Signal; onPick(x: Signal): void }>().toExtend<Props<typeof SignalPicker>>();
  expectTypeOf<{ build: HeroBuild; stats: HeroStats; level: number; compact?: boolean; onPress?: V }>().toExtend<Props<typeof HeroCard>>();
  expectTypeOf<{ skill: SkillDef; affordable?: boolean; selected?: boolean; preview?: string; onPress?: V }>().toExtend<Props<typeof SkillCard>>();
  expectTypeOf<{ item: ItemInstance; base: ItemBaseDef; compareTo?: ItemInstance; onPress?: V }>().toExtend<Props<typeof ItemCard>>();
  expectTypeOf<{ bundle: Bundle; receipt?: RewardReceipt; forBoth?: boolean; onDone: V }>().toExtend<Props<typeof kit.RewardSummary>>();
  expectTypeOf<{ dice: number[]; kept: [number, number]; modifier: number; band: CheckBand; onSettled?: V }>().toExtend<Props<typeof kit.DiceTray>>();
  expectTypeOf<{ odds: Record<CheckBand, number> }>().toExtend<Props<typeof OddsHint>>();
  expectTypeOf<{ state: 'draft' | 'mine-sealed' | 'theirs-sealed' | 'both'; partnerName: string; mine?: ReactNode; theirs?: ReactNode; onSeal?: V; onUnseal?: V; revealStyle?: 'shell' | 'kettle' | 'envelope' }>()
    .toExtend<Props<typeof kit.SealedPairPanel>>();
  expectTypeOf<{ regionId: Id; speaker?: { npcId?: Id; hero?: HeroLook; name: string }; text: string; choices?: { id: Id; label: string; tag?: string; disabled?: boolean }[]; onChoice?(id: Id): void; onNext?: V }>()
    .toExtend<Props<typeof kit.SceneFrame>>();
  expectTypeOf<{ heroName: string; rule?: string }>().toExtend<Props<typeof FrayBanner>>();
  expectTypeOf<{ what: string; waitUntil?: number; onContinueWithFray?: V; onElsewhere: V }>().toExtend<Props<typeof TogetherCard>>();
  expectTypeOf(kit.fmt).toBeCallableWith('{x}', { x: 1 });
});
