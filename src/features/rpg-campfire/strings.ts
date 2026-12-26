// Every word of the interface, except the content in ./content. Filled in with rpg-ui's fmt.
import { fmt } from '@/kits/rpg-ui';
import type { ActionId, Form } from './types';

export const STRINGS = {
  'title.shelf': 'The Kettle shelf',
  'title.evening': 'One evening',
  'title.camp': 'Kettle stop',

  'none.title': 'No Kettle yet',
  'none.body': 'The first camp comes with one. The Adventure starts in the harbor.',
  'none.button': 'To the harbor',

  'notice.moved': 'This fire has been moved.',
  'notice.chapter': 'This stretch of the coast is still being drawn.',
  'notice.hub': 'Back to the harbor',

  'footer.bank': 'Bank the fire',
  'footer.bank.offline': 'Bank it when we\'re back in range',
  'footer.map': 'Back to the map',
  'footer.home': 'Head home',

  'settle.sit': 'Sit down',
  'settle.older': 'An earlier Kettle still has something under its lid',
  'settle.show': 'Show the rest',

  'actions.title': 'One useful thing each',
  'actions.sub': 'What two of you do becomes a third thing.',
  'actions.seal': 'That\'s my job tonight',
  'actions.again': 'Do this instead',
  'actions.again.sub': 'Your side was filled in the usual way. Pick once, and it is yours.',
  'actions.hint': 'Pick a job first',
  'actions.offline': 'The fire will catch once you\'re back in range.',
  'actions.alone': 'Let {hero} decide alone',
  'actions.settling': 'The two jobs are being introduced to each other.',

  'gain.tether': '+{n} Tether',
  'gain.grit': '+{n} Grit',
  'gain.supply': '+{n} {item}',
  'gain.buff': '{item}',
  'gain.paws': 'Paws back to {n}',
  'gain.full': 'Pockets full',
  'gain.company': 'Good company',
  'row.gain': 'Gives {gain}',
  'row.moved': 'No room for the usual, so {gain}',
  'row.full': 'Pockets are full. It is still a nice thing to do.',
  'row.company': 'For the company',

  'outcome.usual': '{hero}\'s usual job',
  'outcome.usual.fray': 'Fray helped',
  'outcome.new': 'New in the camp book',
  'outcome.other': 'I\'d rather do something else',
  'outcome.changed': '{hero} had another idea',
  'outcome.next': 'See what the Kettle wants',
  'outcome.skip': 'Skip the chatter',
  'outcome.snore': '(snoring, cable-knit)',
  'outcome.did': '{hero}: {action}',

  'kettle.festival': 'The music has stopped. The Kettle has not.',
  'kettle.return': 'The Kettle has asked this before. Has anything changed?',
  'kettle.seal': 'Seal it',
  'kettle.swap': 'Ask something else',
  'kettle.pass': 'Pass the kettle',
  'kettle.changed': 'The Kettle changed its mind.',
  'kettle.keeps': 'It\'ll keep. The lid lifts when you both have one in.',
  'kettle.keeps.fray': 'It\'ll keep, for whoever ties up next to you.',
  'kettle.out': 'Take it back out',
  'kettle.tell': 'Tell {partner} there\'s an answer in',
  'kettle.told': 'Told',
  'kettle.keep': 'Keep this evening',
  'kettle.burn': 'Let it burn down',
  'kettle.kept': 'You kept this evening.',
  'kettle.kept.both': 'Kept by both of you. It hangs on the shelf now.',
  'kettle.burnt': 'Up it went, very prettily.',
  'kettle.tucked': 'You tucked this evening away.',
  'kettle.talk': 'Talk it over',
  'kettle.ash': 'These words went up with the sparks.',
  'kettle.before': 'What you two said last time',
  'kettle.warm': 'The Kettle is still warm',
  'kettle.name': 'Tonight\'s name: {first} or, on formal occasions, {second}.',
  'kettle.legend': 'As it is told',
  'kettle.guess.mine': '{partner} guessed: {other}',
  'kettle.guess.theirs': 'You guessed: {other}',
  'kettle.because': 'Because: {other}',
  'kettle.empty': 'Something to seal first',

  'field.open': 'Your answer',
  'field.appreciation': 'One small good thing',
  'field.remember-when': 'What you remember',
  'field.dream': 'What you picture',
  'field.guess': 'Mine',
  'field.guess.extra': 'My guess for {partner}',
  'field.either-or': 'Pick one',
  'field.either-or.extra': 'Because',
  'field.co-written': 'Finish the line',
  'field.dare': 'Or report back in a line',
  'field.naming': 'The name',
  'dare.done': 'Done',
  'dare.later': 'Saving it for later',
  'count.left': '{n} left',

  'banked.title': 'The fire is banked',
  'banked.shelf': 'The Kettle shelf',
  'banked.partner': '{hero} banked the fire. No rush.',

  'shelf.lid': 'Under the lid',
  'shelf.lid.sub': 'One answer in, one to come. There is no hurry here.',
  'shelf.kept': 'Kept evenings',
  'shelf.kept.sub': 'The ones you both kept.',
  'shelf.book': 'The camp book',
  'shelf.book.sub': 'Fifteen things two jobs can turn into.',
  'shelf.found': '{n} of 15 found',
  'shelf.empty': 'Nothing on the shelf. The next camp has a kettle.',
  'shelf.mine': 'Yours is in',
  'shelf.theirs': '{partner}\'s is in',
  'shelf.depth': 'Kettle depth',
  'shelf.unfound': 'Not found: {first} and {second}',
  'shelf.unfound.twice': 'Not found: {first}, twice',

  'evening.gone': 'This one isn\'t on the shelf.',
  'evening.tuck': 'Tuck this away',
  'evening.back': 'Put it back on the shelf',
  'evening.did': 'What you did that night',
  'evening.festival': 'After the Mooring Festival',

  'toast.offline': 'Out of range. Your words are safe on this phone.',
  'toast.late': 'The lid was already lifting.',
  'toast.trouble': 'That one slipped. Try it once more.',
  'fray': 'Fray',
  'someday': 'your partner',
} as const;
export type StringKey = keyof typeof STRINGS;

export const t = (key: StringKey, v: Record<string, string | number> = {}, maxLen?: number): string => fmt(STRINGS[key], v, maxLen ? { maxLen } : {});

/** For sentences around somebody's own words: `t` shortens what it inserts to the length of a name, and an answer is never cut. */
export const quote = (key: StringKey, v: Record<string, string | number>): string => t(key, v, 400);

/** The five jobs: names up to 18 characters. */
export const ACTION_COPY: Record<ActionId, { name: string; line: string; icon: string }> = {
  cook: { name: 'Cook', line: 'Something hot, in a bowl.', icon: '🍲' },
  mend: { name: 'Mend', line: 'Patch what flaps.', icon: '🧵' },
  scout: { name: 'Scout', line: 'Climb something and squint.', icon: '🔭' },
  tinker: { name: 'Tinker', line: 'Improve a thing that was fine.', icon: '🔧' },
  tale: { name: 'Tell a tale', line: 'Mostly true.', icon: '📖' },
};
export const FIELD: Record<Form, StringKey> = {
  open: 'field.open', appreciation: 'field.appreciation', 'remember-when': 'field.remember-when', dream: 'field.dream', guess: 'field.guess',
  'either-or': 'field.either-or', 'co-written': 'field.co-written', dare: 'field.dare', naming: 'field.naming',
};
