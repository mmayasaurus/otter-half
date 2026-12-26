// A small sound tale for tests: 11 pages, 2 endings, one split scene, one third way, one fork left to the tide.
import type { Tale, TaleNode } from '../types';
import type { Limits } from './validate';

const page = (id: string, next: string, words = 'a page'): TaleNode => ({ id, text: [`This is ${words} called ${id}.`], next });

export const FIXTURE: Tale = {
  id: 'tale-9999',
  rev: 1,
  start: 'one',
  nodes: [
    page('one', 'gate'),
    { id: 'gate', text: ['Two gates, says {a} to {b}. One of them hums.'], air: 'dusk',
      choices: [
        { id: 'a', label: 'Take the left gate', to: 'left', did: 'took the left gate' },
        { id: 'b', label: 'Take the right gate', to: 'right', did: 'took the right gate' },
      ],
      compromise: { to: 'over', line: 'So you climb over the wall between them.' } },
    page('left', 'dark'),
    page('right', 'dark'),
    page('over', 'dark'),
    { id: 'dark', text: ['It is dark and there are two of you.'], next: 'hall',
      split: {
        a: { text: 'You see a lamp, and beside the lamp a much smaller lamp.', gists: ['Two lamps, one small.', 'THE LAMP HAS A BABY.'] },
        b: { text: 'You hear a bell, and after the bell a very polite cough.', gists: ['A bell and a cough.', 'THE BELL IS UNWELL.'] },
      } },
    page('hall', 'fork'),
    { id: 'fork', text: ['The hall ends in a stair that goes both ways.'],
      choices: [
        { id: 'a', label: 'Go up the stair', to: 'up', did: 'went up' },
        { id: 'b', label: 'Go down the stair', to: 'down', did: 'went down' },
      ] },
    page('up', 'end-up'),
    { id: 'down', text: ['The cellar is dry, warm and full of cheese.'],
      ending: { id: 'cheese', title: 'All the Cheese', tone: 'cozy', glyph: '🧀', line: 'Nobody hurried.', ask: 'Best cheese you ever met?' } },
    { id: 'end-up', text: ['The roof is where the stars are kept at night.'],
      ending: { id: 'stars', title: 'The Star Shelf', tone: 'quiet', glyph: '⭐', line: 'You put one back.', ask: 'Where did you last see stars?' } },
  ],
};

export const FIXTURE_LIMITS: Limits = {
  nodes: [5, 14], endings: [2, 3], pages: [5, 9], forks: [2, 3], splits: [1, 1], words: [20, 200],
  thirdWays: 1, plainForks: 1, splitReach: 2, pageWords: [3, 20], leadInWords: [3, 20], halfWords: [5, 20], paragraphs: 2,
};
