import type { ErrandDef } from '@/kits/rpg-engine';

type Five = [string, string, string, string, string];
const errand = (slug: string, name: string, hours: 2 | 4 | 8, docket: Five, sendOffLines: [string, string, string]): ErrandDef =>
  ({ id: `errand-${slug}`, name, hours, lootTableId: `loot-errand-${hours}h`, rolls: { 2: 3, 4: 5, 8: 8 }[hours], docket, sendOffLines });

export const errands: ErrandDef[] = [
  errand('check-the-lines', 'Check the Harbor Lines', 2, [
    'All lines checked. One was holding up a coat, a ladder and most of a conversation. Left it as it was.',
    'Eleven lines sound, one line smug. Retied the smug one.',
    'Found a gull asleep on the third bollard. Checked the lines on either side of the gull, quietly.',
    'Every knot holding. One of them had been tied by a child and was the best of the lot.',
    'The east line hums when the tide turns. It is in tune. Logged it as sound, in both senses.',
  ], [
    'Had company as far as the first bollard. The first bollard has never been checked so well.',
    'Went off with a wave from the dock, which helps more than the form admits.',
    'Somebody packed a biscuit in the coat pocket. It was found at line six, exactly when needed.',
  ]),
  errand('borrow-sugar', 'Borrow Sugar Next Door', 2, [
    'Sugar obtained. Also a casserole dish we now owe back.',
    'They were out of sugar. They had opinions about the ferry instead. Brought those.',
    'Borrowed one cup of sugar and stayed for two cups of tea. The books balance, more or less.',
    'Next door had been about to come round and borrow ours. We have agreed to share a jar and worry less.',
    'Came home with sugar, a jar of something green, and a recipe that only says "until it looks right".',
  ], [
    'Went with a clean cup and a good reason, both supplied at the door.',
    'Was told to ask after the cat. Asked. The cat is very well and now expects a visit.',
    'Left with a note to read on the way. Read it twice. Walked past the house once because of it.',
  ]),
  errand('unload-the-ferry', 'Help Unload the Ferry', 4, [
    'Forty crates, one piano, no injuries to the piano. Paid in odds, ends and a very firm pawshake.',
    'The ferry was in early, which upset everyone. Unloaded it slowly until it was on time.',
    'One crate was labeled THIS WAY UP on all six sides. Followed the instructions as far as possible.',
    'Captain Tack told the story of the big wave twice. The wave had grown by lunch. Helped it off the boat with the rest.',
    'Found a hat in the hold with a note saying "wrong ferry". Put it on the right one.',
  ], [
    'Had a good breakfast first, on orders. The piano noticed the difference.',
    'Was walked down to the quay. The last crate seemed lighter for it.',
    'Somebody tied the bootlaces with a proper hitch. They were still tied at four.',
  ]),
  errand('low-water-walk', 'Low Water Walk', 4, [
    'Walked out as far as the third rock. Met a crab going the other way. We both pretended to have somewhere to be.',
    'The tide left a tidy line of useful things, sorted by size. Said thank you out loud, just in case.',
    'Saw a boot, and later its pair, about a mile apart. Introduced them.',
    'Very flat, very bright, very quiet. Found two good stones and put one of them back.',
    'Followed a line of small footprints for an hour. They were mine from the way out. A pleasant walk, twice.',
  ], [
    'Was sent off with a thermos and a list that only said "something nice".',
    'Had a wave from the window until the second breakwater. Waved back until the third.',
    'Went out wearing the good scarf, borrowed. The weather behaved accordingly.',
  ]),
  errand('long-way-round', 'Take the Long Way Round', 8, [
    'Took the long way. It is longer than it was last year. There is a new bench, which explains some of it.',
    'Stopped at both headlands and one very small shop. The shop sells string and advice, by the yard.',
    'The path goes up, then down, then up to make a point. The view agreed with the path.',
    'Asked for directions three times, though the way was perfectly clear. Three good conversations.',
    'Got back with sand in one pocket and a plum in the other. The day is accounted for.',
  ], [
    'Left with sandwiches for one and a half. The half was the best part.',
    'Was told there was no hurry, by somebody who meant it. There was no hurry.',
    'Took a drawing of the route, made at the breakfast table. It was wrong in all the nicest places.',
  ]),
  errand('night-watch', 'Keep the Night Watch', 8, [
    'Two boats, one owl, nothing to report. The owl disagreed, at length.',
    'Lamp lit at nine, trimmed at midnight, blown out at five. In between, a great many stars, all present.',
    'Somebody was singing on the far side of the harbor. Joined in for the low part. Neither of us said anything.',
    'Fog from two until four. Rang the bell every ten minutes. Something out there rang back, politely.',
    'All quiet. Counted the lights in the windows until the last one went out. It was ours.',
  ], [
    'Had a blanket put round both shoulders before leaving. It stayed exactly there all night.',
    'Went on watch with a full flask and a joke to think about. Got the joke at half past three.',
    'A light was left in the window at home. It was very easy to keep an eye on.',
  ]),
];
