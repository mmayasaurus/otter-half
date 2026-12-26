import type { CallingId, Id, MarkId } from '@/kits/rpg-engine';

/** `x a b` becomes `['x-a', 'x-b']`: keeps the eager entry small without losing the literal types. */
type Split<S extends string> = S extends `${infer H} ${infer T}` ? [H, ...Split<T>] : [S];
type Prefixed<P extends string, L extends readonly string[]> = { [K in keyof L]: `${P}${L[K]}` };
const w = <S extends string>(s: S): Split<S> => s.split(' ') as Split<S>;
const pre = <P extends string, S extends string>(p: P, s: S): Prefixed<P, Split<S>> =>
  s.split(' ').map((x) => p + x) as unknown as Prefixed<P, Split<S>>;

const family = w('ravels left-behinds murmurs squalls clingers dawdles reruns tin-things');
/** The six Callings in display order. The helpers sort a pair by it. */
export const CALLINGS = w('breakwater whipcord weatherhand kelpwright lightkeeper rigger');

/** The 32 core Loose Ends, family by family, tier 1 to tier 4 inside each. */
const LOOSE_ENDS = [
  ...pre('le-', 'stray-thread kink plot-twist granny-knot'),
  ...pre('le-', 'odd-sock lone-mitten key-to-nothing umbrella-in-june'),
  ...pre('le-', 'hearsay half-truth tall-tale fish-story'),
  ...pre('le-', 'sulk huff cold-snap tantrum'),
  ...pre('le-', 'limpet old-habit hanger-on grudge'),
  ...pre('le-', 'later not-now snooze someday'),
  ...pre('le-', 'encore same-old broken-record told-you-so'),
  ...pre('le-', 'wind-up-worry alarm-cluck overthinker kettle-left-on'),
] as const;

/**
 * Every id the core pack defines, eager, so chapter packs can name core content without loading it.
 * The order is the display order. `validateAll` (rule `id.core-ids`) keeps it equal to the data.
 * Marked pure, so a build that never reads this list does not carry it (3 KB). Inside this kit's shipped code use the two
 * small lists above instead: one use of `CORE_IDS` there would put all of it into everybody's bundle.
 */
