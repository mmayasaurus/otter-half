// Dabble's margin notes: extras of the Hearth (spec 4.10). A note that is not open simply is not there.
import type { CallingId, Id } from '@/kits/rpg-engine';

/** Beside a found Splice, by the Calling that opens it. Hearth level 3. */
export const SPLICE_MARGIN: Readonly<Record<CallingId, string>> = {
  breakwater: 'First there is a wall, and then the wall has a good idea.',
  whipcord: 'It goes crack, and then there is a rope where there was a problem.',
  weatherhand: 'I opened my umbrella to be helpful. It turns out I was part of the weather.',
  kelpwright: 'It smells of tea and seaweed. I asked for the recipe and was handed a bucket.',
  lightkeeper: 'It gets very bright, and then everybody is singing. I came in on the wrong verse, but loudly.',
  rigger: 'I was shown how it works. There is a spring, a hook, and something that is probably a spoon.',
};

/** Under a shelf of the cabinet. Hearth level 4. */
export const FAMILY_MARGIN: Readonly<Record<Id, string>> = {
  ravels: 'I tried to draw one without lifting the pencil. I am still attached to the pencil.',
  'left-behinds': "I asked the sock its name. It said 'the other one'.",
  murmurs: "I said 'good morning' to one, and it said 'wooden warning'. I have been careful with doors.",
  squalls: 'It rained on me and only me. I felt chosen.',
  clingers: 'One held my foot for the whole afternoon. We are pen friends now.',
  dawdles: 'I waited for it to finish its sentence. It was a comma.',
  reruns: 'I told it a joke and it laughed. I told it the joke again and it corrected my timing.',
  'tin-things': 'It ticks. I tick back. Neither of us knows what happens at the end.',
};

/** At the foot of a tied chapter. Hearth level 5. */
export const ENDPAPER: Readonly<Record<Id, string>> = {
  ch0: 'End of the first part. Two Tenders and a ladder. I counted twice.',
  ch1: 'I pressed a leaf in this page. It has grown. Please close the book firmly.',
  ch2: 'I have written down what was said, and next to it what was meant. The two were neighbors all along.',
  ch3: 'I sent this page to myself, to see. It came back with a stamp on it and a very kind note.',
  ch4: 'I filed this chapter under C, and under R for rope, and it is also on the kitchen table.',
  ch5: 'This page is best read with your feet in something warm. I used the soup.',
  ch6: 'If you turn this page you will find the next one, which I am told is the clever part.',
  ch7: 'I drew every lantern. Where the page is empty, that is not a gap. That is a lantern I ran out of yellow for.',
  ch8: 'Everything on this page has an owner now. I put my name on the page, so it has one too.',
  ch9: 'The last knot in the book. I tied the ribbon round it myself. It is a bow. I know it is a bow.',
  fx0: 'End of the practice. I practiced writing the end, and this is it.',
};
