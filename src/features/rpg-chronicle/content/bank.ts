// Dabble's lines, one sentence per thing that happened (spec 4.2, 6.2).
//
// A line that has shipped is never edited and never deleted: old pages would change under their readers. A new line gets
// `since` = its release time (epoch ms), a retired one `until`. `frozen.test.ts` holds everybody to that.
import type { Id } from '@/kits/rpg-engine';
import type { Facts } from '../logic/facts';

export interface Variant {
  /** Unique in the whole bank, and part of the choice: never change it. */
  id: string;
  text: string;
  needs?: readonly (keyof Facts)[];
  when?: (f: Facts) => boolean;
  since?: number;
  until?: number;
}
export interface KindLines { one: readonly Variant[]; many?: readonly Variant[] }

const v = (id: string, text: string, more: Omit<Variant, 'id' | 'text'> = {}): Variant => ({ id, text, ...more });
const both = (f: Facts): boolean => f.by === 'both';
const withFray = (f: Facts): boolean => f.fray && f.by !== 'both' && f.by !== 'fray';

export const BANK: Readonly<Record<Id, KindLines>> = {
  'run.untangle': {
    one: [
      v('ut1', '{who} settled {thing} in {rounds|one round|# rounds}. I had it down as {miscount}, but I was also counting the kettle.', { needs: ['rounds'] }),
      v('ut2', '{who} took one end of {thing} and Fray took the other. Fray has asked for a medal, or string.', { when: withFray }),
      v('ut3', "{thing}, all settled. I wrote 'easily', then looked at my notes, and crossed out 'easily'."),
      v('ut4', '{who} settled {thing}. I was going to help, but I had already sat down.'),
      v('ut5', '{thing} came loose in the end. I cheered too early, so I cheered twice.'),
      v('ut6', 'I drew {thing} before {who} settled it. The drawing is the wrong way up. The settling was not.'),
      v('ut7', '{who} settled {thing} with a {splice}. I spelled it three ways, and one of the three is right.', { needs: ['splice'] }),
      v('ut8', 'Four paws, one tangle, no arguments. That was {thing}. I counted five paws, but one was mine.', { when: both }),
      v('ut9', "{who} asked {thing} nicely, and then firmly, and that settled it. I wrote 'nicely' twice."),
      v('ut10', '{thing} took {rounds|one round|# rounds}. My tally says {miscount}. My tally was resting on a biscuit.', { needs: ['rounds'] }),
    ],
    many: [
      v('um1', '{n} small tangles, all settled. I drew each one. Any likeness is down to my drawing.'),
      v('um2', '{n} small tangles, settled one at a time. I tried to count all of it at once and fell over.'),
      v('um3', 'That makes {n} small tangles settled. I had one more on my list, but it was my scarf.'),
      v('um4', '{n} small tangles are now {n} tidy bits of string. I keep the string in a jar. The jar has a knot in it.'),
      v('um5', 'The tally says {n} small tangles, all settled. I pressed so hard that the table says it too.'),
    ],
  },
  'run.scene': {
    one: [
      v('sc1', 'Something was decided at {thing}. I wrote down every word and then sat on the page.'),
      v('sc2', "'{pick}' was the answer. I underlined it. I also underlined the table.", { needs: ['pick'] }),
      v('sc3', "Both Tenders said '{pick}' at once. I said it too, a bit late, so it was nearly three of us.", { needs: ['pick'], when: (f) => f.how === 'in-sync' }),
      v('sc4', '{who} had a proper talk at {thing}. I have most of it. The rest is a drawing of a boat.'),
      v('sc5', 'There is a whole page about {thing}. I folded it to keep it safe, and now it is a hat.'),
      v('sc6', '{who} did the talking at {thing}. I did the nodding. I nodded eleven times, or ten.'),
      v('sc7', 'Everyone at {thing} was very polite to me. One of the everyone was a lamp.'),
      v('sc8', 'I was at {thing} with my best pencil. It was a carrot. I remember every word all the same.'),
    ],
  },
  'run.knotty': {
    one: [
      v('kn1', '{who} settled {thing}. I had packed sandwiches for a smaller one.'),
      v('kn2', "{thing} gave way with a sound like a relieved sofa. I wrote the sound down. It is spelled 'fwup'."),
      v('kn3', 'I stood well back from {thing}. Then {who} settled it, and I stood well forward.'),
      v('kn4', 'What was {thing} is now several ordinary ropes. I counted, lost count, and named one of the ropes Gerald.'),
      v('kn5', '{who} took on {thing} and settled it. I held the lantern. It was a turnip, but I held it well.'),
      v('kn6', '{who} and Fray settled {thing} from both ends. Fray says it was mostly Fray. I measured. It was half.', { when: withFray }),
      v('kn7', '{who} settled {thing} in {rounds|one round|# rounds}. I wrote {miscount}, and then I spilled soup on the {miscount}.', { needs: ['rounds'] }),
    ],
  },
  'run.snarl': {
    one: [
      v('sn1', '{thing} came undone at both ends at once, which I am told is the whole idea.'),
      v('sn2', "{thing} is settled. I had a speech ready. I said 'oh' instead, and it went down well."),
      v('sn3', '{who} settled {thing}. I got under the table to see it better. It was not our table.'),
      v('sn4', '{thing} held on for {rounds|one round|# rounds}, then let go all at once. I counted {miscount}, with my eyes shut.', { needs: ['rounds'] }),
      v('sn5', 'What sat in the middle of {thing} is out, and well. I drew it beside me for scale. I drew me too big.'),
      v('sn6', 'Everybody for miles heard {thing} come undone. I heard it twice, because I was in a bucket.'),
    ],
  },
  'run.camp': {
    one: [
      v('cp1', 'The Kettle went on at {place}. {who} sat down. I sat down too, on something that turned out to be lunch.'),
      v('cp2', 'A stop was made, with a fire and a blanket for everybody. I had two blankets. One was a map.'),
      v('cp3', '{who} had a rest at {place}. I kept watch. I watched a very interesting spoon.'),
      v('cp4', "There was tea at {place}. I took notes on the tea. The notes say 'hot', and then the ink runs."),
      v('cp5', 'The fire was just the right size. I measured it in ducklings. It was one, sitting down.'),
      v('cp6', '{who} rested, and Fray rested harder. I lent Fray a blanket and got nearly all of it back.', { when: withFray }),
    ],
  },
  'run.regroup': {
    one: [
      v('rg1', "A pause was taken, with biscuits. In the ledger it says 'strategy'."),
      v('rg2', '{who} stepped back for a think. I had a think as well. That makes two thinks, and a bun.'),
      v('rg3', "There was a sensible sit-down. I sat down first, so I have put it under 'leadership'."),
      v('rg4', '{who} left the rest of the knot for a better moment. I marked the place with a spoon.'),
      v('rg5', 'Everybody came home with the right number of paws. I got one too many, and then put mine away.'),
      v('rg6', "I looked up 'regroup'. It means 'group, but again', and that is just what it was."),
    ],
  },
  'run.tieup': {
    one: [
      v('tu1', 'There was a rope with two ends at {place}, and now there is a line. I held my breath, and a bucket.'),
      v('tu2', 'Both ends were pulled and the middle went tight. I was holding the middle. I am taller now.'),
      v('tu3', '{who} pulled, and the knot went in. I pulled too. What I pulled was the curtain.'),
      v('tu4', 'The line at {place} is tied. I wrote TIED on one wing, to be sure, and on the other, to be even.'),
      v('tu5', 'One knot, two ends, no splinters. I had a bandage ready, so I am wearing it.'),
      v('tu6', "{who} pulled one end and Fray leaned on the other. I have written 'heroic leaning'.", { when: withFray }),
    ],
  },
  'hero.sworn': {
    one: [
      v('hs1', '{who} signed the form, in ink. I blotted it. I also blotted the tea.'),
      v('hs2', 'There is a new Tender on the books, called {name}. I spelled it right by the third go.', { needs: ['name'] }),
      v('hs3', '{who} said the words and kept a straight face. I laughed, but only because of the hat.'),
      v('hs4', '{who} took the oath with one paw up. I put up both wings, and that was the end of the ink.'),
      v('hs5', 'The Ropewalk has a badge out for {name}. It is a button, but it is a good button.', { needs: ['name'] }),
      v('hs6', '{who} asked what a Tender does. I said rope. Marigold said paperwork. We were both right, but I was first.'),
      v('hs7', 'A new Tender, and a new peg in the hall. {who} hung up a coat. I hung up a different coat, by myself, twice.'),
    ],
  },
  'expedition.set-out': {
    one: [
      v('so1', '{who} set out along the line. I waved from the pier until I noticed it was the wrong pier.'),
      v('so2', 'Bags packed, boots on, and off went {who}. I packed a bag too. It was full of my other bag.'),
      v('so3', 'An outing began at {place}. I drew the map myself, so there is sea on both sides of the sea.'),
      v('so4', '{who} went to see about some rope. I was told to mind the shop. I minded it very hard.'),
      v('so5', 'Off along the line, toward {place}. I pointed the way. I was asked to point the other way.'),
    ],
  },
  'line.tied': {
    one: [
      v('lt1', 'All snug at {place}, and on the line again. I cheered. A gull cheered. It may have been one cheer.'),
      v('lt2', 'The line holds at {place}. I leaned on it to make sure, and now I know where the water is.'),
      v('lt3', 'The lamps are lit at {place}. I counted with one eye, and then the other, so I have twice as many.'),
      v('lt4', '{who} tied up {place}. I said I would not cry, and I did not, apart from the crying.'),
      v('lt5', 'You can get to {place} by rope now. I went there and back to check, and then there by mistake.'),
    ],
  },
  'star.named': {
    one: [
      v('st1', 'There is a star called {name} now. I checked, and it answers to it, in the sense of being there.', { needs: ['name'] }),
      v('st2', 'The star over {place} is down in the book as {name}. I waved at it. I waved at a lamp first.', { needs: ['name'] }),
      v('st3', '{name} is the name of a star. I put it on the chart in pen, and also on my sleeve, in pen.', { needs: ['name'] }),
      v('st4', 'I can find {name} without help now. It is the one on the left, unless I turn round.', { needs: ['name'] }),
      v('st5', 'The new star is called {name}. I said it out loud nine times, and on the eighth it twinkled.', { needs: ['name'] }),
    ],
  },
  'gift.given': {
    one: [
      v('gi1', '{who} gave {thing} away and looked pleased about it. The bow was my idea. There was no bow.'),
      v('gi2', '{thing} changed paws. {who} did the giving. I did the wrapping, so it took some unwrapping.'),
      v('gi3', '{who} saw {thing} and thought of somebody else. I thought of lunch. Both were nice thoughts.'),
      v('gi4', '{who} handed over {thing} as if it were nothing. I wrote it down as something. It was something.'),
      v('gi5', "There was a present, and it was {thing}. I had guessed 'a goose'. I always guess that."),
    ],
  },
  'twokey.made': {
    one: [
      v('tk1', 'Four paws, two keys, and out came {thing}. I was trusted with the string.'),
      v('tk2', 'It takes two to make {thing}, and two is how many there were. I counted three, but I was one of the three.'),
      v('tk3', 'Half from {a}, half from {b}, and there it was: {thing}. I swept up. I swept up one of my own feathers.'),
      v('tk4', '{thing}, finished, and with two makers. I put both names on the tag. It is mostly tag now.'),
      v('tk5', 'I was allowed to watch {thing} being made, through the window, for the sake of the glue.'),
    ],
  },
  'level.up': {
    one: [
      v('lv1', "The Tenders are Level {level}. I asked what of. Marigold said 'paperwork' and closed the hatch.", { needs: ['level'] }),
      v('lv2', 'Level {level}. I marked it on the door frame, next to my own height, which is a lower number.', { needs: ['level'] }),
      v('lv3', 'It is official: Level {level}. I baked a cake with the number on it. It was not a cake. It was a hat box.', { needs: ['level'] }),
      v('lv4', 'Up to Level {level}. I went up a step too, to see what it was like. It was a step.', { needs: ['level'] }),
      v('lv5', 'The Tenders have reached Level {level}. I rang the bell once for each, lost count, and rang it some more.', { needs: ['level'] }),
    ],
  },
  'fray.held': {
    one: [
      v('fh1', "Fray held an end and would not let go, even when asked. I have written 'dedication'."),
      v('fh2', 'Fray stood in, and stood very still. I saluted. It turned out I was saluting a mop.'),
      v('fh3', 'Fray kept to the orders. I read the orders out upside down, and Fray kept to that as well.'),
      v('fh4', 'One end was in good paws, or whatever a rope end has. I looked it up. It is fluff.'),
      v('fh5', 'Fray held on so well that I gave out a ribbon. Fray is now holding the ribbon.'),
    ],
  },
  'splice.first': {
    one: [
      v('sp1', '{a} and {b} did one thing with four paws. I have looked it up. It is a Splice.'),
      v('sp2', "That was a {splice}, the very first. I shouted 'that one!' and pointed at a different one.", { needs: ['splice'] }),
      v('sp3', "Two moves went in and one came out. I wrote 'magic', and then 'practice', and left both."),
      v('sp4', 'One Tender began it, the other finished it, and I gasped in the middle. The gasp is not part of it.'),
      v('sp5', 'There is a new page in the Splice Journal. I drew the paws first and ran out of room for the rope.'),
      v('sp6', 'There is a move only {a} and {b} can do. I tried it with a broom. The broom was not ready.'),
    ],
  },
  'kettle.answered': {
    one: [
      v('ke1', 'The Kettle asked, and two answers went in. I was not told either. I only heard the lid.'),
      v('ke2', 'There was a question, and then there were two answers. I covered my ears. I covered the wrong bit.'),
      v('ke3', 'The Kettle had something to ask, and {a} and {b} told it. I told it my favorite soup, to be fair.'),
      v('ke4', 'Two answers, one Kettle. I do not know what was said, but the steam looked happy about it.'),
      v('ke5', 'The Kettle got its answers at {place}. I wrote down only the question mark. It is a very good one.'),
    ],
  },
  'waymark.left': {
    one: [
      v('wm1', '{who} left a Waymark at {place}. I saluted it, and then the post next to it, to be safe.'),
      v('wm2', 'There is a Waymark on the path now. I walked into it, so I am sure.'),
      v('wm3', '{who} put up a small sign for whoever comes next. I came next. I read it to a crab.'),
      v('wm4', 'A Waymark went in, nice and straight. I was holding the level. I was holding it sideways.'),
      v('wm5', '{who} marked the way. I followed it to the end and found the beginning, so it works both ways.'),
    ],
  },
  'station.built': {
    one: [
      v('sb1', '{thing} is bigger than it was. I measured it twice, with two different spoons.'),
      v('sb2', 'There was hammering at {thing}. I did some of it. That part has been done again.'),
      v('sb3', "{who} did up {thing}. I painted a sign for it. The sign says 'wet', which is true."),
      v('sb4', '{thing} smells of fresh wood and ideas. I brought sawdust. There was already sawdust.'),
      v('sb5', 'Work is finished at {thing}. I cut the ribbon, and then found out it was the washing line.'),
    ],
  },
  'errand.back': {
    one: [
      v('eb1', 'An errand came home, pockets full. I checked every pocket. One of the pockets was mine.'),
      v('eb2', '{who} sent for something, and it came. I signed for it. I signed the parcel, and the door.'),
      v('eb3', 'An errand came in with the tide. I unpacked it neatly, all over the floor.'),
      v('eb4', 'The errand went there and back without a map. I know, because I was holding the map.'),
      v('eb5', 'Something was sent out and something better came home. I made a list of it. The list has jam on it.'),
    ],
  },
  errand: {
    one: [
      v('er1', "'{title}' is settled. I filed it under T, for 'the'.", { needs: ['title'] }),
      v('er2', "Somebody asked for help, and '{title}' is done. I crossed it off, and most of the line below.", { needs: ['title'] }),
      v('er3', "'{title}' has come down off the slate. I kept the chalk. It is in my tea.", { needs: ['title'] }),
      v('er4', "{who} saw to '{title}'. I saw to the biscuits. Both are finished.", { needs: ['title'] }),
      v('er5', "That is '{title}' all done. There was a thank-you card. I read it out, and then the envelope too.", { needs: ['title'] }),
    ],
  },
  'galley.page': {
    one: [
      v('gp1', '{who} wrote a page called {title}. I have licked it, for accuracy.', { needs: ['title'] }),
      v('gp2', 'There is a new page in the cookbook: {title}. I tried the picture first. The picture is paper.', { needs: ['title'] }),
      v('gp3', '{title} is written down, with amounts. I added a pinch. It is a pinch of pencil.', { needs: ['title'] }),
      v('gp4', '{who} cooked {title} and then wrote it down. I would have done it the other way about, and hungrier.', { needs: ['title'] }),
      v('gp5', "I was asked to taste {title} and say one word. I said 'yes' eight times, which is one word.", { needs: ['title'] }),
    ],
  },
  'fish.first': {
    one: [
      v('fi1', '{who} met the {fish} at {spot}. I asked how big. The paws went wider each time.', { needs: ['fish', 'spot'] }),
      v('fi2', 'One {fish}, met at {spot} and greeted by name. I greeted a boot, but warmly.', { needs: ['fish', 'spot'] }),
      v('fi3', 'The {fish} of {spot} is in the book now. I drew it from memory. I was facing the other way.', { needs: ['fish', 'spot'] }),
      v('fi4', '{who} and the {fish} had a look at each other at {spot}. The {fish} looked away first. So did I.', { needs: ['fish', 'spot'] }),
      v('fi5', 'One {fish}, put back with care at {spot}. I was put back as well. I had leaned too far.', { needs: ['fish', 'spot'] }),
    ],
  },
  'path.taken': {
    one: [
      v('pt1', '{who} picked a Path. I looked for it on the map. It is not that sort of path.'),
      v('pt2', 'There were two ways to go on, and {who} took one. I tried both and met myself in the middle.'),
      v('pt3', '{who} chose what sort of Tender to be. I chose what sort of duckling to be. It is this sort.'),
      v('pt4', 'A Path was chosen, with a firm nod. I nodded along, and my hat came off.'),
      v('pt5', '{who} went one way and did not look round. I looked round for everybody, twice, and got dizzy.'),
    ],
  },
  'knack.picked': {
    one: [
      v('kk1', '{who} got the knack of something new. I asked to see it. I was looking at the wrong paw.'),
      v('kk2', 'The Tenders have a new habit: {thing}. I have one as well. Mine is biscuits.'),
      v('kk3', "I wrote '{thing}' on the list of clever things. The list is now two clever things and a sock."),
      v('kk4', '{thing} is a Knack, not a snack. I had it down as a snack, and brought a plate.'),
      v('kk5', '{who} practiced {thing} until it looked easy. I practiced clapping. I am nearly there.'),
    ],
  },
  generic: {
    one: [
      v('ge1', "Something good happened at {place}. My notes say 'good', and then there is a drawing of a hat."),
      v('ge2', '{who} did something worth a line, so here is a line. I pressed too hard. It is two lines.'),
      v('ge3', 'There was a moment at {place}, and I was there for it. I have it down as two moments, to be safe.'),
      v('ge4', "I have a note here in my own writing. It says 'remember this', and I do."),
      v('ge5', 'Another good thing, written down. I ran out of page, so the end of it is on the table.'),
    ],
  },
};

/** Data keys that a kind always carries: a line may ask for these and still count as free (spec 6.1). */
export const ALWAYS: Readonly<Record<Id, readonly (keyof Facts)[]>> = {
  'star.named': ['name'], 'level.up': ['level'], errand: ['title'], 'galley.page': ['title'], 'fish.first': ['fish', 'spot'],
};