export const CORE_IDS = /*#__PURE__*/ (() => ({
  callings: CALLINGS satisfies readonly CallingId[],
  marks: w('soaked warmed snagged dizzy listening lit') satisfies readonly MarkId[],
  skills: [
    ...pre('bw-', 'slosh hear-me-out shoulder-the-swell stand-between warm-welcome ebb harbor-wall spring-tide hold-the-line safe-harbor undertow rising-water'),
    ...pre('wc-', 'crack-the-line a-quiet-word wring-out sidestep trim-the-wick figure-eight quick-hitch whip-finish thread-the-needle small-tugs clear-the-throat round-of-applause'),
    ...pre('wh-', 'passing-shower patch-of-sun gust sea-mist shake-loose sun-shower tailwind change-in-the-weather lull halcyon-day cloudburst thunderhead'),
    ...pre('kw-', 'kelp-wrap hot-compress good-advice slow-brew bottle-the-light mulled-kelp clear-tonic house-special second-helping long-simmer sharp-pickle vintage-batch'),
    ...pre('lk-', 'shine-a-light dazzle dry-spell steadying-song unhook lighthouse-sweep keep-the-lamp first-light call-and-response full-chorus signal-flare noon'),
    ...pre('rg-', 'tripline tin-lantern spring-the-trap decoy-duck pressure-valve net-launcher spare-pulley whole-contraption wind-up-helper chain-reaction bait-and-wait counterweight'),
  ] as const,
  actions: w('basic guard rally'),
  spliceHalves: pre('sp-', 'breakwater-open breakwater-finish whipcord-open whipcord-finish weatherhand-open weatherhand-finish kelpwright-open kelpwright-finish lightkeeper-open lightkeeper-finish rigger-open rigger-finish'),
  statuses: w('braced misted sidestep sipping long-simmer tailwind heartened helper becalmed in-a-loop off-balance second-guessing clung drowsy'),
  weathers: w('drizzle gusts chill downpour'),
  families: family,
  looseEnds: LOOSE_ENDS,
  moves: pre('mv-', 'fuss flap curl-up tie-in-a-loop pull-tight underfoot scurry repeat-it-wrong whisper turn-the-weather pelt latch-on squeeze put-it-off yawn same-again rehash tick commotion'),
  keeps: pre('keep-', 'good-length claim-ticket true-word fair-weather sturdy-patch now-stamp fresh-idea spare-part'),
  materials: w('spare-line tumbled-glass weathered-plank ember-salt claim-ticket fresh-idea spare-part kelp-frond sea-fennel salt-plum reed-sugar kettle-moss dune-potato harbor-bean bell-onion tide-lemon fog-mushroom lantern-squash pepper-dulse true-word fair-weather-token sturdy-patch now-stamp pv-crackers pv-toffee pv-calm-tea pv-fizz pv-second-wind'),
  buffs: w('straight-story fair-weather patched stamped-now warm-supper scouted meal-hearty meal-steady meal-cheerful meal-bright meal-sharp meal-ready snack-crackers snack-toffee brew-calm brew-fizz brew-second-wind'),
  stations: w('workbench galley chart-table glasshouse bunkroom hearth'),
  items: [
    ...pre('it-', 'second-best-oar lucky-bailer bent-boat-hook borrowed-line good-barrel-lid retired-windsock ladle-with-a-past tall-lantern-pole double-block oar-for-best oar-for-two lantern-unlit needle thread sharpener'),
    ...pre('it-', 'reasonable-scarf mostly-dry-oilskin hat-with-opinions eleven-pocket-apron sensible-vest gansey-one-mistake most-weathers-cloak unreasonable-scarf good-standing-slicker second-row-cloak fine-work-gansey brim-for-two mended-apron left-glove right-glove'),
    ...pre('it-', 'spare-button nice-stone working-whistle nice-door-bell honest-compass stayed-on-peg committee-pin indoor-compass matched-pendant flint cup saucer hook eye silent-bell'),
    ...pre('it-', 'ticket-punch pocket-tide-table chipped-tea-tin rubber-stamp good-pebble old-work-badge kindness-receipt jar-of-evening mostly-ticked-list ticket-for-later festival-jar outbound-half return-half pencil-stub clapper'),
  ] as const,
  traits: pre('tr-', 'slow-to-dry holds-the-heat good-barbs still-spinning has-their-ear long-wick wrung-out toasty clean-release steadying-hand point-taken bright-idea early-riser well-padded good-company sturdy-sitter shared-umbrella second-wind quick-hands patient knot-sense lends-a-paw strong-back light-touch level-head warm-manner'),
  twins: pre('tw-', 'lantern-flint ferry-ticket gloves needle-thread cup-saucer hook-eye pencil-sharpener bell-clapper'),
  knacks: [
    ...pre('kn-1-', 'one-wall quick-study weather-permitting packed-lunch second-verse spare-decoy shared-knots good-sleepers early-ferry second-opinion'),
    ...pre('kn-2-', 'broad-shoulders hold-that-thought following-wind sit-and-sip light-left-on parts-drawer one-more-paw knot-committee patient-pair good-neighbors'),
    ...pre('kn-3-', 'whole-harbor perfect-timing own-weather deep-cupboard full-harmony safety-catch well-rehearsed big-finish both-oars-in old-hands'),
  ] as const,
  origins: w('deckhand clerk stallholder sorter gleaner second-career'),
  temperaments: w('steady curious bold gentle wry fussy dreamy sunny'),
  recipes: pre('rc-', 'plus-1 plus-2 plus-3 plus-4 plus-5 good-barrel-lid borrowed-line eleven-pocket-apron sensible-vest nice-door-bell working-whistle jar-of-evening kindness-receipt oar-for-two mended-apron matched-pendant festival-jar'),
  lootTables: [
    ...pre('loot-', 'ravels-low ravels-high left-behinds-low left-behinds-high murmurs-low murmurs-high squalls-low squalls-high clingers-low clingers-high dawdles-low dawdles-high reruns-low reruns-high tin-things-low tin-things-high'),
    ...pre('loot-', 'untangle knotty cache snarl twin mats-mixed mats-fine errand-2h errand-4h errand-8h odd-job sandbar'),
  ] as const,
  errands: pre('errand-', 'check-the-lines borrow-sugar unload-the-ferry low-water-walk long-way-round night-watch'),
  oddJobs: [
    ...pre('job-', 'three-of-anything return-one-sock loose-thread hear-it-out cloud-watching gently-does-it now-is-fine something-new off-the-heat five-of-anything tidy-as-you-go wring-things-out mind-the-knots four-knots one-good-splice biscuit-audit second-cup small-kindness leave-word stretch-your-legs two-errands sharpen-up made-by-paw read-the-room neatly-done open-the-box window-shopping gone-fishing pot-on seconds-please'),
    ...pre('job-', 'sign-here-and-here proof-of-splice two-mugs trade-parcels after-you nod-in-time two-waymarks a-knot-each a-story-each both-benches two-lines-out knotty-paperwork'),
  ] as const,
  npcs: w('marigold-bilge dabble fray barnaby-crank oona-tack sorrel-quay postmaster-hawser bosun-thistle hale-oarlock hartley-splice'),
  speakers: w('narrator hero-a hero-b both kettle'),
  banter: pre('banter-', 'settled regroup level-up quiet-night'),
}) as const)();

export type SkillId = (typeof CORE_IDS.skills)[number];
export type StatusId = (typeof CORE_IDS.statuses)[number];
export type FamilyId = (typeof CORE_IDS.families)[number];
export type LooseEndId = (typeof CORE_IDS.looseEnds)[number];
export type MoveId = (typeof CORE_IDS.moves)[number];
export type MaterialId = (typeof CORE_IDS.materials)[number];
export type LootTableId = (typeof CORE_IDS.lootTables)[number];
export type NpcId = (typeof CORE_IDS.npcs)[number];
export type TemperamentId = (typeof CORE_IDS.temperaments)[number];
export type ChapterId = 'ch0' | 'ch1' | 'ch2' | 'ch3' | 'ch4' | 'ch5' | 'ch6' | 'ch7' | 'ch8' | 'ch9';

/** Flags computed by rpg-save and rpg-story. Content reads them and never writes them. */
export const SYSTEM_FLAG = /^sys-[a-z0-9-]+$/;
/** The length the text lint assumes for each hero name. */
export const HERO_NAME_MAX = 12;

/** Tier of a core Loose End, from its place in the list; undefined for anything else. */
export function coreTier(id: string): 1 | 2 | 3 | 4 | undefined {
  const i = (LOOSE_ENDS as readonly string[]).indexOf(id);
  return i < 0 ? undefined : (((i % 4) + 1) as 1 | 2 | 3 | 4);
}

export type LineMoment = 'cash' | 'rally' | 'sit' | 'settled';
/** Ids of the battle lines a hero may say at a moment, both Temperaments' together. Read the text with `index.line(id)`. */
export function battleLineIds(moment: LineMoment, temperaments: readonly [Id, Id]): Id[] {
  return temperaments.flatMap((t) => [`say-${moment}-${t}-1`, `say-${moment}-${t}-2`]);
}
