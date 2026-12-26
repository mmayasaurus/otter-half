import type {
  BattleState, Behavior, CallingDef, CallingId, ChapterPack, ConditionDef, ContentIndex, CorePack, Effect, EncounterDef, HeroBuild, Id,
  ItemBaseDef, LooseEndDef, MarkDef, MarkId, MoveDef, Order, PartySnapshot, SkillDef, SpliceHalfDef, StandingOrders, StatusDef, TraitId,
} from './types';
import { startBattle } from './battle/start';
import { FOREVER } from './constants';
import { buildIndex } from './content';
import { deriveStats } from './progress';

/**
 * A small, real set of content (`fx-*`), so other kits compile and test without the big one. Never shown to players.
 * Everything sits inside functions: a bundle that does not use `fixtures` does not carry it.
 */

const hit = (power: number, hits?: number): Effect => (hits === undefined ? { op: 'hit', power } : { op: 'hit', power, hits });
const mark = (m: MarkId, turns = 2): Effect => ({ op: 'mark', mark: m, turns });
const cash = (m: MarkId, then?: Effect[]): Effect => (then ? { op: 'cash', mark: m, bonusPct: 50, then } : { op: 'cash', mark: m, bonusPct: 50 });
const always = (use: Id, target: Order['target'] = 'mostTangled'): Order => ({ when: { k: 'always' }, use, target });

type SkillRow = [id: Id, name: string, cost: SkillDef['cost'], speed: SkillDef['speed'], target: SkillDef['target'], effects: Effect[]];

interface CallingRow {
  id: CallingId; name: string; pct: [number, number, number]; key: TraitId; second: TraitId;
  applies: [MarkId, MarkId]; cashes: [MarkId, MarkId]; skills: [SkillRow, SkillRow, SkillRow, SkillRow];
  open: [string, Effect[]]; finish: [string, Effect[], 'foe' | 'allFoes'];
}

