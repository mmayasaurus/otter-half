import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { loadTestDictionary } from './testing';

// The real word lists are large; a busy machine needs more than the default five seconds.
vi.setConfig({ testTimeout: 60_000 });

// The hygiene rules, written out a second time on purpose: this test does not trust scripts/lint-lists.mjs.
const HERE = path.dirname(fileURLToPath(import.meta.url));
const NAMES = ['common-4', 'common-5', 'common-6', 'common-7', 'common-8', 'familiar', 'deny', 'extra', 'quiet', 'dict-5', 'dict-core', 'dict-long'];
const raw = Object.fromEntries(NAMES.map((name) => [name, fs.readFileSync(path.join(HERE, 'data', `${name}.txt`), 'utf8')]));
const list = (name: string): string[] => raw[name].split('\n').slice(0, -1);
const core = new Set(list('dict-core'));
const LENGTHS = [4, 5, 6, 7, 8];
const common = new Set(LENGTHS.flatMap((n) => list(`common-${n}`)));
const familiar = new Set(list('familiar'));
const deny = new Set(list('deny'));
const extra = new Set(list('extra'));
const quiet = new Set(list('quiet'));
const both = (a: ReadonlySet<string>, b: ReadonlySet<string>): string[] => [...a].filter((word) => b.has(word));

/** Everyday words that were once celebrated as rare, or easily could be. None of them may ever be a deep find. */
const ORDINARY = `
  ablaze acclaim aching acoustic adapter advert airbag airbase ally anchovy appoint arable armband ashamed
  ashtray asphalt awning babysit bachelor backside bagel bailiff banish banister barman bedside bellow bereft
  bestow bewilder bidder biker biopsy biplane birdie blemish bluster bodily boiler bolster bolt bored boredom
  botanic bowler boyish braise breakup bridle brunette buffalo bunker canteen caring carver caterer censor
  chipped chisel chorizo clothes clutch confront corridor cowboy crooked curling cursed cycling dawdle dazed
  debtor defrost dental derelict deserted dictator dishes disloyal downfall duster earwig eating emigrate
  enthuse falcon fearless fencing fender fireman fondness fracture galoshes gammon gangster gasoline giggle
  graphite grocer gruesome haunted hectic hedge homeless housing hurtful immoral implore impolite infamous
  inhabit inscribe invasion irritate lavatory legging leotard lettuce limping lingerie linoleum loan longing
  loudly lovebird luggage luncheon lyrics manure married martial master maternal maverick meatball melting
  midwife migraine mistress mocking monopoly mournful mourning mumble mutton mythical nagging nutmeg occupant
  offend ominous opossum oppress outbreak outcast outdoors outrage outskirt overseas overturn pacifier packet
  painter pajamas pastime pathetic patron payroll peasant peddler peerless pendulum petunia phonics physics
  pier pigsty placard plier plywood poignant politics pompous poverty predator premiere printer prodigy
  profess prolong prophet prosper protrude psychic puncture pungent quarrel quarters raging raider railing
  rapidly redhead refugee rejoice remorse reptile revenge ringlet robbery rodent roughly rubbish sabotage
  saliva savings scandal scowl screech scuffle sculptor seaman seasick secateur seclude seminar senate servant
  sewing shaving shocking shopper shredder sinister skillful skirmish slander sledging slimy slither smother
  sneakers snicker sniffle snobbish snooker soundly spinner spiteful spyglass squabble squalid squander
  stagger stairway stammer stampede steeple sterile stingray stirrup stomach stowaway stranded stretch
  stroller strongly studious stuffing subside suction sundown supplier sweaty swindle swollen sycamore
  syndrome syringe tailgate tantrum tarnish tattered taxation teenager teller terrify testify threaten thrifty
  throttle thunder tightly titanic tobacco toddler tonsil towards township tragedy traitor trapdoor tropics
  trouser trousers trustee tsunami tuition tumbler tuna turnip umbrella umpire unicycle uranium vagabond
  vendetta vicious villager vulture wakeful warlock warning wayward whiplash wicked widower wingspan wishbone
  wrestler
`.trim().split(/\s+/);

describe('every file', () => {
  it.each(NAMES)('%s is lowercase a-z, sorted, unique and newline-terminated', (name) => {
    expect(raw[name]).toMatch(/^(?:[a-z]+\n)+$/);
    const words = list(name);
    expect(words.filter((word, i) => i > 0 && !(words[i - 1] < word))).toEqual([]);
  });
});

describe('the answer lists', () => {
  it.each(LENGTHS)('common-%i holds dictionary words of that length', (n) => {
    expect(list(`common-${n}`).filter((word) => word.length !== n || !core.has(word))).toEqual([]);
  });
  it('reach their floors', () => {
    const floors = { 4: 500, 5: 1200, 6: 1200, 7: 900, 8: 600 };
    for (const [n, floor] of Object.entries(floors)) expect(list(`common-${n}`).length, `common-${n}`).toBeGreaterThanOrEqual(floor);
  });
  it('hold no plural next to its singular', () => {
    const plurals = [...common].filter((word) => {
      if (!word.endsWith('s') || word.endsWith('ss')) return false;
      if (common.has(word.slice(0, -1))) return true;
      if (/(s|x|z|ch|sh)es$/.test(word) && common.has(word.slice(0, -2))) return true;
      return word.endsWith('ies') && common.has(`${word.slice(0, -3)}y`);
    });
    expect(plurals).toEqual([]);
  });
  it.each(LENGTHS)('at most 4%% of common-%i ends in a single s', (n) => {
    const words = list(`common-${n}`);
    expect(words.filter((word) => /s$/.test(word) && !/(ss|us|is)$/.test(word)).length / words.length).toBeLessThanOrEqual(0.04);
  });
  it('hold no word with a US/UK twin', () => {
    const twins = `color colour favor favour honor honour humor humour labor labour gray grey center centre theater theatre
      meter metre fiber fibre realize realise organize organise traveled travelled jewelry defense defence license licence
      disk disc glamour glamor epilogue epilog prologue prolog practice practise install instal barbecue barbeque`.split(/\s+/);
    expect(twins.filter((word) => common.has(word))).toEqual([]);
    for (const word of twins.filter((w) => !w.startsWith('travel'))) expect(familiar.has(word), word).toBe(true);
  });
  it('leave out the calibration words', () => {
    for (const word of ['sposh', 'zoaea', 'steil', 'krang', 'abaci', 'cwtch', 'syzygy']) expect(common.has(word), word).toBe(false);
  });
  it('have at least 250 full blooms: seven different letters, no s', () => {
    const blooms = list('common-7').filter((word) => new Set(word).size === 7 && !word.includes('s'));
    expect(blooms.length).toBeGreaterThanOrEqual(250);
    for (const word of ['blanket', 'journey', 'thimble', 'kitchen', 'picture']) expect(blooms, word).toContain(word);
  });
});

