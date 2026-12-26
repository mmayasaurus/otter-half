// The one kind line under a reveal (spec 6.2). Warm, short, lightly witty; never about who scored less.
//
// Shared sets read identically on both phones: `{me}` and `{partner}` there are the couple in a fixed order, so a
// line names both of them or neither. In `late`, `{partner}` is whoever dipped second; `late-me` is the same thought
// at the same index for that person.

export type LineSet =
  | 'ripple' | 'swell' | 'high-tide' | 'spring-tide'
  | 'close' | 'dead-heat' | 'late' | 'late-me' | 'mixed' | 'unrated' | 'solo';

export const LINES: Readonly<Record<LineSet, readonly string[]>> = {
  ripple: [
    'A gentle ripple. The pool was in a mood today, and that is on the pool.',
    'Small splash, good company. That is the part that counts.',
    'The tide barely noticed. The otters noticed, and they waved.',
    'Toes in, giggles out. A perfectly respectable paddle.',
    'Even the big waves started out about this size.',
    'A quiet one. Somewhere a hermit crab is very grateful for the peace.',
    '{game} won the staring contest today. You two won the company.',
    'Two dips, one small ring on the water, spreading nicely.',
    'Low water is when you find the best pebbles.',
    'Barely wet whiskers. There is always more sea tomorrow.',
  ],
  swell: [
    'A steady swell. Good honest splashing all round.',
    'That one lifted the raft a little. Did you feel it?',
    '{me} and {partner}, rolling along like you do this for a living.',
    'Solid water. The kelp swayed in approval.',
    'Not a storm, not a puddle. Just right for floating.',
    'The pool gives this two paws and a thoughtful nod.',
    'A swell with good manners. It knocked before coming in.',
    'Respectable waves, excellent crew.',
    'You could float a picnic on that.',
    'The barnacles held a vote and would like to see it again.',
  ],
  'high-tide': [
    'High tide. The gulls are impressed, and gulls are hard to impress.',
    'The water came right up to the good towels.',
    '{me} and {partner}, that was some very tidy swimming.',
    'Someone should move the sandcastles. You two are coming through.',
    'A proper wave, with foam on top and everything.',
    'The lighthouse blinked twice. It never does that.',
    'Strong water today. The crabs are taking notes.',
    'That lifted every boat in the harbour, and one confused duck.',
    '{game} did not see the pair of you coming.',
    'Up past the rocks and still smiling.',
  ],
  'spring-tide': [
    'Spring tide! The whole cove heard that splash.',
    '{me} and {partner}, you made the water glow today.',
    'The moon would like to know how you did that.',
    'Every shell on the beach just turned round to look.',
    'That was less a dip and more a parade.',
    'The sea has asked for your autographs. Both of them.',
    'Highest water in ages. The starfish are holding on and cheering.',
    'Frame this one. Use driftwood.',
    '{game} will be telling its grandchildren about you two.',
    'Whales have been briefed. They are calling it a big one.',
  ],
  close: [
    'Nearly the same splash. Are you two sharing a brain?',
    'You could cover that gap with one small limpet.',
    'Side by side the whole way, like otters on a nap.',
    'The clams had to measure twice.',
    'Two ripples, one rhythm.',
    'If you were any closer you would be the same otter.',
  ],
  'dead-heat': [
    'Dead heat. The clams cannot tell you apart.',
    'Exactly level. The tide is a little spooked, honestly.',
    'The very same number. Please buy matching hats.',
    'Snap! Two shells, one score.',
    'Perfectly even. You could balance a spirit level on this.',
    'Same pool, same splash, same grin.',
  ],
  late: [
    '{partner}’s dip came in on a later tide. Better late than landlocked.',
    '{partner} took the scenic route to this pool, and here you both are.',
    'The tide saved {partner} a spot, and now the shells can chat.',
    '{partner} dipped by moonlight. Very atmospheric.',
    'The day had turned a page, and the water was still lovely for {partner}.',
    '{partner} slipped in after hours. The pool did not mind one bit.',
  ],
  'late-me': [
    'Your dip came in on a later tide. Better late than landlocked.',
    'You took the scenic route to this pool, and here you both are.',
    'The tide saved you a spot, and now the shells can chat.',
    'You dipped by moonlight. Very atmospheric.',
    'The day had turned a page, and the water was still lovely for you.',
    'You slipped in after hours. The pool did not mind one bit.',
  ],
  mixed: [
    'The pool changed shape mid-day, so no tide mark. Two good dips all the same.',
    'Two slightly different pools, two very good sports.',
    'The sea rearranged the furniture between dips. We will call it lovely and leave it there.',
    'No measuring today: the tide moved the ruler. Both shells still count.',
  ],
  unrated: [
    'First time anyone has measured this pool. You two set the tide line.',
    'Uncharted water. Somebody hand these two a map and a pencil.',
    'No tide mark here yet, just two sets of wet pawprints.',
    'This pool is too new for numbers. Consider it explored.',
  ],
  solo: [
    'Just you and the tide today. Still counts, still lovely.',
    'A solo paddle, with the whole pool to yourself.',
    'One set of pawprints, very nicely placed.',
    'The water was glad of the company.',
    'You, the sea, and one admiring limpet.',
    'A quiet dip for one. The gulls kept the time.',
  ],
};
