// Forage: one switch over the paths below /f/pet-goals.
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { Button, EmptyState, Screen } from '@/core/ui';
import { useCovePresence } from '@/kits/pet-cove-kit';
import GoalDetail from './screens/GoalDetail';
import GoalEditor from './screens/GoalEditor';
import Ideas from './screens/Ideas';
import Today from './screens/Today';
import Tucked from './screens/Tucked';

export default function App(): ReactNode {
  const nav = useNav();
  useCovePresence();
  if (nav.match('/')) return <Today />;
  if (nav.match('/new')) return <GoalEditor key={`new?${nav.query.toString()}`} />;
  const edit = nav.match('/goal/:id/edit');
  if (edit) return <GoalEditor key={edit.id} goalId={edit.id} />;
  const goal = nav.match('/goal/:id');
  if (goal) return <GoalDetail key={goal.id} goalId={goal.id} />;
  // Back from a goal that was opened by a link goes one level up, and there is no list of goals but Today.
  if (nav.match('/goal')) return <ToToday />;
  if (nav.match('/ideas')) return <Ideas />;
  if (nav.match('/tucked')) return <Tucked />;
  return (
    <Screen title="Forage">
      <EmptyState icon="🌊" title="Only open water here" body="That page drifted off somewhere." action={<Button onClick={() => nav.go('/', { replace: true })}>Back to Forage</Button>} />
    </Screen>
  );
}

function ToToday(): ReactNode {
  const nav = useNav();
  useEffect(() => nav.go('/', { replace: true }), [nav]);
  return null;
}
