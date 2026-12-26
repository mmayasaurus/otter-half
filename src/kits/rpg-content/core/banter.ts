import type { BanterSetDef, Id } from '@/kits/rpg-engine';
import type { TemperamentId } from '../ids';

type Exchange = BanterSetDef['exchanges'][number];
/** Lines alternate, starting with hero a. `null` leaves a side open to anyone. */
const x = (a: TemperamentId | null, b: TemperamentId | null, ...said: string[]): Exchange => ({
  ...(a ? { a } : {}), ...(b ? { b } : {}), lines: said.map((text, i) => [i % 2 ? 'b' : 'a', text]),
});
const set = (id: Id, ...exchanges: Exchange[]): BanterSetDef => ({ id: `banter-${id}`, exchanges });

export const banter: BanterSetDef[] = [
  set('settled',
    x(null, null, 'Good tug.', 'Good catch.'),
    x('wry', 'sunny', 'That went better than the plan.', 'There was a plan?', 'There is now. I am writing it down.'),
    x('fussy', null, 'You coiled that left-handed.', 'It is coiled.', 'It is *a* coil.'),
    x('curious', null, 'Where do you think it was going?', 'Away, I think.', 'Yes, but where is that?'),
    x(null, 'bold', 'You went in before I said ready.', 'You had the look of someone about to say ready.', 'I did, a bit.'),
    x('gentle', null, 'It only wanted somebody to ask.', 'You did ask it very nicely.', 'So did you. You just asked louder.'),
    x(null, 'dreamy', 'You were looking up the whole time.', 'There was a cloud shaped like the answer.', 'Was it right?', 'It has turned into a duck now.'),
    x('steady', null, 'Done.', 'Is that the whole speech?', 'It was a good untangling. Done.'),
    x('sunny', 'fussy', 'That was perfect!', 'It was two minutes over.', 'Two extra minutes of it, then!'),
  ),
  set('regroup',
    x(null, null, 'Sit a minute.', 'Two minutes. The kettle has to boil anyway.'),
    x('bold', null, 'Right. Again.', 'Tea first.', 'Tea, and then again.'),
    x('wry', null, 'Well. We learned a lot about the floor.', 'It is a good floor.', 'I would recommend it. Briefly.'),
    x(null, 'gentle', 'My knees have resigned.', 'Then we sit until they change their minds.'),
    x('fussy', null, 'We did it in the wrong order.', 'What was the right order?', 'This one, but with the tea at the front.'),
    x('sunny', null, 'It was nearly undone!', 'So were we.', 'Yes, but it was *more* nearly undone.'),
    x('steady', 'bold', 'Same again, slower.', 'Same again, faster?', 'Same again, together.'),
    x('dreamy', null, 'You can see the whole sky from down here.', 'Move over, then.'),
    x(null, 'curious', 'What are you writing?', 'What it did just before we sat down. It always leans left.', 'Does it? It does. Drink up.'),
  ),
  set('level-up',
    x(null, null, 'Did you feel that?', 'A bit taller. You?', 'About the same amount.'),
    x('curious', null, 'I know a new thing. I do not know what it is yet.', 'Try it on the bucket.', 'The bucket has asked me not to.'),
    x('bold', null, 'I could lift the harbor.', 'Please leave the harbor.', 'I said could.'),
    x(null, 'wry', 'We are getting good at this.', 'Quietly, though. The rope might hear, and raise its game.'),
    x('fussy', null, 'I have reorganized my whole kit.', 'Because we got better?', 'We got better because I reorganized my whole kit.'),
    x('gentle', 'steady', 'You have come a long way, you know.', 'Same distance as you.', 'I know. I was watching.'),
    x('sunny', null, 'Hats! We ought to have hats for this!', 'We have hats.', 'Then we are ready.'),
    x('dreamy', null, 'I dreamed I could do that.', 'And now you can.', 'In the dream there was also a trombone.'),
    x('steady', null, 'Good. Onward.', 'You are smiling.', 'Onward, I said.'),
  ),
  set('quiet-night',
    x(null, null, 'Quiet tonight.', 'Good quiet.', 'The best kind.'),
    x('dreamy', null, 'That star is new.', 'That is a lantern on a boat.', 'It is still new.'),
    x('curious', null, 'What do you think about when it is this quiet?', 'Mostly this.'),
    x('wry', null, 'If a crab takes my spot again, I am writing to somebody.', 'It said it was warming it for you.', 'It would say that.'),
    x('fussy', 'dreamy', 'You put the blanket on sideways.', 'It covers more sky that way.', 'It covers fewer feet.', 'Share mine.'),
    x('gentle', null, 'Are you warm enough?', 'I am now.'),
    x(null, 'sunny', 'It might rain.', 'Then we will hear it on the tent!', 'We did not bring a tent.', 'Then we will hear it even better!'),
    x('bold', null, 'I am taking first watch.', 'You took first watch yesterday, asleep.', 'With one ear open.'),
    x('steady', null, 'Go to sleep. I have the fire.', 'We could both have the fire.', 'All right. Bring the blanket.'),
  ),
];
