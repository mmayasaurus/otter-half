// A bare page for exercising the data layer without the app shell. Only Vite's dev server serves it; nothing
// imports it, so it is never part of a build. Open two tabs at
// /src/core/sdk/dev/index.html#devtoken=<token> (tokens: POST /api/dev/pair) or run ./smoke.mjs.
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as sdk from '@/core/sdk';

const COLL = 'core.bench';

function Bench() {
  const me = sdk.useMe();
  const partner = sdk.usePartner();
  const { docs, loading } = sdk.useCollection<{ text: string }>(COLL);
  const { data: counter } = sdk.useDoc<{ n: number }>('core.bench-counter', 'n');
  const connection = sdk.useConnection();
  const presence = sdk.usePresence();
  const [heard, setHeard] = useState('');
  const send = sdk.useChannel<string>('core.bench', (msg) => setHeard(msg));
  const [photo, setPhoto] = useState<sdk.BlobInfo | null>(null);
  return (
    <main style={{ fontFamily: 'sans-serif', padding: 16 }}>
      <h1>{me.name} &amp; {partner?.name ?? 'nobody yet'}</h1>
      <p id="connection">{connection.online ? 'online' : 'offline'}, {connection.pendingWrites} pending</p>
      <p id="presence">{partner?.name}: {presence.online ? `online at ${presence.at}` : 'away'} {JSON.stringify(presence.state)}</p>
      <p id="counter">{counter?.n ?? 0}</p>
      <p id="heard">{heard}</p>
      <button onClick={() => void sdk.db.add(COLL, { text: `${me.name} ${docs.length + 1}` })}>Add</button>{' '}
      <button onClick={() => void sdk.db.inc('core.bench-counter', 'n', 'n', 1)}>Count</button>{' '}
      <button onClick={() => send(`hello from ${me.name}`)}>Say hello</button>{' '}
      <input
        type="file"
        aria-label="Photo"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void sdk.blobs.upload(file).then(setPhoto);
        }}
      />
      {photo && <img id="photo" src={photo.url} alt="" style={{ display: 'block', maxWidth: 200 }} />}
      <ul>{loading ? 'loading' : docs.map((d) => <li key={d.id}>{d.data?.text}{d.pending ? ' …' : ''}</li>)}</ul>
    </main>
  );
}

function Gate() {
  const { status } = sdk.useSession();
  return status === 'ready' ? <Bench /> : <p id="status">{status}</p>;
}

Object.assign(window, { sdk });
createRoot(document.getElementById('root')!).render(<StrictMode><Gate /></StrictMode>);
