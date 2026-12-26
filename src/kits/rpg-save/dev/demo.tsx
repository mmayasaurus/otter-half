// The gate in each of its states, on a made-up campaign. Needs no session.
//   /src/kits/rpg-save/dev/demo.html?state=ready|none|loading|update&theme=dark
import { StrictMode, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Button, Card, EmptyState, Screen, Section, Stack, UiRoot } from '@/core/ui';
import { RpgGate, useCampaign, useExpedition, useMaterials, useParty, useReachable, useSteps, useTogetherGate, useYarn } from '../index';
import { COLLECTIONS } from '../constants';
import { swapKit, theKit } from '../instance';
import { STRINGS, t } from '../strings';
import { createFakeServer, makeKit, seedCampaign } from '../testing';
import type { TestKit } from '../testing';

const STATES = ['ready', 'none', 'loading', 'update'] as const;
type State = (typeof STATES)[number];

const params = new URLSearchParams(window.location.search);
const theme = params.get('theme');
if (theme) document.documentElement.dataset.theme = theme;

function phone(state: State): TestKit {
  const server = createFakeServer();
  if (state === 'none' || state === 'loading') {
    const kit = makeKit(server.client({ id: 'm-a', name: 'Alder' }));
    if (state === 'loading') Object.assign(kit.env.db, { isLoading: () => true });
    return kit;
  }
  const { a, b } = seedCampaign(server, { level: 6, expedition: true });
  if (state === 'update') server.put(COLLECTIONS.codex, 'fish.new', { v: 99 });
  b.client.env.presence.set({ rpg: 1 });
  return a;
}

const Line = ({ label, children }: { label: string; children: ReactNode }): ReactNode => (
  <div className="flex items-baseline justify-between gap-3">
    <span className="text-ink-2">{label}</span>
    <span className="min-w-0 text-right font-bold">{children}</span>
  </div>
);

function Overview(): ReactNode {
  const { campaign } = useCampaign();
  const party = useParty();
  const steps = useSteps();
  const expedition = useExpedition();
  const { nodes, openRunId } = useReachable();
  const gate = useTogetherGate(openRunId ?? '');
  const mats = useMaterials();
  const yarn = useYarn({ limit: 4 });
  const { rpg } = theKit();
  return (
    <Screen title={STRINGS['gate.title']} back={false}>
      <Stack gap={4}>
        <Section title="The party">
          <Card>
            <Stack gap={2}>
              {[party.me, party.partner].filter((h) => h !== undefined).map((h) => <Line key={h.name} label={h.name}>{h.calling}</Line>)}
              <Line label="Level">{party.level}</Line>
              <Line label="Lines tied">{campaign?.linesTied.length ?? 0}</Line>
              <Line label="Spare Line">{mats['spare-line'] ?? 0}</Line>
            </Stack>
          </Card>
        </Section>
        <Section title="Steps">
          <Card><p>{steps.freeNow ? STRINGS['steps.free'] : t('steps.some', { n: steps.banked })}</p></Card>
        </Section>
        <Section title="The way on">
          <Card>
            <Stack gap={3}>
              <Line label="Behind you">{expedition?.path.length ?? 0}</Line>
              <Line label="This moment">{openRunId ? gate.state : 'nothing open'}</Line>
              {openRunId
                ? <Button block onClick={() => void rpg.finishRun(openRunId, { result: 'cleared', took: ['m-a', 'm-b'], bundle: { mats: { 'spare-line': 2 } } })}>Finish it</Button>
                : nodes.map((n) => <Button key={n.id} block variant="secondary" onClick={() => void rpg.openNode(expedition!.id, n.id)}>{`Go on: ${n.kind}`}</Button>)}
            </Stack>
          </Card>
        </Section>
        {yarn.length > 0 && <Section title="The Yarn"><Card><Stack gap={2}>{yarn.map((y) => <p key={y.id}>{y.kind}</p>)}</Stack></Card></Section>}
      </Stack>
    </Screen>
  );
}

function Demo(): ReactNode {
  const [state, setState] = useState<State>(() => STATES.find((s) => s === params.get('state')) ?? 'ready');
  const [shown, setShown] = useState<State | null>(null);
  if (shown !== state) {
    swapKit(phone(state));
    setShown(state);
    return null;
  }
  return (
    <div className="flex h-dvh flex-col bg-bg text-ink">
      <div className="relative min-h-0 flex-1 overflow-hidden" key={state}>
        <RpgGate whenNone={<Screen title={STRINGS['gate.title']} back={false}><EmptyState icon="🦦" title="No Tender yet" body="A feature shows its own first screen here." /></Screen>}>
          <Overview />
        </RpgGate>
      </div>
      {!params.has('bare') && (
        <nav aria-label="States" className="flex flex-wrap justify-center gap-2 border-t border-line p-3">
          {STATES.map((s) => <Button key={s} size="sm" variant={s === state ? 'primary' : 'ghost'} onClick={() => setState(s)}>{s}</Button>)}
        </nav>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><UiRoot /><Demo /></StrictMode>);
