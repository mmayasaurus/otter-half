// Fun facts about the two of you (spec 6.4). A fact says something glad about a number that is already plenty: never one
// person, never a comparison, a rate or anything that could fall. Tokens are listed in ../facts.ts.
import type { NumberKey } from '../numbers';

export interface FactTemplate {
  /** Also the id under which the couple can put it away, so it never changes. */
  id: string;
  needs: NumberKey | 'days';
  min: number;
  text: string;
}

export const FACTS: readonly FactTemplate[] = [
  // Days and time
  { id: 'days-sunrises', needs: 'days', min: 30, text: "{days} sunrises since day one. You slept through most of them, and that's fine." },
  { id: 'days-moons', needs: 'days', min: 60, text: '{moons} full moons have gone over the two of you. The moon says hello.' },
  { id: 'days-weekends', needs: 'days', min: 30, text: '{weekends} weekends so far. Some of them even had plans.' },
  { id: 'days-hours', needs: 'days', min: 100, text: 'Roughly {hours} hours since you two began. Give or take a nap.' },
  { id: 'days-minutes', needs: 'days', min: 50, text: 'About {minutes} minutes since day one. This one counts too.' },
  { id: 'days-tides', needs: 'days', min: 40, text: 'The tide has come in roughly {double} times since you two began. Very reliable, the tide.' },
  { id: 'days-breakfasts', needs: 'days', min: 60, text: '{days} mornings, {days} chances of breakfast. The otters recommend all of them.' },
  { id: 'days-weeks', needs: 'days', min: 70, text: "{weeks} weeks of you two. That's {weeks} Mondays survived." },
  { id: 'days-names', needs: 'days', min: 100, text: '{names}, {days} days in. It has a ring to it.' },
  { id: 'days-half', needs: 'days', min: 200, text: 'Your halfway mark was {half} days ago. By tomorrow it will have moved.' },
  { id: 'days-socks', needs: 'days', min: 150, text: '{days} days together. Nobody knows how many odd socks that makes.' },
  { id: 'days-moon-pull', needs: 'days', min: 120, text: '{moons} full moons, {weekends} weekends, one raft.' },
  // List items
  { id: 'items-oat', needs: 'itemsTicked', min: 100, text: 'You two have ticked {n} list items. That is a lot of oat milk.' },
  { id: 'items-dozens', needs: 'itemsTicked', min: 48, text: "{dozens} dozen things ticked off. A baker would be proud." },
  { id: 'items-ticks', needs: 'itemsTicked', min: 25, text: '{n} little ticks. Each one made a tiny, satisfying noise.' },
  { id: 'items-bags', needs: 'itemsTicked', min: 200, text: '{n} list items ticked. The bag of bags has never been fuller.' },
  { id: 'items-memory', needs: 'itemsTicked', min: 50, text: '{n} things nobody had to keep in their head.' },
  { id: 'items-otter', needs: 'itemsTicked', min: 300, text: 'An otter keeps one favourite stone. You two have managed {n} list items.' },
  // Questions
  { id: 'questions-clams', needs: 'questionsTogether', min: 10, text: "{n} questions answered together. That's {double} clamshells opened and not one regretted." },
  { id: 'questions-book', needs: 'questionsTogether', min: 30, text: '{n} questions in. Put them together and you two have a small, very good book.' },
  { id: 'questions-dinner', needs: 'questionsTogether', min: 15, text: "{n} questions answered, and none of them was \"what's for dinner\"." },
  { id: 'questions-curious', needs: 'questionsTogether', min: 50, text: '{n} questions later, there is always one more. Lovely, that.' },
  { id: 'questions-shells', needs: 'questionsTogether', min: 24, text: '{dozens} dozen questions answered together. A respectable shell collection.' },
  { id: 'questions-hundred', needs: 'questionsTogether', min: 100, text: '{n} questions together. The otters have run out of eyebrows to raise.' },
  // Sea glass
  { id: 'glass-jar', needs: 'thanksGiven', min: 20, text: '{n} pieces of sea glass in the jar. You may need a bigger jar. Good problem.' },
  { id: 'glass-light', needs: 'thanksGiven', min: 10, text: '{n} pieces of sea glass. Hold the jar up to the window sometime.' },
  { id: 'glass-smooth', needs: 'thanksGiven', min: 30, text: 'Sea glass takes years to go smooth. You two made {n} pieces the quick way.' },
  { id: 'glass-mosaic', needs: 'thanksGiven', min: 60, text: '{n} pieces of sea glass. Enough to tile a very small, very pretty bathroom.' },
  { id: 'glass-small', needs: 'thanksGiven', min: 40, text: '{n} small thank-yous in the jar. Small is where most of it happens.' },
  // Dates and firsts
  { id: 'dates-candles', needs: 'datesDone', min: 5, text: '{n} dates done. Somewhere, a candle is taking the evening off.' },
  { id: 'dates-shoes', needs: 'datesDone', min: 10, text: '{n} dates. At least one of them involved the wrong shoes.' },
  { id: 'dates-snacks', needs: 'datesDone', min: 8, text: '{n} dates done together. The snacks were a highlight, according to the otters.' },
  { id: 'dates-names', needs: 'datesDone', min: 12, text: '{names}, party of two, {n} times over.' },
  { id: 'firsts-map', needs: 'firsts', min: 5, text: '{n} firsts stamped. The map is filling in nicely.' },
  { id: 'firsts-brave', needs: 'firsts', min: 10, text: '{n} things you had never done, done. Together, which helps.' },
  { id: 'firsts-compass', needs: 'firsts', min: 15, text: '{n} firsts so far. The compass has asked for a small raise.' },
  // Bottles
  { id: 'bottles-post', needs: 'bottlesSent', min: 5, text: '{n} bottles sent between you. The postal otters are asking about overtime.' },
  { id: 'bottles-cork', needs: 'bottlesSent', min: 12, text: '{n} bottles, {n} corks. The otters are building something with them.' },
  { id: 'bottles-shore', needs: 'bottlesSent', min: 20, text: '{n} bottles sent, and the sea has delivered every one. Remarkable service.' },
  { id: 'bottles-ink', needs: 'bottlesSent', min: 30, text: '{n} bottles between you two. The squid is happy to supply the ink.' },
  // Doodles
  { id: 'doodles-gallery', needs: 'doodles', min: 10, text: '{n} doodles pinned. A small gallery, critically acclaimed by exactly two people.' },
  { id: 'doodles-wall', needs: 'doodles', min: 20, text: '{n} doodles up. The wall says it can take more.' },
  { id: 'doodles-horse', needs: 'doodles', min: 15, text: '{n} doodles, and at least one of them might be a horse.' },
  { id: 'doodles-crayon', needs: 'doodles', min: 40, text: '{n} doodles. Somewhere a crayon is very short and very proud.' },
  // Games
  { id: 'games-played', needs: 'gamesPlayed', min: 25, text: "{n} games played. The otters have stopped pretending they aren't competitive." },
  { id: 'games-rainy', needs: 'gamesPlayed', min: 15, text: '{n} games played. Enough for a good few rainy afternoons.' },
  { id: 'games-rematch', needs: 'gamesPlayed', min: 50, text: '{n} games, and "one more" was said before most of them.' },
  { id: 'games-table', needs: 'gamesPlayed', min: 100, text: '{n} games. The table has a dent in it now, purely from enthusiasm.' },
  { id: 'games-dice', needs: 'gamesPlayed', min: 36, text: '{dozens} dozen games played. The dice would like it known they are fine.' },
  // Messages
  { id: 'messages-novel', needs: 'messagesSent', min: 1000, text: '{n} messages. Longer than most novels, with better jokes.' },
  { id: 'messages-thumbs', needs: 'messagesSent', min: 200, text: '{n} messages between you two. Thank your thumbs.' },
  { id: 'messages-home', needs: 'messagesSent', min: 500, text: '{n} messages, and a fair few of them say "home soon".' },
  { id: 'messages-paper', needs: 'messagesSent', min: 100, text: '{n} messages. On paper, that would be a very lumpy envelope.' },
  // Ripples and squeezes
  { id: 'ripples-pond', needs: 'ripplesSent', min: 20, text: '{n} ripples sent. The pond has not been flat in ages.' },
  { id: 'ripples-far', needs: 'ripplesSent', min: 50, text: '{n} ripples, each one from a very small splash.' },
  { id: 'squeezes-paws', needs: 'squeezes', min: 20, text: '{n} squeezes. Paws are for holding, the otters say.' },
  { id: 'squeezes-asleep', needs: 'squeezes', min: 50, text: "{n} squeezes. Otters hold paws so they don't drift. It seems to be working." },
  // Anything else
  { id: 'memories-driftwood', needs: 'memoriesKept', min: 10, text: '{n} memories kept. Good driftwood, all of it.' },
  { id: 'plans-calendar', needs: 'eventsPlanned', min: 10, text: '{n} plans made. A few even went to plan.' },
  { id: 'picks-coin', needs: 'picksDecided', min: 10, text: '{n} fair decisions. The coin asks to remain anonymous.' },
];
