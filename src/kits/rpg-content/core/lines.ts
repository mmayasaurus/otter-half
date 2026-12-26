import type { Id } from '@/kits/rpg-engine';
import type { TemperamentId } from '../ids';

type Two = [string, string];
interface Said { cash: Two; rally: Two; sit: Two; settled: Two }

/** What a hero says at four moments of an untangling, by Temperament. `rally` is said by whoever helps the other one up. */
const said: Record<TemperamentId, Said> = {
  steady: {
    cash: ['There.', 'You set it. I pulled it.'],
    rally: ['Up you come.', 'I have you. On three.'],
    sit: ['Sitting. One moment.', 'You have this end for a bit.'],
    settled: ['Done, and done properly.', 'That will hold.'],
  },
  curious: {
    cash: ['Oh, so *that* is what that does.', 'Can we do that one again, but sideways?'],
    rally: ['Are you all right? What was it like down there?', 'Up you get. I have three questions.'],
    sit: ['Interesting. The ground is warmer than I expected.', 'You go on, I will take notes from here.'],
    settled: ['I wonder what it was before.', 'Where does the tangled part go, do you think?'],
  },
  bold: {
    cash: ['Ha! Saw the gap!', 'Leave the light on, I am going through!'],
    rally: ['No sitting! Well, a little sitting. Up!', 'On your feet, the good part is next!'],
    sit: ['I meant to do that. Mostly.', 'Two breaths and I am back in.'],
    settled: ['Next!', 'Did you see us? I saw us!'],
  },
  gentle: {
    cash: ['There now. That is better, is it not?', 'Easy does it. Let it come.'],
    rally: ['Take my paw. No hurry.', 'You have done plenty. Do a bit more with me.'],
    sit: ['I am all right. I just need a small sit.', 'Mind yourself out there.'],
    settled: ['Look how much lighter it is.', 'Thank you for letting us help.'],
  },
  wry: {
    cash: ['Funny how that was just lying there.', 'I would like to thank my partner, who did the hard bit.'],
    rally: ['When you have finished admiring the sky.', 'Up. You are getting sand in the plan.'],
    sit: ['I have decided to supervise.', 'Going well, I see. From down here.'],
    settled: ['Well, that is one way to spend a Tuesday.', 'It started it. For the record.'],
  },
  fussy: {
    cash: ['In the correct order. Finally.', 'And *that* is why we label things.'],
    rally: ['You are creased. Stand up, let me look.', 'Up. Shoulders. There, much tidier.'],
    sit: ['This was not on the schedule.', 'I will be here, sorting my pockets.'],
    settled: ['Coil it clockwise, please.', 'Everything back where it lives.'],
  },
  dreamy: {
    cash: ['It opened like a gate, did you see?', 'I had a feeling about that one.'],
    rally: ['Come back, you were nearly a cloud.', 'Up you float.'],
    sit: ['Oh, there are swallows.', 'I will just listen to the water for a moment.'],
    settled: ['Listen. It is so quiet now.', 'It looked happy, going.'],
  },
  sunny: {
    cash: ['Beautiful! Both halves of it!', 'We are so good at this!'],
    rally: ['There you are! I saved you a turn!', 'Up, up, up! You are doing wonderfully!'],
    sit: ['Lovely spot for a sit, actually!', 'You are doing great! I can see everything from here!'],
    settled: ['And everybody gets to go home!', 'I knew it would be fine. I nearly knew!'],
  },
};

export const lines: Record<Id, string> = Object.fromEntries([
  ...Object.entries(said).flatMap(([temper, moments]) =>
    Object.entries(moments as Said).flatMap(([moment, two]: [string, Two]) => two.map((text, i) => [`say-${moment}-${temper}-${i + 1}`, text]))),
  // The engine says this in the first round past an untangling's soft cap.
  ['fray-long-one', 'Fray sits down, takes out a very small flask, and settles in for a long one.'],
]);