function callingRows(): CallingRow[] {
  return [
    {
      id: 'breakwater', name: 'Breakwater', pct: [115, 90, 115], key: 'brawn', second: 'heart',
      applies: ['soaked', 'listening'], cashes: ['dizzy', 'warmed'],
      skills: [
        ['fx-douse', 'Douse', 1, 'steady', 'foe', [hit(90), mark('soaked')]],
        ['fx-lean-in', 'Lean In', 1, 'swift', 'foe', [hit(60), mark('listening')]],
        ['fx-big-heave', 'Big Heave', 1, 'steady', 'foe', [cash('dizzy'), cash('warmed'), hit(120)]],
        ['fx-in-between', 'In Between', 1, 'swift', 'partner', [{ op: 'redirect' }, { op: 'cover', power: 60, turns: 2, to: 'self' }]],
      ],
      open: ['Seawall', [{ op: 'cover', power: 80, turns: 2, to: 'party' }, mark('soaked')]],
      finish: ['Swell', [cash('dizzy'), cash('warmed'), hit(170)], 'allFoes'],
    },
    {
      id: 'whipcord', name: 'Whipcord', pct: [90, 115, 90], key: 'finesse', second: 'brawn',
      applies: ['dizzy', 'listening'], cashes: ['soaked', 'lit'],
      skills: [
        ['fx-twirl', 'Twirl', 1, 'swift', 'foe', [hit(60), mark('dizzy')]],
        ['fx-soft-word', 'Soft Word', 1, 'steady', 'foe', [hit(90), mark('listening')]],
        ['fx-wring', 'Wring', 1, 'steady', 'foe', [cash('soaked'), cash('lit'), hit(120)]],
        ['fx-step-aside', 'Step Aside', 1, 'swift', 'self', [{ op: 'status', id: 'sidestep', turns: 1 }, { op: 'focus', amount: 2 }]],
      ],
      open: ['Snapline', [hit(60), mark('dizzy')]],
      finish: ['Whipping', [cash('soaked'), cash('lit'), hit(80, 3)], 'foe'],
    },
    {
      id: 'weatherhand', name: 'Weatherhand', pct: [95, 110, 95], key: 'wits', second: 'heart',
      applies: ['soaked', 'warmed'], cashes: ['dizzy', 'snagged'],
      skills: [
        ['fx-small-rain', 'Small Rain', 1, 'steady', 'foe', [hit(90), mark('soaked')]],
        ['fx-sunbeam', 'Sunbeam', 1, 'swift', 'foe', [hit(60), mark('warmed')]],
        ['fx-breeze', 'Stiff Breeze', 1, 'steady', 'foe', [cash('dizzy'), cash('snagged'), hit(120)]],
        ['fx-fog', 'Fog', 1, 'swift', 'party', [{ op: 'status', id: 'misted', turns: 2 }]],
      ],
      open: ['Fairwind', [mark('soaked'), mark('warmed'), { op: 'cleanse', tag: 'weather' }]],
      finish: ['Drizzle', [cash('dizzy'), cash('snagged'), hit(160), { op: 'untie', n: 1 }], 'allFoes'],
    },
    {
      id: 'kelpwright', name: 'Kelpwright', pct: [105, 95, 105], key: 'heart', second: 'wits',
      applies: ['snagged', 'warmed'], cashes: ['listening', 'lit'],
      skills: [
        ['fx-wrap', 'Wrap', 1, 'steady', 'foe', [hit(90), mark('snagged')]],
        ['fx-compress', 'Warm Compress', 1, 'swift', 'foe', [hit(60), mark('warmed')]],
        ['fx-advice', 'Advice', 1, 'steady', 'foe', [cash('listening'), cash('lit'), hit(120)]],
        ['fx-brew', 'Brew', 1, 'swift', 'party', [{ op: 'status', id: 'sipping', turns: 3 }]],
      ],
      open: ['Steeped', [{ op: 'steady', power: 80, to: 'party' }, mark('snagged')]],
      finish: ['Tonic', [cash('listening'), cash('lit'), hit(220), { op: 'steady', power: 60, to: 'party' }], 'foe'],
    },
    {
      id: 'lightkeeper', name: 'Lightkeeper', pct: [100, 100, 100], key: 'heart', second: 'finesse',
      applies: ['lit', 'dizzy'], cashes: ['soaked', 'snagged'],
      skills: [
        ['fx-lamp', 'Lamp', 1, 'steady', 'foe', [hit(90), mark('lit')]],
        ['fx-glare', 'Glare', 1, 'swift', 'foe', [hit(60), mark('dizzy')]],
        ['fx-dry-off', 'Dry Off', 1, 'steady', 'foe', [cash('soaked'), cash('snagged'), hit(120)]],
        ['fx-low-song', 'Low Song', 2, 'steady', 'party', [{ op: 'steady', power: 110 }, { op: 'tether', amount: 1 }]],
      ],
      open: ['Daybreak', [mark('lit'), { op: 'untie', n: 1 }]],
      finish: ['Chorus', [cash('soaked'), cash('snagged'), hit(150), { op: 'steady', power: 50, to: 'party' }], 'allFoes'],
    },
    {
      id: 'rigger', name: 'Rigger', pct: [95, 105, 100], key: 'wits', second: 'finesse',
      applies: ['snagged', 'lit'], cashes: ['listening', 'warmed'],
      skills: [
        ['fx-trip', 'Trip', 1, 'steady', 'foe', [hit(90), mark('snagged')]],
        ['fx-tin-lamp', 'Tin Lamp', 1, 'swift', 'foe', [hit(60), mark('lit')]],
        ['fx-spring', 'Spring', 1, 'steady', 'foe', [cash('listening'), cash('warmed'), hit(120)]],
        ['fx-decoy', 'Wooden Gull', 1, 'swift', 'self', [{ op: 'decoy' }]],
      ],
      open: ['Jury-Rig', [{ op: 'decoy' }, mark('snagged'), mark('lit')]],
      finish: ['Contraption', [cash('listening'), cash('warmed'), hit(260)], 'foe'],
    },
  ];
}

function skillDefs(): SkillDef[] {
  const out = callingRows().flatMap((c) =>
    c.skills.map(([id, name, cost, speed, target, effects], i): SkillDef => ({
      id, name, desc: name + '.', icon: 'sk-' + id, calling: c.id, unlock: i < 3 ? 1 : 3, cost, speed, target, effects,
    })),
  );
  out.push(
    { id: 'fx-long-haul', name: 'Long Haul', desc: 'All the way.', icon: 'sk-fx-long-haul', calling: 'breakwater', unlock: 5, cost: 3, speed: 'slow', target: 'foe', effects: [hit(270)] },
    { id: 'fx-loosen', name: 'Loosen', desc: 'One Knot fewer.', icon: 'sk-fx-loosen', calling: 'whipcord', unlock: 5, cost: 1, speed: 'swift', target: 'foe', effects: [{ op: 'untie', n: 1 }, hit(50)] },
  );
  return out;
}

