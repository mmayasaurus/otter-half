import { useEffect, useRef, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { useConnection } from '@/core/sdk';
import { WaveLanding, setMySide, type Keepsake } from '@/kits/us-common-kit';
import { DriftwoodProvider, useAbout, useDriftwood } from './hooks';
import { kidOf, pairIdOf } from './ids';
import { KeepsakeScreen } from './KeepsakeScreen';
import { lineToMirror } from './logic';
import { EditMemoryForm, NewMemoryForm, mayEdit } from './MemoryForm';
import { bareRef, chipOf } from './model';
import { PhotoViewer } from './PhotoViewer';
import { report } from './store';
import { Timeline } from './Timeline';
import { Tucked } from './Tucked';
import { Vault } from './Vault';
import { TodayScreen } from './WashedUp';

export default function App(): ReactElement {
  return (
    <DriftwoodProvider>
      <Chores />
      <WaveLanding />
      <Routes />
    </DriftwoodProvider>
  );
}

function Routes(): ReactElement | null {
  const nav = useNav();
  const only = nav.match('/only/:chip');
  const memory = nav.match('/memory/:id');
  const edit = nav.match('/memory/:id/edit');
  const laugh = nav.match('/laugh/:id');
  const keepsake = nav.match('/keepsake/:kid');
  const photo = nav.match('/keepsake/:kid/photo/:n');
  const vault = nav.match('/vault');
  const adding = nav.match('/vault/add');

  if (nav.match('/')) return <Timeline chip="all" />;
  if (only) return <Timeline chip={chipOf(only.chip)} />;
  if (nav.match('/today')) return <TodayScreen />;
  if (nav.match('/new')) return <NewMemoryForm />;
  if (edit) return <EditRoute key={edit.id} id={edit.id ?? ''} />;
  if (memory) return <KeepsakeScreen key={memory.id} kid={kidOf(bareRef('memory', memory.id ?? ''))} />;
  if (laugh) return <KeepsakeScreen key={laugh.id} kid={kidOf(bareRef('laugh', laugh.id ?? ''))} />;
  if (photo) return <PhotoViewer key={photo.kid} kid={photo.kid ?? ''} start={Number.parseInt(photo.n ?? '0', 10) || 0} />;
  if (keepsake) return <KeepsakeScreen key={keepsake.kid} kid={keepsake.kid ?? ''} />;
  if (vault || adding) return <Vault adding={!!adding} />;
  if (nav.match('/tucked')) return <Tucked />;
  return <Elsewhere to="/" />;
}

function Elsewhere({ to }: { to: string }): null {
  const { go } = useNav();
  useEffect(() => go(to, { replace: true }), [go, to]);
  return null;
}

/** Only the author edits; everyone else lands on the memory itself. */
function EditRoute({ id }: { id: string }): ReactElement {
  const { byId, ctx, loading } = useDriftwood();
  const kid = kidOf(bareRef('memory', id));
  const { meta } = useAbout(kid);
  const k: Keepsake | undefined = byId.get(kid);
  if (k && meta && mayEdit(k, meta, ctx.me.id)) return <EditMemoryForm k={k} meta={meta} />;
  if (!k || (!meta && loading)) return <KeepsakeScreen kid={kid} />;
  return <Elsewhere to={`/memory/${encodeURIComponent(id)}`} />;
}

/** What the feature does in the background while it is open. */
function Chores(): null {
  const { outbox, waiting, byId, pairs, ctx } = useDriftwood();
  const { online } = useConnection();
  // Send waiting photos when something is waiting, when the connection returns,
  // when a keepsake shows up, and on a new day (the server takes only so many a day).
  const pending = waiting.filter((i) => !i.failed).length;
  useEffect(() => {
    if (pending > 0 && online) outbox.run().catch(report('sending photos'));
  }, [outbox, pending, online, byId, ctx.today]);

  // Once a side of mine is open to both, the keepsake itself carries it (4.6), so other features can show it.
  const mirrored = useRef(new Set<string>());
  useEffect(() => {
    if (pairs.size === 0) return;
    for (const k of byId.values()) {
      const P = pairs.get(pairIdOf(k.id));
      const line = P ? lineToMirror(k, P, ctx.me.id) : null;
      if (line === null) continue;
      const key = `${k.id}/${line}`;
      if (mirrored.current.has(key)) continue;
      mirrored.current.add(key);
      setMySide(k.source, line).catch((e: unknown) => {
        mirrored.current.delete(key);
        report('mirroring a side')(e);
      });
    }
  }, [pairs, byId, ctx.me.id]);
  return null;
}
