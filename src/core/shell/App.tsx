// App entry rendered by src/main.tsx.
//
// INTERIM: while the other core areas are still landing, this file is a small self-contained feature host
// (no UI-kit imports) so that features can already be opened at /f/<id>. The full shell lives in ./Root.tsx and
// takes over here as soon as everything it imports exists.
import { lazy, Suspense, useMemo, type ComponentType, type LazyExoticComponent } from 'react';
import { Link, useLocation } from 'wouter';
import { useSession } from '@/core/sdk';
import { useFeatures, type Feature } from '@/core/registry';
import { ErrorBoundary } from './host/ErrorBoundary';

const cache = new Map<string, LazyExoticComponent<ComponentType<any>>>();
function lazyFor(feature: Feature) {
  let comp = cache.get(feature.id);
  if (!comp) cache.set(feature.id, (comp = lazy(feature.load)));
  return comp;
}

function Note({ children }: { children: React.ReactNode }) {
  return <div style={{ padding: 24, fontFamily: 'system-ui, sans-serif' }}>{children}</div>;
}

export function App() {
  const session = useSession();
  const [path] = useLocation();
  const { features, loading } = useFeatures();
  const id = path.match(/^\/f\/([^/]+)/)?.[1] ?? null;
  const feature = useMemo(() => features.find((f) => f.id === id), [features, id]);

  if (session.status === 'loading' || loading) return <Note>Opening Otter Half…</Note>;
  if (session.status !== 'ready') return <Note>Signed out. The onboarding screens are being built; in development, open any address with #devtoken=… to sign in.</Note>;
  if (id && !feature) return <Note>No feature is registered as “{id}”.</Note>;
  if (feature) {
    const Feature = lazyFor(feature);
    return (
      <ErrorBoundary key={feature.id} resetKey={path} fallback={(error) => <Note>{feature.title} crashed: {error.message}</Note>}>
        <Suspense fallback={<Note>Loading {feature.title}…</Note>}>
          <Feature />
        </Suspense>
      </ErrorBoundary>
    );
  }
  return (
    <Note>
      <h1>Otter Half</h1>
      <p>The app shell is being built. Features registered so far:</p>
      <ul>
        {features.map((f) => (
          <li key={f.id}>
            <Link href={`/f/${f.id}`}>{f.icon} {f.title}</Link>
          </li>
        ))}
      </ul>
    </Note>
  );
}

export default App;