const orders = (): StandingOrders => ({
  stance: 'steady',
  rules: [{ when: { k: 'foeHasMark', mark: 'soaked' }, use: 'fx-wring', target: 'markedForMe' }],
});

function callingDefs(): CallingDef[] {
  return callingRows().map((c): CallingDef => ({
    id: c.id, name: c.name, blurb: c.name + ', for tests.',
    mods: { poisePct: c.pct[0], powerPct: c.pct[1], wardPct: c.pct[2] },
    keyTrait: c.key, secondTrait: c.second, traitPct: 2, applies: c.applies, cashes: c.cashes,
    protectSkillId: c.skills[3][0], pathIds: [`fx-${c.id}-a`, `fx-${c.id}-b`],
    paths: [{ id: `fx-${c.id}-a`, name: 'First Way', blurb: 'One way.' }, { id: `fx-${c.id}-b`, name: 'Second Way', blurb: 'The other way.' }],
    spliceOpenId: `fx-${c.id}-open`, spliceFinishId: `fx-${c.id}-finish`, loadoutPriority: c.skills.map((s) => s[0]),
    defaultOrders: [{ from: 1, orders: { stance: 'steady', rules: [] } }], crest: 'crest-' + c.id, voice: ['plain', 'short', 'kind'],
  }));
}

function spliceHalves(): SpliceHalfDef[] {
  return callingRows().flatMap((c): SpliceHalfDef[] => [
    { id: `fx-${c.id}-open`, calling: c.id, half: 'open', nameFragment: c.open[0], effects: c.open[1] },
    { id: `fx-${c.id}-finish`, calling: c.id, half: 'finish', nameFragment: c.finish[0], effects: c.finish[1], target: c.finish[2] },
  ]);
}

function markDefs(): MarkDef[] {
  const names: [MarkId, string][] = [
    ['soaked', 'Soaked'], ['warmed', 'Warmed'], ['snagged', 'Snagged'], ['dizzy', 'Dizzy'], ['listening', 'Listening'], ['lit', 'Lit'],
  ];
  const rows = callingRows();
  const pair = (list: CallingRow[]): [CallingId, CallingId] => [list[0]!.id, list[1]!.id];
  return names.map(([id, name]) => ({
    id, name, desc: name + '.', shape: 'shape-' + id, fadeLine: 'It wears off.',
    appliedBy: pair(rows.filter((c) => c.applies.includes(id))), cashedBy: pair(rows.filter((c) => c.cashes.includes(id))),
  }));
}

function statusDefs(): StatusDef[] {
  const s = (id: Id, name: string, tag: StatusDef['tag'], rest: Partial<StatusDef>): StatusDef => ({
    id, name, desc: name + '.', tag, maxStacks: 1, icon: 'st-' + id, ...rest,
  });
  return [
    s('braced', 'Braced', 'boon', { mods: { hitTakenPct: -30 } }),
    s('misted', 'Misted', 'boon', { charges: 1, special: 'halve-next-hit' }),
    s('sidestep', 'Sidestep', 'boon', { charges: 1, special: 'avoid-next-hit' }),
    s('sipping', 'Sipping', 'boon', { roundEnd: [{ op: 'steady', power: 30 }] }),
    s('long-simmer', 'Long Simmer', 'boon', { roundEnd: [{ op: 'steady', power: 70 }] }),
    s('tailwind', 'Tailwind', 'boon', { charges: 1, mods: { speedShift: -1 } }),
    s('heartened', 'Heartened', 'boon', { mods: { powerPct: 15 } }),
    s('helper', 'Helper', 'boon', { roundEnd: [hit(40)] }),
    s('becalmed', 'Becalmed', 'bother', { mods: { hitDealtPct: -30 } }),
    s('in-a-loop', 'In a Loop', 'bother', { special: 'repeat-last' }),
    s('off-balance', 'Wobbly', 'bother', { charges: 1, mods: { speedShift: 2 } }),
    s('second-guessing', 'Second-Guessing', 'bother', { mods: { powerPct: -20 } }),
    s('clung', 'Clung To', 'bother', { mods: { powerPct: -30 }, special: 'cannot-target-source' }),
    s('drowsy', 'Drowsy', 'bother', { charges: 1, mods: { focusGain: -1 } }),
  ];
}

