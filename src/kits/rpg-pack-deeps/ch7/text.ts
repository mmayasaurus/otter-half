// Chapter 7: the small texts. Lines that have a field in the engine's types go there; the rest have fixed ids.
import type { BanterSetDef, ChapterDef, Id } from '@/kits/rpg-engine';
import { definePrompts } from '@/kits/rpg-content';

export const lines: Record<Id, string> = {
  'ch7-p1': 'Fog, with a village on either side of it. Nobody is calling out. They tried that.',
  'ch7-p2': 'Two lights now, both small. The fog is not sure which one to sit on.',
  'ch7-p3': 'Somebody on the far side has started ringing a pan. Somebody on this side is ringing back.',
  'ch7-stagger': 'Both lanterns catch. For a moment you can see right across.',
  'ch7-settled': 'The fog gets up off the ice, a corner at a time. There is a whole village under it.',
  'ch7-lane-north': 'Toward the north floe',
  'ch7-lane-open': 'Open water',
  'ch7-lane-south': 'Toward the south floe',
};

export const regroup: NonNullable<ChapterDef['regroup']> = {
  lines: [
    'You sit down on the same sled. It was not a two-person sled. It is now.',
    'The Kettle is on. The fog waits outside, quite politely, like a cat that does not live here.',
    'Both sides have sent over a blanket. They are the same blanket. You do not say anything about it.',
  ],
  hints: { 'ch7-enc-long-quiet': [
    'Lanterns come second and third. First is for getting ready.',
    'One lantern by itself goes out again. Light yours in the round your partner lights theirs.',
    'Save up once. The big one was made for this.',
  ] },
};
export const together: NonNullable<ChapterDef['together']> = {
  crossroads: 'There is a bed made up on both floes. It would be nice to pick one together.',
  snarl: 'The fog is lying along the crack. It wants two lanterns, lit at the same time.',
  tieup: 'There is a rope on each floe, and a street to put back. One end of it is yours.',
};
export const feed: NonNullable<ChapterDef['feed']> = {
  snarl: 'Somebody has let the fog out of Winterline.',
  tied: 'The line to Winterline is lit, and the street goes all the way down again. {a} and {b} have been put on the roll.',
  star: 'There is a new star over Winterline. It is called {star}, and it can be seen from both sides.',
};
export const recap: string[] = [
  'At Winterline the ice had cracked down the middle, and each half was sure that the other one had left.',
  'They had both lit a lantern every night, facing in. We told them. Then we helped them pull.',
  'Captain Quay tied off every stake in the village, and has asked me to put down that it was the wind.',
];

export const prompts = definePrompts([
  { id: 'ch7-k-one-shop', text: 'Your half of the village gets one shop. What does it sell?' },
  { id: 'ch7-k-wave', text: 'You can see me across a mile of ice. How do you wave so that I know it is you?' },
  { id: 'ch7-k-snowed-in', text: 'We are snowed in until Thursday. What are you in charge of?' },
  { id: 'ch7-k-pan-band', text: 'We are starting a band with things from the kitchen. What do you play?' },
  { id: 'ch7-k-seal-club', text: 'You are invited to join a very small club. What does the club do?' },
  { id: 'ch7-k-small-signal', depth: 'embers', text: 'What is a small signal that tells you I am thinking of you?' },
  { id: 'ch7-k-light-for', depth: 'embers', text: 'Who would you light a lantern for, no questions asked?' },
  { id: 'ch7-k-unsent', depth: 'embers', text: 'What is something nice you once noticed about me and never got round to saying?' },
  { id: 'ch7-k-habit', depth: 'embers', text: 'What is a small habit of yours that is really a way of being kind?' },
  { id: 'ch7-k-quiet', depth: 'embers', text: 'What kind of quiet do you like best, and who is there?' },
  { id: 'ch7-k-far-away', depth: 'deep-coals', text: 'When do I feel far away, and what brings me back?' },
  { id: 'ch7-k-assumed', depth: 'deep-coals', text: 'What is something you once assumed I knew? Would you like to tell me now?' },
]);

export const banter: BanterSetDef = { id: 'ch7-banter', exchanges: [
  { lines: [['a', 'If the ice split, which half would you be on?'], ['b', 'Yours.'], ['a', 'You do not know which half that is.'], ['b', 'I would look for the lantern.']] },
  { lines: [['a', 'Your nose is cold.'], ['b', 'How can you tell from there?'], ['a', 'It is on my neck.']] },
  { a: 'fussy', lines: [['a', 'I have packed the mittens by left and right.'], ['b', 'They go on either paw.'], ['a', 'Not any more. I have labeled them.']] },
  { a: 'curious', lines: [['a', 'What do you think is under the ice?'], ['b', 'The rest of the sea.'], ['a', 'All of it?'], ['b', 'There was nowhere else to put it.']] },
  { b: 'bold', lines: [['a', 'Is that ice thick enough?'], ['b', 'I am standing on it.'], ['a', 'That was not quite what I asked.']] },
  { b: 'dreamy', lines: [['a', 'You have stopped walking.'], ['b', 'It was so quiet. I thought that somebody might be about to say something.'], ['a', 'I was going to say you had stopped walking.']] },
  { a: 'gentle', lines: [['a', 'Here. I warmed it up first.'], ['b', 'It is a spoon.'], ['a', 'You were going to put it in your mouth.']] },
  { a: 'wry', b: 'sunny', lines: [['a', 'Snow again.'], ['b', 'Different snow!'], ['a', 'I will go and introduce myself.']] },
] };
