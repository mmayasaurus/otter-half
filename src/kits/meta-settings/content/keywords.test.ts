import { describe, expect, it } from 'vitest';
import { KEYWORDS } from './keywords';

/** Pairs that sound alike, or are one word in two English spellings: the list may hold at most one of each. */
const ONE_OF = `
sea/see pear/pair plum/plumb flour/flower tea/tee sail/sale tail/tale bear/bare deer/dear hare/hair moose/mousse
mussel/muscle muesli/mussel berry/bury wood/would knot/not night/knight stair/stare bean/been beach/beech board/bored
cellar/seller bread/bred creek/creak currant/current toad/towed oar/ore peak/peek reed/read root/route sole/soul
steak/stake thyme/time vale/veil wave/waive whale/wail yolk/yoke boulder/bolder kernel/colonel grate/great hall/haul
quay/key leek/leak mail/male main/mane maize/maze meat/meet mist/missed oat/ote pail/pale pea/pee piece/peace pie/pi
plain/plane pour/pore rain/rein ring/wring road/rode roll/role rye/wry sauce/source scent/cent seam/seem sew/sow
sun/son toe/tow weather/whether week/weak wheel/weal yew/you cymbal/symbol cereal/serial chord/cord cygnet/signet
lute/loot palette/pallet pedal/petal pedal/peddle quartz/quarts bazaar/bizarre berth/birth bough/bow brooch/broach
fir/fur gate/gait gorilla/guerrilla horse/hoarse kiln/kill lynx/links lock/loch mantle/mantel pane/pain pole/poll
reef/wreath sleigh/slay suite/sweet tern/turn vane/vein lichen/liken medal/metal medal/meddle shoe/shoo stile/style
sundae/sunday tuba/tuber chute/shoot aisle/isle morning/mourning lever/leaver mint/minute dough/doe
`.trim().split(/\s+/).map((p) => p.split('/'));

/** Words spelt differently in British and American English must not appear in either form. */
const VARIANTS = `
color colour harbor harbour flavor flavour favor favour honor honour humor humour neighbor neighbour vapor vapour
armor armour parlor parlour savory savoury vigor vigour rumor rumour gray grey center centre theater theatre meter
metre liter litre fiber fibre caliber calibre saber sabre somber sombre cozy cosy pajamas pyjamas plow plough mold
mould tire tyre curb kerb check cheque jewelry jewellery donut doughnut omelet omelette yogurt yoghurt ax axe catalog
catalogue draft draught program programme mustache moustache licorice liquorice chili chilli lasagna lasagne ocher
ochre mollusk mollusc aluminum aluminium artifact artefact woolen woollen skeptic sceptic disk disc racket racquet
`.trim().split(/\s+/);

/** Everyday-sounding words that are somebody's brand. Words long since free for everyone (zipper) are fine. */
const TRADE_NAMES = `
frisbee jacuzzi thermos velcro kleenex lego sharpie popsicle hoover biro crayola jello segway tupperware styrofoam
teflon lycra jeep vespa tannoy bobcat stetson pogo
`.trim().split(/\s+/);

describe('Raft-key word list', () => {
  it('has exactly 1,024 unique words of 3 to 7 letters a-z, sorted', () => {
    expect(KEYWORDS).toHaveLength(1024);
    expect(new Set(KEYWORDS).size).toBe(1024);
    expect(KEYWORDS.filter((w) => !/^[a-z]{3,7}$/.test(w))).toEqual([]);
    expect([...KEYWORDS].sort()).toEqual([...KEYWORDS]);
    expect(Object.isFrozen(KEYWORDS)).toBe(true);
  });

  it('holds no trade names', () => {
    expect(TRADE_NAMES.filter((w) => KEYWORDS.includes(w))).toEqual([]);
  });

  it('is unique in the first four letters', () => {
    const seen = new Map<string, string>();
    const clashes: string[] = [];
    for (const w of KEYWORDS) {
      const k = w.slice(0, 4);
      if (seen.has(k)) clashes.push(`${seen.get(k)}/${w}`);
      seen.set(k, w);
    }
    expect(clashes).toEqual([]);
  });

  it('holds no plural of another word', () => {
    const set = new Set(KEYWORDS);
    const plurals = KEYWORDS.filter((w) => set.has(`${w}s`) || set.has(`${w}es`) || (w.endsWith('y') && set.has(`${w.slice(0, -1)}ies`)));
    expect(plurals).toEqual([]);
  });

  it('holds no two words that sound alike and no regional spellings', () => {
    const set = new Set(KEYWORDS);
    expect(ONE_OF.filter(([a, b]) => set.has(a) && set.has(b))).toEqual([]);
    expect(VARIANTS.filter((w) => set.has(w))).toEqual([]);
  });
});