function moveDefs(): MoveDef[] {
  const m = (id: Id, name: string, speed: MoveDef['speed'], target: MoveDef['target'], effects: Effect[], drivenBy?: Behavior): MoveDef => ({
    id, name, speed, target, effects, card: name + '.', ...(drivenBy && { drivenBy }),
  });
  return [
    m('mv-fuss', 'Fuss', 'steady', 'hero', [hit(100)]),
    m('mv-pull-tight', 'Pull Tight', 'slow', 'hero', [hit(150)]),
    m('mv-tie-in-a-loop', 'Tie in a Loop', 'steady', 'hero', [hit(50), { op: 'status', id: 'in-a-loop', turns: 2 }]),
    m('mv-repeat-it-wrong', 'Repeat It Wrong', 'steady', 'hero', [], 'mimic'),
    m('mv-turn-the-weather', 'Turn the Weather', 'swift', 'self', [], 'weather'),
    m('mv-latch-on', 'Latch On', 'swift', 'hero', [hit(30), { op: 'status', id: 'clung', turns: FOREVER }]),
    m('mv-squeeze', 'Squeeze', 'steady', 'hero', [hit(120)]),
    m('mv-put-it-off', 'Put It Off', 'swift', 'hero', [{ op: 'delay', rounds: 1 }]),
    m('mv-same-again', 'Same Again', 'steady', 'hero', [], 'adapts'),
    m('mv-tick', 'Tick', 'steady', 'self', [], 'fuse'),
    m('mv-commotion', 'Commotion', 'slow', 'heroes', [hit(160)]),
    m('mv-yawn', 'Catching Yawn', 'steady', 'heroes', [hit(40), { op: 'status', id: 'drowsy', turns: 1 }]),
    m('mv-curl-up', 'Curl Up', 'swift', 'self', [{ op: 'cover', power: 80, turns: 2 }]),
  ];
}

function looseEndDefs(): LooseEndDef[] {
  const e = (
    id: Id, name: string, archetype: LooseEndDef['archetype'], ai: Order[], behavior?: Behavior, params?: LooseEndDef['params'],
  ): LooseEndDef => ({
    id, name, family: behavior ? 'fam-' + behavior : 'fam-plain', tier: archetype === 'knotty' ? 4 : 1, archetype,
    behaviors: behavior ? [behavior] : [], ai, becomes: 'fx-keep', lootTableId: 'fx-loot-scraps', art: 'le-' + id, ...(params && { params }),
  });
  return [
    e('fx-thread', 'Loose Thread', 'plain', [always('mv-fuss')]),
    e('fx-heap', 'Heap', 'bruiser', [{ when: { k: 'focusAtLeast', n: 2 }, use: 'mv-pull-tight', target: 'leastTangled' }, always('mv-fuss')]),
    e('fx-wisp', 'Wisp', 'slippery', [always('mv-fuss', 'leastTangled')]),
    e('fx-grudge', 'Old Grudge', 'knotty', [
      { when: { k: 'selfPoiseBelow', pct: 40 }, use: 'mv-pull-tight', target: 'mostTangled' }, always('mv-fuss', 'threatening'),
    ]),
    e('fx-loop', 'Loop', 'plain', [
      { when: { k: 'selfPoiseBelow', pct: 50 }, use: 'mv-tie-in-a-loop', target: 'threatening' }, always('mv-fuss'),
    ], 'repeat-lock'),
    e('fx-sock', 'Spare Sock', 'plain', [
      { when: { k: 'selfPoiseBelow', pct: 60 }, use: 'mv-curl-up', target: 'self' }, always('mv-fuss'),
    ], 'flees-unless-cornered'),
    e('fx-murmur', 'Murmur', 'plain', [always('mv-repeat-it-wrong')], 'mimic'),
    e('fx-gloom', 'Gloom', 'plain', [always('mv-turn-the-weather', 'self'), always('mv-fuss')], 'weather', { weatherId: 'drizzle' }),
    e('fx-limpet', 'Limpet', 'plain', [always('mv-latch-on'), always('mv-squeeze'), always('mv-fuss')], 'cling'),
    e('fx-later', 'Maybe Later', 'plain', [
      { when: { k: 'focusAtLeast', n: 2 }, use: 'mv-put-it-off', target: 'mostFocus' }, always('mv-fuss', 'leastTangled'),
    ], 'dawdle'),
    e('fx-rerun', 'Rerun', 'plain', [
      { when: { k: 'selfPoiseBelow', pct: 70 }, use: 'mv-same-again', target: 'mostTangled' }, always('mv-fuss'),
    ], 'adapts'),
    e('fx-ticker', 'Ticker', 'plain', [always('mv-tick', 'self')], 'fuse'),
  ];
}

