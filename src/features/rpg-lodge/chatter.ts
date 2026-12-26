// What people around here say. Content only.
import type { Id } from '@/kits/rpg-engine';
import type { StationId } from '@/kits/rpg-save';
import type { Pool, Warmth } from './model';

export const MARIGOLD: Record<Pool, readonly string[]> = {
  any: [
    'Boots. Mat. You know the rest.',
    'The roof leans. It has always leaned. It is a style.',
    'There is soup. I am not asking whether you want soup.',
    'I counted the spoons. We have more than yesterday, and I have questions.',
    'Somebody oiled the hinge. I miss the noise.',
    'The kettle has been moved four inches. I will say no more about it.',
    'You look like a pair in need of a biscuit. Sit.',
    'It is a workplace. The cushions are for morale.',
    'Fray tied the door shut from the inside. To help.',
    'The harbor is calm. I do not trust it, but it is calm.',
    'I baked. It was going to be a loaf. We are calling it a doorstop, and it is a good one.',
    'You will want a scarf. There are two on the hook. Neither is mine.',
    'The rope is dry, the floor is swept, and the stew has set. Two out of three.',
    'A gull came in, looked round and left. I took it personally for about an hour.',
    'I moved the good chair nearer the fire. Then I moved it back. It was a full morning.',
    'There is a draft. We have grown fond of it. Shut the door anyway.',
    'I labeled the jars. Then I washed the jars. We are all going to learn something.',
    'Mind the third board. It creaks. It has earned the right.',
    'I have a list of what needs doing. The list is mostly soup.',
    'Tea is on. It was going to be broth. It may yet be broth.',
    'The tide was on time today. I made a note. It does not happen often.',
    'Dabble has been measuring the shed. It is eleven somethings long.',
    'That coat has a loose button. Leave it on the hook. I know nothing about it.',
    'If you are looking for the ladder, it is on loan. It is always on loan.',
  ],
  built: [
    'It is level. I checked it twice, out of spite.',
    'Good joinery. Do not let it go to your heads.',
    'It holds. I leaned on it for a quarter of an hour, pretending to rest.',
    'There is sawdust in the soup. I left it in. It helps.',
    'It is straighter than the wall. Now I have to look at the wall.',
    'I said it would never fit. I am saying nothing now. You may have noticed.',
  ],
  docket: [
    'There is paper on my door. It had better be interesting paper.',
    'Read your docket. I have, and I am not discussing it.',
    'Somebody pinned a docket up with my good fork. Read it. Then give me back the fork.',
    'Wet boots, dry docket. That is the right way round.',
    'There is a docket. It is signed, dated and slightly chewed. All in order.',
    'The errand is back. I fed the errand. Go and see what it says.',
  ],
  both: [
    'Both of you at once. I will put the big pan on.',
    'Two pairs of boots. That is the right number.',
    'You are both in. Good. The table was wobbling without the weight.',
    'Two of you, one bench. Shove up.',
    'I laid two bowls this morning. I do not know why I bother pretending otherwise.',
    'Both chairs taken. The cat we do not have will have to stand.',
  ],
  bunk: [
    'Three have asked about the bunk. One of the three snores. I am not saying which.',
    'There is a bunk going. I aired the blanket. It fought back.',
    'Pick somebody for the bunk. I have put a lamp there. I am not waiting up.',
    'The spare bunk is asking to be slept in. So are the three outside.',
    'Whoever gets the bunk gets the good hook. I have already polished the hook.',
    'One bunk, three hopefuls, no hurry. I have fed all three, to be fair.',
  ],
};

/** Said once, on the day the first mug joins the two on the mantle. */
export const MUG_LINE = 'That is another mug. I have a system.';

