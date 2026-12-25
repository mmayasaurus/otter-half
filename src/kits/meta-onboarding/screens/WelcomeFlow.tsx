// The little router behind /welcome and /welcome/*. The gate has already decided that the path may show.
import { useEffect, type ComponentType, type ReactElement } from 'react';
import { useBasketDocs, useCrew } from '../hooks';
import { useEnv } from '../ports';
import { Aboard } from './Aboard';
import { Adrift } from './Adrift';
import { BasketOpen } from './BasketOpen';
import { BasketPack } from './BasketPack';
import { ConfirmPage } from './ConfirmSheet';
import { Crates } from './Crates';
import { FirstQuestion } from './FirstQuestion';
import { Invite } from './Invite';
import { RaftKeyDay } from './RaftKeyDay';
import { Hello, OtterStep, RaftName, You } from './Setup';

/** The packer packs, the other one opens. */
function Basket(): ReactElement | null {
  const crew = useCrew();
  const { loading } = useBasketDocs(crew?.raft.firstAboard);
  if (!crew || loading) return null; // the packer's fields start from what is stored
  return crew.raft.me === crew.raft.firstAboard ? <BasketPack key={crew.raft.id} /> : <BasketOpen />;
}
const SCREENS: Record<string, ComponentType> = {
  '': Hello, you: You, otter: OtterStep, raft: RaftName, invite: Invite, basket: Basket, aboard: Aboard,
  confirm: ConfirmPage, crates: Crates, 'raft-key': RaftKeyDay, 'first-question': FirstQuestion, adrift: Adrift,
};

export function WelcomeFlow(): ReactElement | null {
  const env = useEnv();
  const { path } = env.nav.useLocation();
  const step = path.split('/')[2] ?? '';
  const Current = Object.hasOwn(SCREENS, step) ? SCREENS[step] : undefined;
  useEffect(() => { if (!Current && path.startsWith('/welcome')) env.nav.go('/welcome', { replace: true }); }, [Current, path, env]);
  return Current ? <Current key={step} /> : null;
}
