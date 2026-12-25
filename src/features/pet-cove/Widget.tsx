// The Cove on the home screen. The card itself belongs to the kit, so every surface shows the same scene.
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { CovePeek } from '@/kits/pet-cove-kit';

export default function Widget(): ReactNode {
  const nav = useNav();
  return <CovePeek variant="card" onOpen={() => nav.open('pet-cove')} />;
}
