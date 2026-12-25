// Sparks for a thank-you (spec 6.1). A chip completes "Thank you for…"; its stem opens a sentence about the
// other person. Nothing about which one was used is stored.
export interface Starter {
  id: string;
  /** 3–8 words, lower case. */
  chip: string;
  /** At most 40 characters, ending in a space. */
  stem: string;
}

export const STARTERS: readonly Starter[] = [
  { id: 'unasked', chip: 'something you did without being asked', stem: "You didn't have to, but you " },
  { id: 'laugh', chip: 'a moment you made me laugh', stem: "I'm still laughing about " },
  { id: 'only-you', chip: 'a small thing only you would notice', stem: 'Only you would have noticed ' },
  { id: 'plate', chip: 'something you took off my plate', stem: 'Thank you for taking on ' },
  { id: 'steady', chip: 'a time you stayed steady', stem: 'When it got wobbly, you ' },
  { id: 'kind-to-others', chip: 'the way you treated someone else', stem: 'I loved watching you ' },
  { id: 'words-stuck', chip: 'something you said that stuck', stem: 'I keep thinking about when you said ' },
  { id: 'habit', chip: 'a tiny habit of yours I love', stem: 'I love that you always ' },
  { id: 'room', chip: 'a time you gave me room', stem: 'Thanks for giving me space to ' },
  { id: 'kind-flop', chip: "something that didn't work but was kind", stem: "It didn't go to plan, but you " },
  { id: 'nicer', chip: 'something you made a little nicer', stem: 'It was so much nicer because you ' },
  { id: 'long-ago', chip: 'something kind from ages ago', stem: 'I never told you, but back when you ' },
  { id: 'good-listener', chip: 'the way you listened', stem: 'I felt properly heard when you ' },
  { id: 'patience', chip: 'your patience with me lately', stem: 'You were so patient about ' },
  { id: 'brave', chip: 'something brave you did', stem: 'It took nerve, and you still ' },
  { id: 'silly', chip: 'being gloriously silly with me', stem: 'You joined right in with ' },
  { id: 'good-idea', chip: 'an idea of yours that worked', stem: 'You were so right about ' },
  { id: 'remembered', chip: 'a little detail you remembered', stem: "I can't believe you remembered " },
  { id: 'soft-landing', chip: 'being gentle on a rough day', stem: 'On a prickly day, you ' },
  { id: 'cheering', chip: 'the way you backed me up', stem: 'You were in my corner when ' },
  { id: 'made-time', chip: 'time you made out of nowhere', stem: 'Your day was full, and you still ' },
  { id: 'taught', chip: 'something you showed me how to do', stem: 'Because of you I know how to ' },
  { id: 'ordinary', chip: 'one very ordinary, very good moment', stem: 'It was only a small moment, but you ' },
  { id: 'message', chip: 'a message that arrived just right', stem: 'I grinned at my phone when you sent ' },
];
