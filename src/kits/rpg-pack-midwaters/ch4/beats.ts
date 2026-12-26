import type { SceneDef } from '@/kits/rpg-engine';
import { banter, barnaby, choice, crossroads, give, goto, is, line, nameStar, opt, pick, pull, say, scene, spotlight, toast } from '../shared/build';

const regionId = 'ledger-shoals';

/** Barnaby, once for each thing the heroes ran short of; at the top of the three scenes that open a later run (spec 6.4). */
export const inserts = [
  ...barnaby('short-glue', 'barnaby-glue', 'weathered-plank',
    'You are out of glue. I am, by pure coincidence, stuck to several pots of it.', 'Take these planks as well. They came off with me.'),
  ...barnaby('short-string', 'barnaby-string', 'weathered-plank',
    'No string? In your line of work? I would keep that quiet.', 'Here. It was round some planks. Now it is round some planks and yours.'),
];

export const beats: SceneDef[] = [
  scene('ch4-b1', 'Filed Under: Help', { regionId, kind: 'beat', est: 110,
    alt: 'A half-sunk archive with its lights on.',
    yarn: 'We have come to Ledger Shoals, where everything has a label except, lately, everything.' }, {
    start: [
      say('The Ropewalk, early. There are four mugs on the shelf. There have always been two.'),
      line('marigold-bilge', 'Stocktake. We had spares. Do not read anything into crockery.'),
      line('marigold-bilge', 'Ledger Shoals. The Tidy keep one of everything there, labeled. Lately the labels are coming off.'),
      line('dabble', 'I have written that down as "the tables are coming off". Is that worse?'),
      banter('ch4-banter'),
      say('Captain Oona Tack brings the ferry in sideways, on purpose, and nobody can prove otherwise.'),
      say('The archive stands half in the sea. On the jetty, a signpost is fairly sure it is a hat stand.'),
      line('ch4-clove', 'Tenders, two, matching. Condition: travel-worn. I am Clove Fathom, archivist, one.'),
      line('ch4-clove', 'The catalog has come unbound. Without a card, a thing loses track of what it is. That spoon believes it is a boat.'),
      spotlight('wits', 3, '{hero} notices the spoon has a small, hopeful sail.'),
      choice('ask', 'alternate', [opt('cards', 'About the cards', 'cards'), opt('spoon', 'About the spoon', 'spoon')]),
    ],
    cards: [line('ch4-clove', 'Forty thousand cards. Each one says what a thing is and, underneath, something else. I have never read the underneath.'), goto('join')],
    spoon: [line('ch4-spoon', 'Permission to come alongside. I am told I draw very little water.'), goto('join')],
    join: [
      line('ch4-clove', 'Labels do not stick here, at present. Whatever you put on a thing, put it on quickly, and have the other one of you use it.'),
      line('fray', '(Fray has been labeled. The label reads "String, enthusiastic". Fray is delighted.)'),
      give({ flags: { arrived: 1 } }),
    ],
  }),

  scene('ch4-b2', 'Finders, Users', { regionId, kind: 'beat', est: 115, together: true,
    alt: 'Gulls rafting on a floating archive door, using it for lunch.',
    yarn: 'We met the Pickings, who are looters, and the Tidy, who are hoarders. I got both of these from the other side.' }, {
    start: [
      say('A dozen gulls are having lunch on a raft. The raft is a door. The door says Archive.'),
      line('ch4-clove', 'That is Door, one. It is on loan to nobody.'),
      line('ch4-thrift', 'It was lying there being shut. Now it is a raft, a table and a very good door. You are welcome.'),
      say('Thrift Halyard, head of the Pickings, has already borrowed a hat from one of you and is bailing with it.'),
      line('hero-a', 'Is that our hat?'),
      line('ch4-thrift', 'It was a hat. Look how well it is doing.'),
      line('ch4-clove', 'This is why the catalog is coming unbound. Looters.'),
      line('ch4-thrift', 'Hoarders. A thing forgets itself on a shelf. Ask any ladder.'),
      banter('ch4-banter'),
      line('fray', '(Fray sits exactly halfway between them and is claimed, briefly, by both.)'),
      say('Clove has a request for Thrift, and will not say it to a gull. It can go by the proper form, stamped and slow. Or the two of you can go straight to Thrift and do a favor first.'),
      crossroads('ch4-c1', [
        opt('a', 'By the proper form', 'form', { way: 'a', set: [['trust', 1]] }),
        opt('b', 'Straight to Thrift', 'favor', { way: 'b', set: [['trust', 2]] }),
        opt('wits', 'Read the footnotes', 'notes', { way: 'a', needs: { trait: 'wits', atLeast: 2 }, set: [['trust', 1]] }),
        opt('brawn', 'Bring a crate', 'crate', { way: 'b', needs: { trait: 'brawn', atLeast: 2 }, set: [['trust', 2]] }),
      ]),
    ],
    notes: [say('Footnote nine permits any form to be completed "over lunch". Somebody was once very kind to a clerk.'), goto('form')],
    crate: [say('It is a good crate. The Pickings go quiet, the way other people do at a sunset.'), goto('favor')],
    form: [line('ch4-thrift', 'A form! With my name on it! Spelled right! Nobody has ever asked me for a thing back in ink before.'), goto('end')],
    favor: [line('ch4-thrift', 'You held the ladder without being told it was a ladder. All right. What does the shelf want?'), goto('end')],
    end: [
      line('hero-b', 'The archive would like a list of what you took. That is all.'),
      line('ch4-thrift', 'Took and used, both? Then I can do you a list. It will be long. I am proud of some of it.'),
    ],
  }),

  scene('ch4-v3', 'Between the Stacks', { regionId, kind: 'vignette', est: 20,
    alt: 'A tunnel of wet shelves running from the archive to the salvage yard.',
    yarn: 'There is a tunnel between the archive and the yard. Both sides asked me not to mention it to the other.' }, {
    start: [
      ...inserts,
      say('A tunnel runs from the archive to the salvage yard. Both ends say there is no tunnel.'),
      say('Every third shelf has a gap in it, the exact shape of something useful.'),
      line('fray', '(Fray tries one of the gaps for size. It fits a little too well, and comes out thoughtful.)'),
      line('both', 'Follow the gaps.'),
    ],
  }),

  scene('ch4-b3', 'See Also', { regionId, kind: 'beat', est: 120, together: true,
    alt: 'A card room. Two names on one card, and a logbook propping the door.',
    yarn: 'The catalog was never a list of things. I have had to start this page again.' }, {
    start: [
      ...inserts,
      say('The Card Room. Thrift has sent the list. {a} reads out what the Pickings took. {b} pulls the cards.'),
      line('ch4-clove', 'They got a form. I am told it has been framed.', is('trust', 1)),
      line('ch4-clove', 'You went without a form. I am having a sit down.', is('trust', 2)),
      line('hero-a', 'Ladder.'),
      line('hero-b', 'Ladder, one. See also: cat, stuck.'),
      line('ch4-clove', 'That is the underneath. I have never read the underneath.'),
      say('Every card has one, and each points at something the Pickings used. It was never a list of things. It was a list of what they are for.'),
      line('ch4-bracken', 'So ours came unbound because nobody has used them. And theirs are losing track because nobody wrote them down.'),
      banter('ch4-banter'),
      say('The door is held open by a book. The card on it says: Doorstop, one. The first page says: For whichever two of you find this.'),
      give({ codex: [{ kind: 'legend', id: 'ch4-hh-1' }, { kind: 'legend', id: 'ch4-hh-2' }, { kind: 'legend', id: 'ch4-hh-3' }] }),
      line('fray', '(Fray lies down along the spine of the book, and stays there a while.)'),
      say('The last page is blank. It could go in a drawer, where it would be safe, or in a bag, where it would be read.'),
      crossroads('ch4-c2', [
        opt('a', 'File it with Clove', 'kept', { way: 'a', set: [['logbook', 1]] }),
        opt('b', 'Take it along', 'used', { way: 'b', set: [['logbook', 2]] }),
        opt('finesse', 'Mend the spine', 'mend', { way: 'a', needs: { trait: 'finesse', atLeast: 2 }, set: [['logbook', 1]] }),
        opt('heart', 'Ask what it wants', 'asked', { way: 'b', needs: { trait: 'heart', atLeast: 2 }, set: [['logbook', 2]] }),
      ]),
    ],
    mend: [say('Four stitches, very small. The book sits up straighter.'), goto('kept')],
    asked: [say('It falls open at the empty page, twice. You take the point.'), goto('used')],
    kept: [line('ch4-clove', 'Logbook, one. Filed under: in use. That is a new drawer.'), goto('end')],
    used: [line('ch4-thrift', 'Good. A book wants reading.'), goto('end')],
    end: [say('Under the floor, something the size of a room slides open, thinks better of it, and slides shut.')],
  }),

  scene('ch4-b4', 'Filed Under: Friend', { regionId, kind: 'tieup', est: 120, together: true,
    alt: 'A set of scales between two heaps, with a chipped mug on one side.',
    yarn: 'The heroes argued with a drawer, and I am told the drawer started it.' }, {
    start: [
      say('The Misfile has stopped filing. At the back of the last drawer are two small parcels, both badly wrapped.'),
      line('ch4-clove', 'Mug, one. Chipped. That was given to me. By a gull. I put it somewhere safe.'),
      line('ch4-thrift', 'Thirty years safe. I thought you hated it.'),
      line('ch4-clove', 'And you were given a card.'),
      line('ch4-thrift', 'Never used it. Did not want to wear it out.'),
      say('Neither of them says anything for a while. A tide table falls over.'),
      line('hero-a', 'There are two heaps out there that want sorting.'),
      line('hero-b', 'And a scale with two sides.'),
      pull('pull', 'ch4-pull'),
      say('The Mooring draws tight. Out over the water, the line from Ledger Shoals lights along its whole length.'),
      line('ch4-clove', 'This mug has a drip.'),
      line('ch4-thrift', 'It has always had a drip. That is how I knew you had not used it.'),
      say('The card goes back in the drawer it came from. Friend, one. See also: Clove, in fresh ink.'),
      banter('ch4-banter'),
      line('fray', '(Fray has tied a small bow in the end of the new line. It is not regulation. Nobody removes it.)'),
      line('ch4-clove', 'A footnote for your third page, in pencil. "There is a first line. I have no card for it."', is('logbook', 1)),
      line('ch4-thrift', 'I put a note under your third page. "First line, eh. Bet it has been handy."', is('logbook', 2)),
      give({ codex: [{ kind: 'legend', id: 'ch4-hh-3' }] }),
    ],
  }),

  scene('ch4-fest', 'The Filing Party', { regionId, kind: 'festival', est: 100, together: true,
    alt: 'Lanterns strung between shelves. A queue with one form each.',
    yarn: 'The Tidy lent things out tonight. There was a form. I have kept mine, which I think is against it.' }, {
    start: [
      say('The archive is lending things out, for the first time. There is a form. The form is one line long. It says: Mind how you go.'),
      line('oona-tack', 'Captain Oona Tack borrowed a lighthouse! It is a small one! It is a lamp!'),
      line('ch4-teasel', 'I have a collection to declare. Four hundred bottle tops. I would like them labeled, please. Nicely.'),
      line('ch4-spoon', 'Word from the open sea. It is large. I have been back twice for soup.', is('spoon', 1)),
      line('ch4-spoon', 'I am dining with the officers. By which I mean I am dining. It is what I do, and I do it well.', is('spoon', 2)),
      line('fray', '(Fray joins the queue, borrows itself, and signs for it.)'),
      line('hero-a', 'What are you borrowing?'),
      line('hero-b', 'You. It says to mind how I go.'),
      line('sorrel-quay', 'A lovely evening. Do take a leaflet. No? Well. I will leave one on the returns desk.'),
      toast('toast'),
      say('A star has come out over the roof that is not in the catalog. Clove holds a blank card and a pen, and looks at the two of you.'),
      nameStar('star'),
      line('ch4-clove', 'Star, one. In use.'),
      say('Late on, three of the party ask, quite separately, whether the Ropewalk has a spare bunk.'),
      pick('lodger', 'ch4-bunk'),
      line('dabble', 'I have filed this evening under B, for Best. Clove says that is not how it works, and then did not move it.'),
    ],
  }),
];