function itemDefs(): ItemBaseDef[] {
  const i = (id: Id, name: string, slot: ItemBaseDef['slot'], stat: ItemBaseDef['stat'], rest?: Partial<ItemBaseDef>): ItemBaseDef => ({
    id, name, text: name + '.', slot, stat, minIlvl: 1, weight: 10, traits: ['tr-slow-to-dry', 'tr-early-riser', 'tr-well-padded'], art: 'it-' + id, ...rest,
  });
  return [
    i('fx-oar', 'Bent Oar', 'tool', 'power', { callings: ['breakwater'] }),
    i('fx-reel', 'Loud Reel', 'tool', 'power', { callings: ['whipcord'] }),
    i('fx-coat', 'Second Coat', 'garb', 'poise'),
    i('fx-scarf', 'Long Scarf', 'garb', 'ward', { minIlvl: 6, tags: ['wool'] }),
    i('fx-button', 'Good Button', 'charm', 'poise', { traits: ['tr-wrung-out', 'tr-umbrella', 'tr-second-wind'] }),
    i('fx-shell', 'Empty Shell', 'memento', 'ward', { keep: true, tags: ['beach'] }),
    i('fx-left-glove', 'Left Glove', 'garb', 'ward', { keep: true, twin: { id: 'tw-fx-gloves', half: 'a' } }),
    i('fx-right-glove', 'Right Glove', 'garb', 'ward', { keep: true, twin: { id: 'tw-fx-gloves', half: 'b' } }),
  ];
}

function conditionDefs(): ConditionDef[] {
  const c = (id: Id, name: string, rest: Partial<ConditionDef>): ConditionDef => ({ id, name, desc: name + '.', ...rest });
  return [
    c('fx-slack-water', 'Slack Water', { kind: 'region', rules: [{ k: 'reverseOrderEvery', n: 2 }] }),
    c('fx-sunday', 'Sunday', { kind: 'region', rules: [{ k: 'restUp', pct: 25 }] }),
    c('fx-damp', 'Damp Air', { kind: 'region', weather: 'drizzle' }),
    c('fx-short-notes', 'Short Notes', { kind: 'far-line', rules: [{ k: 'markTurns', delta: -1 }], notInSnarl: true }),
    c('fx-good-company', 'Good Company', { kind: 'region', rules: [{ k: 'onPartnerCash', who: 'both', focus: 1, once: 'round' }] }),
    c('fx-head-start', 'Head Start', { kind: 'region', rules: [{ k: 'start', focus: 1, tether: 1 }] }),
    c('fx-steeper', 'Steeper', { kind: 'far-line', rules: [{ k: 'foeLevel', delta: 1 }], foePct: { tangle: 20 } }),
    c('fx-soft-landing', 'Soft Landing', { kind: 'buff', foeHitPct: 80 }),
  ];
}

