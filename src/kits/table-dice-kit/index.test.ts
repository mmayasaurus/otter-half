import { describe, expect, it } from 'vitest';

// Runs in plain Node: a game's rules import the kit's entry, and a bot's Web Worker imports the rules.
describe('the public entry', () => {
  it('loads and rolls where there is no page', async () => {
    expect(typeof document).toBe('undefined');
    const kit = await import('./index');
    const [dice] = kit.rollDice({ seed: 'otter', n: 0 }, 5);
    expect(dice).toHaveLength(5);
    expect(kit.luckReport(kit.collectRolls([{ n: 1, seat: 0, events: [kit.rollEvent(0, dice)] }])).lines[0]).toEqual({ label: 'Dice rolled', values: ['5', '0'] });
  });

  it('exports every name of the spec and nothing else', async () => {
    expect(Object.keys(await import('./index')).sort()).toEqual([
      'BLANK', 'DICE_COPY', 'DICE_SKINS', 'DiceSkinPicker', 'DiceTray', 'Die', 'HIDDEN', 'MAX_DICE', 'MAX_SIDES', 'MIN_SIDES', 'PipFace',
      'RollButton', 'RollHistory', 'RollsButton', 'collectRolls', 'countFaces', 'describeRoll', 'diceSkin', 'diceText', 'isDoubles',
      'luckReport', 'luckStats', 'ofAKindChance', 'rerollUnheld', 'rollDice', 'rollEvent', 'rollLabel', 'sumDice', 'useDiceNumerals',
      'useMyDiceSkin',
    ]);
  });
});
