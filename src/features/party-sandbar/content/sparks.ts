// Nudges for writing a bottle (spec 6.3). Each points at something only this couple shares; none is a card.
import type { Family } from '../model/types';

export interface Spark { id: string; family: Family | 'any'; text: string }

export const SPARKS: readonly Spark[] = [
  // talk
  { id: 'spk-0001', family: 'talk', text: "What is a question you've been curious about but never found the moment for?" },
  { id: 'spk-0002', family: 'talk', text: 'Think of something they mentioned once, lightly, that you never followed up.' },
  { id: 'spk-0003', family: 'talk', text: 'Pick a small choice from this week and wonder out loud what sat behind it.' },
  { id: 'spk-0004', family: 'talk', text: 'Ask about the version of them that existed a year before you met.' },
  { id: 'spk-0005', family: 'talk', text: 'Two things you both enjoy, and you honestly could not say which they would keep.' },
  { id: 'spk-0006', family: 'talk', text: 'What do they talk about with their hands? Ask about that.' },
  // quiz
  { id: 'spk-0007', family: 'quiz', text: "Write one about a tiny habit of yours you suspect they've noticed." },
  { id: 'spk-0008', family: 'quiz', text: 'Something you always order, always pack, or always hum.' },
  { id: 'spk-0009', family: 'quiz', text: 'A first between you two, asked from an angle they will not see coming.' },
  { id: 'spk-0010', family: 'quiz', text: 'What did you two talk about on a day that seemed ordinary at the time?' },
  { id: 'spk-0011', family: 'quiz', text: 'An opinion you hold far more strongly than the subject deserves.' },
  { id: 'spk-0012', family: 'quiz', text: 'The detail in a shared photo that nobody else would spot.' },
  // bluff
  { id: 'spk-0013', family: 'bluff', text: 'Think of a true thing about you that sounds completely made up.' },
  { id: 'spk-0014', family: 'bluff', text: 'A talent you had for exactly one summer.' },
  { id: 'spk-0015', family: 'bluff', text: 'The oddest job, errand or favour you ever said yes to.' },
  { id: 'spk-0016', family: 'bluff', text: 'A fact about your childhood street that sounds like a rumour.' },
  { id: 'spk-0017', family: 'bluff', text: 'Something you believed for years and quietly stopped believing.' },
  { id: 'spk-0018', family: 'bluff', text: 'A near miss with somebody or something mildly famous.' },
  // create
  { id: 'spk-0019', family: 'create', text: 'Name something from your week that would be very funny as a bad drawing.' },
  { id: 'spk-0020', family: 'create', text: "An object from their bag or desk that has a personality by now." },
  { id: 'spk-0021', family: 'create', text: 'A meal the two of you will never forget, for whatever reason.' },
  { id: 'spk-0022', family: 'create', text: 'That one face they make. You know the one.' },
  { id: 'spk-0023', family: 'create', text: 'A place you have been together, reduced to three simple shapes.' },
  { id: 'spk-0024', family: 'create', text: 'A phrase you two say that would puzzle anyone reading over your shoulder.' },
  // coop
  { id: 'spk-0025', family: 'coop', text: 'Pick a word that means something different to the two of you than to anyone else.' },
  { id: 'spk-0026', family: 'coop', text: 'Two ends of a scale you would happily place your friends on.' },
  { id: 'spk-0027', family: 'coop', text: 'Something you agree on so completely that you have never said it aloud.' },
  { id: 'spk-0028', family: 'coop', text: 'Something you see from opposite ends, and enjoy seeing that way.' },
  { id: 'spk-0029', family: 'coop', text: 'Rank it by how long it takes the two of you to leave the building.' },
  { id: 'spk-0030', family: 'coop', text: 'What does "five minutes" mean, really, to each of you?' },
  // story
  { id: 'spk-0031', family: 'story', text: 'Open with the strangest thing either of you has said half-asleep.' },
  { id: 'spk-0032', family: 'story', text: 'Begin in the middle of a day that went sideways and got better.' },
  { id: 'spk-0033', family: 'story', text: 'Start with a door in a place you both know, slightly open.' },
  { id: 'spk-0034', family: 'story', text: 'Give a line to the stranger you two still talk about.' },
  { id: 'spk-0035', family: 'story', text: 'Set it somewhere you keep saying you will go.' },
  { id: 'spk-0036', family: 'story', text: 'Let the first sentence be the weather, and the weather be in a mood.' },
  // out-and-about
  { id: 'spk-0037', family: 'out-and-about', text: 'Think of something within ten minutes of here that deserves a photo.' },
  { id: 'spk-0038', family: 'out-and-about', text: 'A shop, bench or corner you always pass and never stop at.' },
  { id: 'spk-0039', family: 'out-and-about', text: 'Something to do with whatever is in the kitchen right now.' },
  { id: 'spk-0040', family: 'out-and-about', text: 'A small errand that turns into an outing if you add one rule.' },
  { id: 'spk-0041', family: 'out-and-about', text: 'A sound they would recognise with their eyes closed. Send them to find it.' },
  { id: 'spk-0042', family: 'out-and-about', text: 'What would you two do with twenty minutes, no phones and a paper bag?' },
  // any
  { id: 'spk-0043', family: 'any', text: 'Ask about a place only the two of you would recognise.' },
  { id: 'spk-0044', family: 'any', text: 'Start from a photo on your phone that they have never seen.' },
  { id: 'spk-0045', family: 'any', text: 'Borrow a running joke. Do not explain it.' },
  { id: 'spk-0046', family: 'any', text: 'Think of the last time they made you laugh somewhere quiet.' },
  { id: 'spk-0047', family: 'any', text: 'Something you noticed about them today and kept to yourself.' },
  { id: 'spk-0048', family: 'any', text: 'A song, a snack and a season. Work backwards from there.' },
  { id: 'spk-0049', family: 'any', text: 'The nickname that stuck, or the one that mercifully did not.' },
  { id: 'spk-0050', family: 'any', text: 'What would you two bring back from the last place you were happy to leave?' },
  { id: 'spk-0051', family: 'any', text: 'A compliment you have thought of often and said rarely, dressed up as a card.' },
  { id: 'spk-0052', family: 'any', text: 'Picture them opening this on a dull afternoon. Now make it smaller and odder.' },
];
