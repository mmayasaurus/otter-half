import type { CallingDef, CallingId, Id, MarkId, Order, StandingOrders, TraitId } from '@/kits/rpg-engine';

type Two<T> = [T, T];
interface Row {
  id: CallingId; name: string; blurb: string; pct: [poise: number, power: number, ward: number];
  traits: Two<TraitId>; applies: Two<MarkId>; cashes: Two<MarkId>; protect: Id; priority: Id[]; paths: CallingDef['paths'];
  orders: [first: Order[], later: Order[]]; voice: [string, string, string];
}

const sets = ([first, later]: [Order[], Order[]]): { from: number; orders: StandingOrders }[] => [
  { from: 1, orders: { stance: 'steady', rules: first } },
  { from: 3, orders: { stance: 'steady', rules: later } },
];
const o = (when: Order['when'], use: Id, target: Order['target']): Order => ({ when, use, target });
const has = (mark: MarkId): Order['when'] => ({ k: 'foeHasMark', mark });
const always: Order['when'] = { k: 'always' };

const calling = (r: Row): CallingDef => ({
  id: r.id, name: r.name, blurb: r.blurb,
  mods: { poisePct: r.pct[0], powerPct: r.pct[1], wardPct: r.pct[2] },
  keyTrait: r.traits[0], secondTrait: r.traits[1], traitPct: 2,
  applies: r.applies, cashes: r.cashes, protectSkillId: r.protect,
  pathIds: [r.paths[0]!.id, r.paths[1]!.id], paths: r.paths,
  spliceOpenId: `sp-${r.id}-open`, spliceFinishId: `sp-${r.id}-finish`,
  loadoutPriority: r.priority, defaultOrders: sets(r.orders), crest: `crest-${r.id}`, voice: r.voice,
});

