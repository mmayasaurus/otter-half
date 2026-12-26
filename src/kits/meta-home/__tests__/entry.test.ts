// @vitest-environment happy-dom
import { expect, it } from 'vitest';

it('the public entry loads against the real facades and installs the live platform', async () => {
  const kit = await import('../index');
  const { port } = await import('../port');
  expect(Object.keys(kit)).toEqual(expect.arrayContaining([
    'HomeScreen', 'TouchHost', 'HomeSettingsSection', 'sendTouch', 'useTouchStatus', 'useIncomingTouch', 'OtterPair', 'TodayRow',
    'QuickDock', 'TouchWheel', 'configureHome', 'selectTodaySet', 'orderCards', 'tuckDecision', 'partnerView', 'sceneTint',
    'resolveDock', 'bottleCopy', 'unplayedTouches', 'touchReducer', 'createTouchEngine',
  ]));
  for (const piece of Object.values(port().ui)) expect(piece).toBeTruthy();
  expect(port().me()).toBeNull();
}, 240_000);