/** Candidate id -> new, settled in, at home. */
export const LODGER_LINES: Readonly<Record<Id, Record<Warmth, readonly string[]>>> = {
  'bramble-cleat': {
    0: ['Eleven hooks came with me. Eleven hooks will leave with me.'],
    1: ['I have lent the Galley one hook. It is written down.'],
    2: ['Keep the hook. I have stopped writing it down.'],
  },
  'fennel-bowline': {
    0: ['The bunk wants a coat of paint. Possibly two.'],
    1: ['First coat is on. Mind the bunk.'],
    2: ['It is finished. I may do the ceiling, to keep my flipper in.'],
  },
  'odd-sock': {
    0: ['(looks at both of your feet, hopefully)'],
    1: ['(has made a small nest in a left boot)'],
    2: ['(asleep on the mantle, between the two mugs)'],
  },
  'burdock-shackle': {
    0: ['If the vine is shorter, that was me. If it is longer, also me.'],
    1: ['I trimmed nothing today. I am telling you in case.'],
    2: ['I left the vine alone all week. Look at it. Look.'],
  },
  'the-wrasse': {
    0: ['(regards you from the bowl)'],
    1: ['(regards you from a larger bowl)'],
    2: ['(turns once, slowly. This is approval)'],
  },
  'clover-thimble': {
    0: ['I am only here for a week. I have drawn up a list for the week.'],
    1: ['The week is going well. It is in its second month.'],
    2: ['I planted a bulb by the step. It takes two years. I will want to see it.'],
  },
  'mallow-grommet': {
    0: ['Try the soup. Take your time. I am watching your face.'],
    1: ['You had seconds. I saw. I am not making a fuss.'],
    2: ['I made it the way you like. I asked nobody. I remembered.'],
  },
  'sedge-halyard': {
    0: ['Lamp was low. Fixed it.'],
    1: ['Good fire tonight.'],
    2: ['I like it here. That is tomorrow\'s sentence, early.'],
  },
  'a-gull': {
    0: ['Somebody told me this is a palace. I have told everyone.'],
    1: ['Is it true that the stove is a dragon? I have already said yes.'],
    2: ['I heard I live here. I checked with you first. That is new for me.'],
  },
  'yarrow-lanyard': {
    0: ['Your post is in order of size now. You are welcome, on form 9-R.'],
    1: ['I filed the biscuits. Under B, and also under my bunk.'],
    2: ['I skipped a form today. I feel tremendous.'],
  },
  'briar-capstan': {
    0: ['Only Sundays. I brought my own lamp, so as not to use yours.'],
    1: ['It is not Sunday. I was passing. It is a long way to be passing.'],
    2: ['I left the lamp here this time. It seems to know the place.'],
  },
  'unclaimed-parcel': {
    0: ['(ticks, politely)'],
    1: ['(ticks in time with the kettle)'],
    2: ['(has stopped ticking. It appears to be purring)'],
  },
};

/** For anyone without lines of their own. */
export const ANY_LODGER: Record<Warmth, readonly string[]> = {
  0: [
    'Is this hook taken? I can use a different hook.',
    'I can be very quiet. Listen. That was me.',
    'What time is supper? I am asking out of interest, not out of hunger.',
    'I folded the blanket. Then I unfolded it, in case it was folded for a reason.',
  ],
  1: [
    'I know which step creaks now.',
    'I have a side of the table. Nobody gave it to me. It simply happened.',
    'Marigold shouted at me about the mat. I believe that means I am staying.',
    'I found the good mug. I put it back. I thought about it all day.',
  ],
  2: [
    'I told somebody this was my address. It just came out.',
    'I have started complaining about the draft. It feels wonderful.',
    'The kettle and I have an understanding.',
    'I came in, hung up my coat and sat down. Only then did I notice.',
  ],
};
export const linesFor = (id: Id, warmth: Warmth): readonly string[] => LODGER_LINES[id]?.[warmth] ?? ANY_LODGER[warmth];

/** What a station says for itself at levels 2, 3, 4 and 5. */
export const CEREMONY: Record<StationId, readonly [string, string, string, string]> = {
  'workbench': [
    'Three tools, all on pegs, all facing the same way. It will not last.',
    'A second vise. Now an argument can be held at both ends.',
    'A drawer that sticks, for the things that matter. There is a knack to it.',
    'A bench long enough for two. Elbows may be discussed.',
  ],
  'galley': [
    'A shelf of jars. Two are labeled. Both labels say jar.',
    'An oven door that shuts. The old one was more of a suggestion.',
    'A rack for the ladles. Marigold has named the ladles. Do not ask.',
    'Copper pans, in order of size. The soup looks exactly the same.',
  ],
  'chart-table': [
    'Pins and thread. The map has started to look like a plan.',
    'A brass lamp on an arm. Several islands turn out to be tea stains.',
    'A drawer of old charts. Some of the coastlines have changed sides.',
    'A glass that sees to the horizon. The horizon has been informed.',
  ],
  'glasshouse': [
    'New panes on the south side. The seedlings have all turned to look.',
    'The vine has found the ceiling and is considering its options.',
    'A warm shelf for the difficult ones. We were all difficult ones.',
    'A door between the leaves, and a bench. Something is in bloom. It smells of rain.',
  ],
  'bunkroom': [
    'A shared trunk. One key each. Same key.',
    'Curtains. One side likes the light at six. The other side has curtains.',
    'A second pair of coat pegs. Marigold calls it extravagance and has hung up two coats.',
    'A round window over the bunks. The harbor light goes past it twice a minute.',
  ],
  'hearth': [
    'An armchair. There will now be a discussion about the armchair.',
    'A mantle, properly level. The mugs have stopped sliding into each other and are pretending not to miss it.',
    'A kettle hook that swings out by itself. Nobody built that part.',
    'A second armchair. The discussion is over. Everybody won.',
  ],
};