export const callings: CallingDef[] = [
  calling({
    id: 'breakwater', name: 'Breakwater', blurb: 'Stands where the trouble is headed, so your partner does not have to.',
    pct: [115, 90, 115], traits: ['brawn', 'heart'], applies: ['soaked', 'listening'], cashes: ['dizzy', 'warmed'], protect: 'bw-stand-between',
    priority: ['bw-slosh', 'bw-shoulder-the-swell', 'bw-hear-me-out', 'bw-stand-between', 'bw-spring-tide', 'bw-harbor-wall', 'bw-ebb',
      'bw-warm-welcome', 'bw-hold-the-line', 'bw-undertow', 'bw-safe-harbor', 'bw-rising-water'],
    paths: [
      { id: 'bulwark', name: 'Bulwark', blurb: 'Takes the front, so your partner can take their time.' },
      { id: 'undertow', name: 'Undertow', blurb: 'Slows everything down until your partner is ready for it.' },
    ],
    orders: [
      [o(has('dizzy'), 'bw-shoulder-the-swell', 'mostTangled'), o(has('warmed'), 'bw-shoulder-the-swell', 'mostTangled'), o(always, 'bw-slosh', 'leastTangled')],
      [o({ k: 'partnerPoiseBelow', pct: 40 }, 'bw-stand-between', 'partner'), o(has('dizzy'), 'bw-shoulder-the-swell', 'mostTangled'), o(always, 'bw-slosh', 'leastTangled')],
    ],
    voice: ['level', 'unhurried', 'kind'],
  }),
  calling({
    id: 'whipcord', name: 'Whipcord', blurb: 'Finds the loose end first and hands your partner the easy part.',
    pct: [90, 115, 90], traits: ['finesse', 'brawn'], applies: ['dizzy', 'listening'], cashes: ['soaked', 'lit'], protect: 'wc-sidestep',
    priority: ['wc-crack-the-line', 'wc-wring-out', 'wc-a-quiet-word', 'wc-whip-finish', 'wc-sidestep', 'wc-quick-hitch', 'wc-trim-the-wick',
      'wc-figure-eight', 'wc-thread-the-needle', 'wc-clear-the-throat', 'wc-small-tugs', 'wc-round-of-applause'],
    paths: [
      { id: 'fine-work', name: 'Fine Work', blurb: 'Many small pulls, so your partner gets the one that counts.' },
      { id: 'loud-and-clear', name: 'Loud and Clear', blurb: 'Gets the whole beach to listen, then lets your partner speak.' },
    ],
    orders: [
      [o(has('soaked'), 'wc-wring-out', 'mostTangled'), o(has('lit'), 'wc-wring-out', 'mostTangled'), o(always, 'wc-crack-the-line', 'leastTangled')],
      [o({ k: 'selfPoiseBelow', pct: 35 }, 'wc-sidestep', 'self'), o(has('soaked'), 'wc-wring-out', 'mostTangled'), o(always, 'wc-crack-the-line', 'leastTangled')],
    ],
    voice: ['quick', 'dry', 'exact'],
  }),
  calling({
    id: 'weatherhand', name: 'Weatherhand', blurb: 'Brings whatever weather your partner was hoping for.',
    pct: [95, 110, 95], traits: ['wits', 'heart'], applies: ['soaked', 'warmed'], cashes: ['dizzy', 'snagged'], protect: 'wh-sea-mist',
    priority: ['wh-passing-shower', 'wh-gust', 'wh-patch-of-sun', 'wh-sea-mist', 'wh-change-in-the-weather', 'wh-sun-shower', 'wh-shake-loose',
      'wh-tailwind', 'wh-lull', 'wh-cloudburst', 'wh-halcyon-day', 'wh-thunderhead'],
    paths: [
      { id: 'fair-weather', name: 'Fair Weather', blurb: 'Calm air and soft light for the two of you to work in.' },
      { id: 'heavy-weather', name: 'Heavy Weather', blurb: 'A great deal of rain, all of it where your partner wants it.' },
    ],
    orders: [
      [o(has('dizzy'), 'wh-gust', 'mostTangled'), o(has('snagged'), 'wh-gust', 'mostTangled'), o(always, 'wh-passing-shower', 'leastTangled')],
      [o({ k: 'partnerPoiseBelow', pct: 40 }, 'wh-sea-mist', 'partner'), o(has('snagged'), 'wh-gust', 'mostTangled'), o(always, 'wh-passing-shower', 'leastTangled')],
    ],
    voice: ['airy', 'observant', 'amused'],
  }),
  calling({
    id: 'kelpwright', name: 'Kelpwright', blurb: 'Brews what the two of you will need in 3 rounds, and is usually right.',
    pct: [105, 95, 105], traits: ['heart', 'wits'], applies: ['snagged', 'warmed'], cashes: ['listening', 'lit'], protect: 'kw-slow-brew',
    priority: ['kw-kelp-wrap', 'kw-good-advice', 'kw-hot-compress', 'kw-slow-brew', 'kw-house-special', 'kw-clear-tonic', 'kw-bottle-the-light',
      'kw-mulled-kelp', 'kw-second-helping', 'kw-sharp-pickle', 'kw-long-simmer', 'kw-vintage-batch'],
    paths: [
      { id: 'apothecary', name: 'Apothecary', blurb: 'Keeps your partner upright, fed and faintly minty.' },
      { id: 'fermenter', name: 'Fermenter', blurb: 'Strong jars that leave everything ready for your partner.' },
    ],
    orders: [
      [o(has('listening'), 'kw-good-advice', 'mostTangled'), o(has('lit'), 'kw-good-advice', 'mostTangled'), o(always, 'kw-kelp-wrap', 'leastTangled')],
      [o({ k: 'partnerPoiseBelow', pct: 50 }, 'kw-slow-brew', 'partner'), o(has('listening'), 'kw-good-advice', 'mostTangled'), o(always, 'kw-kelp-wrap', 'leastTangled')],
    ],
    voice: ['homely', 'patient', 'certain'],
  }),
  calling({
    id: 'lightkeeper', name: 'Lightkeeper', blurb: 'Keeps a lamp on your partner and a song going for both of you.',
    pct: [100, 100, 100], traits: ['heart', 'finesse'], applies: ['lit', 'dizzy'], cashes: ['soaked', 'snagged'], protect: 'lk-steadying-song',
    priority: ['lk-shine-a-light', 'lk-dry-spell', 'lk-dazzle', 'lk-steadying-song', 'lk-first-light', 'lk-unhook', 'lk-keep-the-lamp',
      'lk-lighthouse-sweep', 'lk-call-and-response', 'lk-signal-flare', 'lk-full-chorus', 'lk-noon'],
    paths: [
      { id: 'choirmaster', name: 'Choirmaster', blurb: 'Starts the song that gets your partner a second wind.' },
      { id: 'beacon', name: 'Beacon', blurb: 'Lights everything up, so your partner can pick the spot.' },
    ],
    orders: [
      [o(has('soaked'), 'lk-dry-spell', 'mostTangled'), o(has('snagged'), 'lk-dry-spell', 'mostTangled'), o(always, 'lk-shine-a-light', 'leastTangled')],
      [o({ k: 'partnerPoiseBelow', pct: 50 }, 'lk-steadying-song', 'partner'), o(has('soaked'), 'lk-dry-spell', 'mostTangled'), o(always, 'lk-shine-a-light', 'leastTangled')],
    ],
    voice: ['warm', 'clear', 'gently formal'],
  }),
  calling({
    id: 'rigger', name: 'Rigger', blurb: 'Builds a small machine to take the blame.',
    pct: [95, 105, 100], traits: ['wits', 'finesse'], applies: ['snagged', 'lit'], cashes: ['listening', 'warmed'], protect: 'rg-decoy-duck',
    priority: ['rg-tripline', 'rg-spring-the-trap', 'rg-tin-lantern', 'rg-decoy-duck', 'rg-whole-contraption', 'rg-spare-pulley', 'rg-pressure-valve',
      'rg-net-launcher', 'rg-wind-up-helper', 'rg-bait-and-wait', 'rg-chain-reaction', 'rg-counterweight'],
    paths: [
      { id: 'tinkerer', name: 'Tinkerer', blurb: 'Small helpers that keep working while your partner rests.' },
      { id: 'trapper', name: 'Trapper', blurb: 'Sets it up early, so your partner only has to nudge it.' },
    ],
    orders: [
      [o(has('listening'), 'rg-spring-the-trap', 'mostTangled'), o(has('warmed'), 'rg-spring-the-trap', 'mostTangled'), o(always, 'rg-tripline', 'leastTangled')],
      [o({ k: 'selfPoiseBelow', pct: 40 }, 'rg-decoy-duck', 'self'), o(has('warmed'), 'rg-spring-the-trap', 'mostTangled'), o(always, 'rg-tripline', 'leastTangled')],
    ],
    voice: ['cheerful', 'technical', 'slightly singed'],
  }),
];

export const basicNames: Record<CallingId, string> = {
  breakwater: 'Shove Off', whipcord: 'Flick', weatherhand: 'Breeze', kelpwright: 'Dab', lightkeeper: 'Glint', rigger: 'Tinker',
};
