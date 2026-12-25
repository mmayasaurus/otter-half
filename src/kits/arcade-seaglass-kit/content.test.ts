import { describe, expect, it } from 'vitest';
import { CURRENT_LINES, describeCell, describeSteps, movesText, objectiveLabel, RESHUFFLE_LINES, SG_HOWTO } from './content';
import { applyMove } from './engine';
import * as kit from './index';
import { board, cell, mv } from './testkit';

describe('copy', () => {
  it('ships the full set', () => {
    expect(SG_HOWTO).toHaveLength(7);
    expect(RESHUFFLE_LINES).toHaveLength(4);
    expect(CURRENT_LINES).toHaveLength(3);
  });
  it('objective labels', () => {
    expect([
      objectiveLabel({ kind: 'score', target: 2400 }), objectiveLabel({ kind: 'collect', glass: 2, count: 24 }),
      objectiveLabel({ kind: 'clear-sand' }), objectiveLabel({ kind: 'sink-anchors', count: 1 }), objectiveLabel({ kind: 'crack-barnacles', count: 4 }),
    ]).toEqual(['Reach 2,400', 'Collect 24 coral', 'Brush away all the sand', 'Sink 1 anchor', 'Crack 4 barnacles']);
  });
  it('the pill changes wording at three', () => {
    expect([12, 4, 3, 1, 0].map(movesText)).toEqual(['12 swaps', '4 swaps', '3 swaps left', '1 swap left', 'last swap made']);
  });
});

describe('screen-reader sentences', () => {
  it('describes a cell', () => {
    const state = board({ '1,2': 'c-', '2,2': '2.', '3,2': 'ak', '4,2': 'A.', '5,2': 'M.', '6,2': '#.' }, {
      floor: ['.......', '.......', '.s.....', '.......', '.......', '.......', '.......', '.......'],
    });
    expect([1, 2, 3, 4, 5, 6].map((c) => describeCell(state, cell(c, 2)))).toEqual([
      'Row 3, column 2: coral, Wave along the row, on sand.', 'Row 3, column 3: barnacle, 2 hits left.',
      'Row 3, column 4: teal, tangled in kelp.', 'Row 3, column 5: anchor.', 'Row 3, column 6: Moonstone.', 'Row 3, column 7: open water.',
    ]);
  });
  it('describes a move', () => {
    const four = board({ '0,0': 'd.', '1,0': 'd.', '2,0': 'f.', '3,0': 'd.', '4,0': 'b.', '2,1': 'd.' });
    expect(describeSteps(applyMove(four, mv(2, 1, 2, 0)).steps)).toMatch(/^Matched 4 violet\. A Wave appears\. .*points\./);
    expect(describeSteps(applyMove(board({}), mv(0, 0, 1, 0)).steps)).toBe('Not a match. Nothing spent.');
    expect(describeSteps([])).toBe('');
  });
});

it('the public entry loads in plain Node and exports what the spec lists', () => {
  for (const name of [
    'SG_SIZE', 'SG_CELLS', 'SG_RULES_VERSION', 'SG_LEVELS_VERSION', 'NO_GLASS', 'SG_GLASS', 'SG_POINTS', 'createState', 'applyMove', 'isLegalMove',
    'legalMoves', 'hintMove', 'objectiveStatus', 'starsFor', 'replay', 'withExtraMoves', 'serializeState', 'deserializeState', 'SgCodecError', 'sgSeed',
    'sgRng', 'VOYAGE_LEVELS', 'generateLevel', 'freePlayLevel', 'validateLevel', 'botMove', 'calibrateLevel', 'comfortMoves', 'parseLevelArt',
    'stateFromArt', 'SwapBoard', 'ObjectiveBar', 'MovesPill', 'CurrentMarker', 'SgSettingsRows', 'useSgPrefs', 'useSwapGame', 'SG_HOWTO', 'objectiveLabel',
    'describeCell',
  ]) expect(kit, name).toHaveProperty(name);
});
