import { useEffect } from 'react';
import { useNav } from '@/core/nav';
import { Button, EmptyState } from '@/core/ui';
import { RpgGate, rpgLinks } from '@/kits/rpg-save';
import { RpgScreen } from '@/kits/rpg-ui';
import { Camp, useOpenPath } from './Camp';
import { Evening } from './Evening';
import { Shelf } from './Shelf';
import { t } from './strings';

function NoCampaign() {
  const open = useOpenPath();
  return (
    <RpgScreen title={t('title.shelf')}>
      <EmptyState icon="🫖" title={t('none.title')} body={t('none.body')} action={<Button onClick={() => open(rpgLinks.hub())}>{t('none.button')}</Button>} />
    </RpgScreen>
  );
}

function Routes() {
  const nav = useNav();
  const camp = nav.match('/r/:runId');
  const festival = nav.match('/evening/:runId');
  const kept = nav.match('/night/:runId');
  const known = camp ?? festival ?? kept ?? nav.match('/');
  useEffect(() => { if (!known) nav.go('/', { replace: true }); });
  // the key starts every stop afresh when one leads to another
  if (camp) return <Camp key={camp.runId} runId={camp.runId!} kind="camp" />;
  if (festival) return <Camp key={`e.${festival.runId}`} runId={festival.runId!} kind="festival" />;
  if (kept) return <Evening key={kept.runId} runId={kept.runId!} />;
  return known ? <Shelf /> : null;
}

export default function App() {
  return <RpgGate whenNone={<NoCampaign />}><Routes /></RpgGate>;
}