function corePack(): CorePack {
  const behaviors = [
    'repeat-lock', 'flees-unless-cornered', 'mimic', 'weather', 'cling', 'dawdle', 'adapts', 'fuse',
  ] as const satisfies readonly Behavior[];
  const line = 'spare-line';
  const glass = 'tumbled-glass';
  const plank = 'weathered-plank';
  const salt = 'ember-salt';
  return {
    contentV: 1, callings: callingDefs(), skills: skillDefs(), statuses: statusDefs(), marks: markDefs(), spliceHalves: spliceHalves(),
    weathers: [
      { id: 'drizzle', name: 'Drizzle', desc: 'Soaked stays.', rules: [{ k: 'markNoFade', mark: 'soaked' }, { k: 'markTurns', mark: 'warmed', plus: -1 }] },
      { id: 'gusts', name: 'Gusts', desc: 'Swift is Steady.', rules: [{ k: 'heroSpeed', from: 'swift', to: 'steady' }] },
      { id: 'chill', name: 'Chill', desc: 'Warmth lasts, comfort less.', rules: [{ k: 'steadyPct', pct: -25 }, { k: 'markTurns', mark: 'warmed', plus: 1 }] },
      { id: 'downpour', name: 'Downpour', desc: 'Everything is wet.', rules: [{ k: 'roundEndMark', mark: 'soaked', turns: 1 }, { k: 'heroHitTakenPct', pct: 15 }] },
    ],
    families: behaviors.map((b) => ({ id: 'fam-' + b, name: 'Test ' + b, behavior: b, blurb: 'For tests.', shape: 'sh-' + b, keepId: 'fx-keep' })),
    looseEnds: looseEndDefs(), moves: moveDefs(), keeps: [{ id: 'fx-keep', name: 'Length of Line', line: 'Good as new.', dropId: line }],
    materials: [[line, 'Spare Line'], [glass, 'Tumbled Glass'], [plank, 'Weathered Plank'], [salt, 'Ember Salt']].map(
      ([id, name]) => ({ id: id!, name: name!, desc: name + '.', class: 'material' as const, icon: 'mat-' + id }),
    ),
    buffs: [{ id: 'fx-hot-soup', name: 'Hot Soup', desc: 'A good start.', kind: 'buff', perks: { startCoverPct: 10 }, mods: [{ k: 'statPct', stat: 'poise', pct: 10 }] }],
    items: itemDefs(),
    traits: [
      { id: 'tr-slow-to-dry', name: 'Slow to Dry', desc: 'Soaked lasts longer.', mods: [{ k: 'markTurns', mark: 'soaked', plus: 1 }] },
      { id: 'tr-early-riser', name: 'Early Riser', desc: 'One more Focus to start.', mods: [{ k: 'startFocus', n: 1 }] },
      { id: 'tr-well-padded', name: 'Well Padded', desc: 'Starts with cover.', mods: [{ k: 'startCover', power: 60 }] },
      { id: 'tr-wrung-out', name: 'Wrung Out', desc: 'Cashing Soaked gives Focus.', mods: [{ k: 'onCash', mark: 'soaked', effects: [{ op: 'focus', amount: 1, to: 'self' }] }] },
      { id: 'tr-umbrella', name: 'Shared Umbrella', desc: 'Guard covers both.', mods: [{ k: 'onGuard', to: 'partner', effects: [{ op: 'cover', power: 30, turns: 1 }] }] },
      { id: 'tr-second-wind', name: 'Second Wind', desc: 'Stays up once.', mods: [{ k: 'lastStand' }], minRarity: 2 },
    ],
    twins: [{
      id: 'tw-fx-gloves', name: 'The Gloves', halves: ['fx-left-glove', 'fx-right-glove'], line: 'A pair again.',
      mods: [{ k: 'onGuard', to: 'partner', effects: [{ op: 'cover', power: 40, turns: 1 }] }],
    }],
    recipes: [
      { id: 'up-1', kind: 'upgrade', toPlus: 1, cost: { [line]: 3 }, station: 'workbench', stationLevel: 1 },
      { id: 'up-2', kind: 'upgrade', toPlus: 2, cost: { [line]: 5, [glass]: 1 }, station: 'workbench', stationLevel: 1 },
      { id: 'up-3', kind: 'upgrade', toPlus: 3, cost: { [line]: 6, [glass]: 3, [plank]: 1 }, station: 'workbench', stationLevel: 2 },
      { id: 'up-4', kind: 'upgrade', toPlus: 4, each: { [plank]: 2, [salt]: 1 }, station: 'workbench', stationLevel: 3 },
      { id: 'up-5', kind: 'upgrade', toPlus: 5, each: { [glass]: 4, [salt]: 2 }, station: 'workbench', stationLevel: 4 },
    ],
    lootTables: [
      { id: 'fx-loot-scraps', rolls: 1, entries: [{ weight: 60, drop: { k: 'material', id: line, min: 1, max: 3 } }, { weight: 40, drop: { k: 'nothing' } }] },
      { id: 'fx-loot-node', rolls: 1, entries: [{ weight: 1, drop: { k: 'item' } }] },
      { id: 'fx-loot-twin', rolls: 1, entries: [{ weight: 1, drop: { k: 'twin' } }] },
      { id: 'fx-loot-mixed', rolls: 2, entries: [
        { weight: 40, drop: { k: 'item', rarityFloor: 1 } }, { weight: 40, drop: { k: 'table', id: 'fx-loot-scraps' } }, { weight: 20, drop: { k: 'table', id: 'fx-loot-twin' } },
      ] },
    ],
    knacks: [
      { id: 'kn-quiet-hands', name: 'Quiet Hands', desc: 'One more Knot.', tier: 1, tag: 'open', mods: [{ k: 'untiePlus', n: 1 }] },
      { id: 'kn-quick', name: 'Quick', desc: 'The first Slow skill is Steady.', tier: 2, tag: 'breakwater', mods: [{ k: 'speedUp', from: 'slow', to: 'steady', uses: 1 }] },
      { id: 'kn-cheap-splice', name: 'Well Rehearsed', desc: 'The first Splice costs less.', tier: 3, tag: 'open', mods: [{ k: 'spliceCost', minus: 1, uses: 1 }] },
    ],
    origins: [], temperaments: [], npcs: [{ id: 'npc-fx', name: 'Testy', role: 'Holds still', art: 'npc-fx' }],
    errands: [{ id: 'er-fx', name: 'A Short Errand', hours: 2, lootTableId: 'fx-loot-scraps', rolls: 5, docket: ['Done.'], sendOffLines: ['Off you go.'] }],
    banter: [], oddJobs: [], lines: { 'fray-long-one': 'Long one.' },
  };
}

