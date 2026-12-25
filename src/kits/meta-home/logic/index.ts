// The Float's pure logic, one import for the rest of the kit and the tests.
export { bottleCopy } from './bottleCopy';
export { orderCards, pruneDismissed } from './cards';
export { allDockActions, BUILT_IN_DOCK, DEFAULT_DOCK_WISHES, moveDockEntry, resolveDock } from './dock';
export { hash32, pickStable } from './hash';
export { napActive, partnerView, TOUCH_POSE } from './partnerView';
export { defaultSeason, msToNextBoundary, sceneTint, timeOfDayAt } from './scene';
export { fill, listJoin, replayCaption, t, touchList, TOUCH_ORDER, tv } from './text';
export { isComplete, pillarOf, PILLAR_ORDER, selectTodaySet } from './todaySet';
export type { TodayEntry } from './todaySet';
export { createTouchEngine } from './touchEngine';
export type { TouchEngine, TouchEngineDeps, TouchNoticeOut } from './touchEngine';
export { advanceCursor, appendSeq, CODE_TOUCH, TOUCH_CODE, touchDayId, unplayedTouches } from './touchLog';
export type { ReplayPlan } from './touchLog';
export { IDLE, touchReducer } from './touchReducer';
export type { TouchEvent } from './touchReducer';
export { tuckDecision } from './tuck';
export { EMPTY_ME, nextCoach, nextFloat, nextRollover, normalizeFloat, normalizeMe, seaState, staleTouchDays } from './docs';
export type { FloatInput, SeaState } from './docs';
