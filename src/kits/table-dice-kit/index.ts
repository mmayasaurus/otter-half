// table-dice-kit — the public entry. Nothing outside this file is part of the kit's API; see README.md.

// Constants and types
export { BLANK, HIDDEN, MAX_DICE, MAX_SIDES, MIN_SIDES } from './types';
export type {
  DiceRollEvent, DiceSkin, DiceSkinId, LuckLineId, LuckOptions, LuckStats, RollRecord, SeatLuck,
} from './types';

// Rolling (pure)
export { countFaces, isDoubles, rerollUnheld, rollDice, sumDice } from './dice';

// Records and text
export { collectRolls, describeRoll, diceText, rollEvent, rollLabel } from './records';
export { DICE_COPY } from './copy';

// Luck
export { luckStats, ofAKindChance } from './luck';
export { luckReport } from './report';

// Components
export { Die } from './Die';
export type { DieProps } from './Die';
export { DiceTray } from './DiceTray';
export type { DiceTrayProps } from './DiceTray';
export { RollButton } from './RollButton';
export type { RollButtonProps } from './RollButton';
export { PipFace } from './PipFace';
export type { PipFaceProps } from './PipFace';
export { RollHistory, RollsButton } from './RollHistory';
export type { RollHistoryProps, RollsButtonProps } from './RollHistory';
export { DiceSkinPicker } from './DiceSkinPicker';

// Skins and settings
export { DICE_SKINS, diceSkin } from './skins';
export { useDiceNumerals, useMyDiceSkin } from './settings';