function encounterDefs(): EncounterDef[] {
  const band: EncounterDef['band'] = { settledPct: [80, 100], rounds: [2, 14] };
  return [
    { id: 'fx-two-threads', level: 1, foes: ['fx-thread', 'fx-thread'], lootTableId: 'fx-loot-node', band },
    { id: 'fx-two-socks', level: 2, foes: ['fx-sock', 'fx-sock'], band },
    { id: 'fx-mixed-bag', level: 6, foes: ['fx-loop', 'fx-later', 'fx-ticker'], lootTableId: 'fx-loot-mixed', band },
    { id: 'fx-old-grudge', level: 8, foes: ['fx-grudge'], lootTableId: 'fx-loot-mixed', band },
    { id: 'fx-the-muddle', level: 8, foes: [], snarl: 'fx-muddle', lootTableId: 'fx-loot-twin', band },
  ];
}

function chapterPack(): ChapterPack {
  const story = { kind: 'story' as const };
  const pools = {
    untangle: ['fx-two-threads', 'fx-two-socks', 'fx-mixed-bag'], knotty: ['fx-old-grudge'],
    scene: ['sc-fx-one', 'sc-fx-two', 'sc-fx-three', 'sc-fx-four'], cache: ['fx-loot-mixed'], trader: ['td-fx'],
  };
  const pull = { id: 'pull-fx', ends: ['this end', 'that end'] as [string, string], beats: 3 };
  const scene = (id: Id): NonNullable<ChapterPack['scenes']>[number] => ({
    id, title: id, regionId: 'rg-fx', kind: 'short', sections: [{ id: 'main', beats: [{ k: 'line', who: 'npc-fx', text: 'Hello.' }] }],
  });
  return {
    id: 'pack-fx', contentV: 1,
    region: {
      id: 'rg-fx', name: 'The Test Flats', blurb: 'Very flat.', conditionId: 'fx-damp',
      rules: {
        weights: { untangle: 54, scene: 20, cache: 14, trader: 12 }, nodesPerRow: [2, 3], fightsPerRoute: [3, 5], noRepeat: ['scene'],
        far: { ...pools, campId: 'camp-fx' },
        fallbacks: [
          ['.S.', 'U.U', 'SU.', '.UC', '.M.', 'U.S', 'CU.', '.UU', '.F.'],
          ['.S.', '.UU', 'U.S', 'UC.', '.M.', '.SU', 'U.C', 'UU.', '.F.'],
        ],
      },
    },
    chapter: {
      id: 'ch-fx', index: 0, title: 'A Test Chapter', regionId: 'rg-fx', levels: [1, 8], snarlId: 'fx-muddle',
      expeditions: [
        { index: 0, ...story, title: 'Out and Back', level: 1, rows: 9, pools, pins: [
          { row: 0, kind: 'scene', defId: 'sc-fx-start' }, { row: 4, kind: 'camp', defId: 'camp-fx' }, { row: 8, kind: 'snarl', defId: 'fx-the-muddle', then: { kind: 'tieup', defId: 'sc-fx-end' } },
        ] },
        { index: 1, kind: 'short', title: 'Round the Corner', level: 1, rows: 5, pools, pins: [
          { row: 0, kind: 'scene', defId: 'sc-fx-start' }, { row: 3, kind: 'camp', defId: 'camp-fx' }, { row: 4, kind: 'knotty', defId: 'fx-old-grudge' },
        ] },
      ],
    },
    encounters: encounterDefs(), conditions: conditionDefs(),
    snarls: [{
      id: 'fx-muddle', name: 'The Muddle', chapterId: 'ch-fx', center: 'fx-shell', pull, art: 'sn-fx', staggerLineId: 'say-stagger', settleLineId: 'say-settle',
      phases: [
        { belowPct: 100, ai: [always('mv-fuss')], knots: { count: 2, rounds: 2, every: 4, effectId: 'mv-commotion' } },
        { belowPct: 66, ai: [{ when: { k: 'focusAtLeast', n: 2 }, use: 'mv-yawn', target: 'mostTangled' }, always('mv-fuss')], sayLineId: 'say-second',
          knots: { knots: [{ by: 'a', pick: 0 }, { by: 'b', pick: 0 }], rounds: 2, every: 4, effectId: 'mv-commotion', onEnter: true } },
        { belowPct: 33, ai: [always('mv-fuss', 'threatening')], sayLineId: 'say-third',
          knots: { count: 2, rounds: 2, every: 4, effectId: 'mv-commotion', sameRound: true } },
      ],
    }],
    scenes: ['sc-fx-start', 'sc-fx-one', 'sc-fx-two', 'sc-fx-three', 'sc-fx-four', 'sc-fx-end'].map(scene),
    camps: [{ id: 'camp-fx', regionId: 'rg-fx', vignettes: [{ id: 'vg-fx', text: 'A small fire.' }] }],
    traders: [{ id: 'td-fx', npcId: 'npc-fx', shell: 'none', greetings: ['Hello.'], stock: [{ materialId: 'spare-line', n: 3, price: 'small', limit: 2 }] }],
    lines: { 'say-stagger': 'Oh. That was holding me up.', 'say-second': 'Now I am in two minds.', 'say-third': 'Hardly anything left of me.', 'say-settle': 'Well, that is that.' },
  };
}

