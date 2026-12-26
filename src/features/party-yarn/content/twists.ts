// Forty things the next line has to absorb. No names: the writer cannot see who is in the story.
import type { Card, Mood } from '@/kits/party-deck-kit';
import { cardId } from './row';
import type { TwistPayload } from './row';

type Row = [text: string, mood: Mood];
const REVERSALS: Row[] = [
  ['Someone changes their mind.', 'reflective'],
  ['The thing they were looking for turns out to be very small.', 'playful'],
  ['Two characters swap something without noticing.', 'playful'],
  ['An animal turns out to know more than it let on.', 'silly'],
  ['The plan works perfectly, which is the problem.', 'playful'],
  ['Whoever was in charge a moment ago is not in charge any more.', 'adventurous'],
  ['It was the right key all along. It is the wrong door.', 'dreamy'],
  ['A promise made earlier has to be kept right now.', 'reflective'],
  ['The villain, if there is one, asks for help.', 'cozy'],
  ['What looked like the end is clearly the beginning.', 'dreamy'],
  ['Somebody has been listening the whole time.', 'adventurous'],
  ['The least useful person here saves the day.', 'silly'],
  ['Everything up to this point was only the rehearsal.', 'playful'],
  ['One small fib gets a standing ovation.', 'silly'],
];
const ARRIVALS: Row[] = [
  ['A door that was always locked is standing open.', 'dreamy'],
  ['A stranger arrives carrying exactly the wrong thing.', 'playful'],
  ['Something that was lost floats back in.', 'nostalgic'],
  ['There is a letter, and it has already been opened.', 'adventurous'],
  ['Music starts somewhere close by, and nobody is playing it.', 'dreamy'],
  ['An identical one turns up. Nobody can say which came first.', 'silly'],
  ['Under the floor there is another floor.', 'adventurous'],
  ['The guest of honour is early, and not at all what anyone expected.', 'playful'],
  ['A very old photograph shows this exact moment.', 'nostalgic'],
  ['Somebody finds a button. Somebody presses it.', 'silly'],
];
const WORLD: Row[] = [
  ['It starts to rain indoors.', 'dreamy'],
  ['Time skips. It is now the following Tuesday.', 'silly'],
  ['The tide comes in, wherever this is.', 'adventurous'],
  ['All the lights go out, except one.', 'dreamy'],
  ['Gravity takes a short break.', 'silly'],
  ['The ground gives a small, polite shake.', 'playful'],
  ['Thick fog rolls in and brings its own rules.', 'adventurous'],
  ['Every clock stops. One of them apologises.', 'silly'],
];
const MANNER: Row[] = [
  ['From here on, everyone has to whisper.', 'cozy'],
  ['For one line only, the furniture tells the story.', 'silly'],
  ['Tell the next part as if it were a weather report.', 'playful'],
  ['The narrator loses patience and joins in.', 'silly'],
  ['Nobody may say what they mean. They can only hint.', 'playful'],
  ['Lunch is suddenly the most important thing in this story.', 'cozy'],
  ['Everybody has to be extremely formal about it from now on.', 'playful'],
  ['Skip the exciting part. Describe what happens straight after.', 'playful'],
];

const cards: Card<TwistPayload>[] = [...REVERSALS, ...ARRIVALS, ...WORLD, ...MANNER].map(([text, mood], i) => ({
  id: cardId('yt', i + 1), text, depth: 1, heat: 0, category: 'twist', mood: [mood], minutes: 1,
}));
export default cards;
