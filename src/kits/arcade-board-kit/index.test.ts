import { describe, expect, it } from 'vitest';
import * as kit from './index';

describe('the public entry in plain Node', () => {
  it('imports without a DOM and its pure functions run', () => {
    expect(typeof window).toBe('undefined');
    expect(kit.packCells([9, 0, 15, 6, 1], 4)).toBe('kPYQ');
    expect(kit.fitsAt({ cols: 8, rows: 14 }, kit.shapeAt('tee'), 0, 0, () => true)).toBe(true);
    expect(kit.boardTheme()).toBe('day');
    expect(() => kit.playChainPop(3)).not.toThrow();
  });

  it('exports everything the spec promises', () => {
    const promised = `cellIndex cellCoord inBounds neighbors4 neighbors8 hexNeighbors neighborTable floodFill fullRows fullCols
      rowCells colCells compactDown collapseRows PACK_FORMAT PackError packCells unpackCells tryUnpackCells packedLength
      DRIFTWOOD_SHAPES SHAPE_SETS SHAPE_TONE makeShape rotateShape shapeAt distinctRotations shapeKey findLibraryShape shapeSize
      rotationShift fitsAt shapeCellsAt anyPlacement findPlacements makeBag fitBoard cellAtPoint hexCellAtPoint cellRect
      cellCenter DRAG_LIFT_PX MIN_TOUCH_CELL dragLift liftedAnchor SEA_TOKENS SEA_TOKEN_ORDER tokenSet tokenLabel drawToken
      tokenSprite prewarmTokens drawPlankCell drawSandCell drawWater drawBoardFrame drawArcadeOtter otterColors
      BOT_OTTER_COLORS otterFrame boardTheme clearSpriteCache chainSemitone chainFrequency playChainPop shakeSpec shakeOffset
      useCalmEffects isCalmEffects setCalmEffects CALM_PREF_KEY particleBudget SeaTokenIcon ScorePop useScorePops
      PackedBoardPreview ShapeIcon CalmEffectsRow BoardKitGallery`.split(/\s+/);
    expect(promised.filter((name) => !(name in kit))).toEqual([]);
  });

  it('takes otter colours from the member', () => {
    const member = { id: 'm1', name: 'Otter One', color: '#E4573D', otter: { fur: '#8A5A3C', belly: '#F0D9B5' }, joinedAt: 0 };
    expect(kit.otterColors(member)).toEqual({ body: '#8A5A3C', belly: '#F0D9B5', accent: '#E4573D' });
  });
});
