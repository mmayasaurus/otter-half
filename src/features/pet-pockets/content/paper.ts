// Ways into a note and ideas for a coupon (spec 6.3, 6.4).
export const NOTE_OPENERS: readonly string[] = [
  'Saw this and thought of you:',
  'One thing I love today:',
  'Proud of you for',
  'Remember when we',
  'Tonight, can we',
  'No reason. Just:',
  'You made me laugh when',
  'Next free day, I vote we',
  'Quietly grateful for',
  'I keep smiling about',
  'Small thing I noticed:',
  'If I could hand you one thing right now, it would be',
];

/** Each one finishes "Good for ...". At most 60 characters. */
export const COUPON_IDEAS: readonly string[] = [
  'one long hug, no time limit',
  'a walk wherever you point',
  'twenty minutes of me listening, phone away',
  'your pick of film, zero commentary',
  "one job you're dreading, done by me",
  'a phone call where I do the talking so you can rest',
  'a playlist made only for you',
  'a meal I make or bring',
  'one whole evening planned by me',
  'the last bite, no arguments',
  'a lie-in, guarded by me',
  'one bedtime story, voices included',
  'winning any one debate, instantly',
  'ten questions about your favourite thing',
  'a photo of something that made me think of you',
  'one song sung badly, on request',
];