function build(): {
  index: ContentIndex; party: PartySnapshot; battle: BattleState; core: CorePack; chapter: ChapterPack; orders: StandingOrders; seedKey: string;
} {
  const core = corePack();
  const chapter = chapterPack();
  const index = buildIndex(core, [chapter]);
  const seedKey = 'raft-7|run:r-demo';
  const hero = (memberId: string, name: string, calling: CallingId, traits: Partial<Record<TraitId, number>>, skillIds: Id[]): HeroBuild => ({
    memberId, name, calling, traits: { brawn: 0, finesse: 0, wits: 0, heart: 0, ...traits }, skillIds, knownSkillIds: skillIds.slice(),
    temperaments: ['dry', 'warm'], origin: 'or-fx', look: { kin: 'otter', fur: 'plain', face: 'plain', ears: 'round', tail: 'plain', palette: { main: 'brown', accent: 'cream', trim: 'teal' } }, equip: {},
  });
  const builds: [string, HeroBuild][] = [
    ['a', hero('m-a', 'Alder', 'breakwater', { brawn: 2, heart: 1 }, ['fx-douse', 'fx-lean-in', 'fx-big-heave'])],
    ['b', hero('m-b', 'Birch', 'whipcord', { finesse: 2, brawn: 1 }, ['fx-twirl', 'fx-soft-word', 'fx-wring'])],
  ];
  const party: PartySnapshot = {
    level: 1, tether: 0, tuning: 'standard', buffs: [],
    heroes: builds.map(([uid, b]) => ({ uid, build: b, stats: deriveStats(b, 1, [], [], index) })),
  };
  return { index, party, battle: startBattle(index.encounter('fx-two-threads'), party, index, seedKey), core, chapter, orders: orders(), seedKey };
}

export const fixtures = /*#__PURE__*/ build();
