// The battle driver as a hook: starts it with the screen, stops it with the screen, renders what it sees.
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useFlushDrafts, useFollowPresence } from './hooks';
import { theKit } from './instance';
import { sealCtx } from './sealCtx';
import type { BattleDriver } from './types';

export function useBattleDriver(runId: string): BattleDriver {
  useFollowPresence();
  const kit = theKit();
  const { port } = kit.env;
  const openTable = port.useMutual('custom.rpg.open-table');
  const ashore = port.usePartnerAshore();
  const driver = kit.driver(runId);
  const view = useSyncExternalStore(driver.subscribe, driver.view);
  useFlushDrafts(sealCtx('plan', runId));
  useEffect(() => {
    driver.start();
    return () => driver.stop();
  }, [driver]);
  useEffect(() => { driver.refresh(); }, [driver, openTable, ashore]);

  const seated = view.run?.status === 'open';
  useEffect(() => (seated ? kit.enterRun(runId) : undefined), [kit, runId, seated]);

  return useMemo(() => ({
    ...view, plan: { ...view.plan, draft: driver.draft, lock: driver.lock, unlock: driver.unlock },
  }), [view, driver]);
}