describe('the familiar list', () => {
  it('holds dictionary words of 3 to 8 letters', () => {
    expect([...familiar].filter((word) => word.length < 3 || word.length > 8 || !core.has(word))).toEqual([]);
  });
  it('reaches its floors', () => {
    const count = (min: number, max: number): number => [...familiar].filter((w) => w.length >= min && w.length <= max).length;
    expect(count(3, 3)).toBeGreaterThanOrEqual(350);
    expect(count(4, 4)).toBeGreaterThanOrEqual(600);
    expect(count(5, 5)).toBeGreaterThanOrEqual(600);
    expect(count(6, 8)).toBeGreaterThanOrEqual(300);
  });
  it('knows plain speech', () => {
    const plain = 'the and you why who their which would could went came feet mice teeth pants jeans news okay yeah wow oops yum ugly toilet';
    expect(plain.split(' ').filter((word) => !familiar.has(word) && !common.has(word))).toEqual([]);
  });
});

describe('deep finds', () => {
  const dict = loadTestDictionary('core');
  it('are never ordinary words', () => {
    expect(ORDINARY.length).toBeGreaterThanOrEqual(300);
    expect(ORDINARY.filter((word) => !dict.has(word) || dict.isDeepFind(word))).toEqual([]);
  });
  it('are never slurs or harsh illness words, and the app never offers them', () => {
    const harsh = `japs limey goy goyim jew abo munt kanaka sheeny hebe gippy kafir taig boche mong mick papist cholo shvartze minge poove
      anorexic bulimic miscarry melanoma lymphoma polio`.split(/\s+/);
    expect(harsh.filter((word) => !dict.isDenied(word) || dict.isDeepFind(word) || !dict.has(word))).toEqual([]);
    const forms = 'goys jews abos munts kanakas sheenies hebes kafirs japs boches mongs micks papists murders killings'.split(' ');
    expect(forms.filter((word) => !dict.has(word) || !dict.isDeniedForm(word) || dict.isDeepFind(word))).toEqual([]);
    const unkind = 'gringo gaijin welsher bushman jerry hun feeb bint lunatic idiotic midget'.split(' ');
    expect(unkind.filter((word) => !dict.has(word) || dict.isFamiliar(word) || dict.isDeepFind(word))).toEqual([]);
  });
  it('are still worth finding', () => {
    for (const word of ['sposh', 'syzygy', 'zoaea', 'cwtch']) expect(dict.isDeepFind(word), word).toBe(true);
  });
  it('leave out words the source list lacks and we add by hand', () => {
    for (const word of ['undress', 'escort', 'snatch']) expect([dict.has(word), dict.isDeepFind(word)], word).toEqual([true, false]);
  });
});

describe('the lists together', () => {
  it('do not overlap', () => {
    expect(both(common, deny)).toEqual([]);
    expect(both(familiar, deny)).toEqual([]);
    expect(both(common, familiar)).toEqual([]);
    expect(both(extra, deny)).toEqual([]);
    expect(both(extra, common)).toEqual([]);
    expect(both(extra, familiar)).toEqual([]);
    for (const other of [common, familiar, deny, extra]) expect(both(quiet, other)).toEqual([]);
  });
  it('neither expect nor celebrate names and unkind words, but let them be played', () => {
    const dict = loadTestDictionary('core');
    expect(quiet.size).toBeGreaterThanOrEqual(40);
    for (const word of quiet) expect([dict.tierOf(word), dict.isDeepFind(word)], word).toEqual(['all', false]);
    for (const word of ['googled', 'dorkier', 'idiots']) expect(dict.isDeepFind(word), word).toBe(false);
  });
  it('have the agreed sizes', () => {
    expect(deny.size).toBeGreaterThanOrEqual(150);
    expect(deny.size).toBeLessThanOrEqual(400);
    expect([...deny].filter((word) => word.length < 3 || word.length > 8)).toEqual([]);
    expect(extra.size).toBeGreaterThanOrEqual(40);
    expect(extra.size).toBeLessThanOrEqual(120);
    expect(core.has('yeet')).toBe(false);
  });
  it('hold the anchors in the right places', () => {
    const dict = loadTestDictionary('core');
    expect(['otter', 'tide', 'blanket'].map((word) => dict.tierOf(word))).toEqual(['common', 'common', 'common']);
    expect(['the', 'went'].map((word) => dict.tierOf(word))).toEqual(['familiar', 'familiar']);
    expect([dict.inBase('sposh'), dict.isFamiliar('sposh'), dict.isDeepFind('sposh')]).toEqual([true, false, true]);
    expect(dict.isDeepFind('sikas')).toBe(false);
  });
});
