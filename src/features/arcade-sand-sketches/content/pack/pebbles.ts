import type { PageDef } from './types';

export const pebbles: PageDef = {
  id: 'pebbles',
  title: 'Pebbles',
  blurb: 'Five grains wide. A good place to start.',
  size: 5,
  puzzles: [
    {
      id: 'pebbles-01', title: 'Heart',
      art: [
        '.r.r.',
        'rrrrr',
        'rrrrr',
        '.rrr.',
        '..r..',
      ],
    },
    {
      id: 'pebbles-02', title: 'Key',
      art: [
        '.aaa.',
        '.a.a.',
        '.aaa.',
        '..a..',
        '..aa.',
      ],
    },
    {
      id: 'pebbles-03', title: 'Paw print',
      art: [
        'a.a.a',
        '.....',
        '.aaa.',
        'aaaaa',
        '.aaa.',
      ],
    },
    {
      id: 'pebbles-04', title: 'Little fish', paper: 'sea',
      art: [
        '.tt.t',
        'ttttt',
        'tkttt',
        'ttttt',
        '.tt.t',
      ],
    },
    {
      id: 'pebbles-05', title: 'Bow',
      art: [
        'r...r',
        'rr.rr',
        'rrkrr',
        'rr.rr',
        'r...r',
      ],
    },
    {
      id: 'pebbles-06', title: 'Mushroom',
      art: [
        '.rrr.',
        'rrwrr',
        'rrrrr',
        '..p..',
        '.ppp.',
      ],
    },
    {
      id: 'pebbles-07', title: 'Drop', paper: 'sky',
      art: [
        '..b..',
        '.bbb.',
        'bbbbb',
        'bbwbb',
        '.bbb.',
      ],
    },
    {
      id: 'pebbles-08', title: 'Star', paper: 'night',
      art: [
        '..y..',
        'yyyyy',
        '.yyy.',
        'yyyyy',
        'y...y',
      ],
    },
    {
      id: 'pebbles-09', title: 'Wave', paper: 'sky',
      art: [
        '.ww..',
        'bbbw.',
        'bb.w.',
        'bb...',
        'bbbbb',
      ],
    },
    {
      id: 'pebbles-10', title: 'Anchor', paper: 'sea',
      art: [
        '..s..',
        '.sss.',
        '..s..',
        's.s.s',
        '.sss.',
      ],
    },
    {
      id: 'pebbles-11', title: 'Leaf',
      art: [
        '...mm',
        '..mms',
        '.mmsm',
        'mmsm.',
        'smm..',
      ],
    },
    {
      id: 'pebbles-12', title: 'Moon', paper: 'night',
      art: [
        '..yyy',
        '.yy..',
        '.yy..',
        '.yyy.',
        '..yyy',
      ],
    },
  ],
};
