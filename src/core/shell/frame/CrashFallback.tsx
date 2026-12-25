// What the app shows instead of a white page when a shell screen (or the whole app) throws.
// Deliberately built from plain elements: it must render even if the UI kit itself is what broke.
import { go } from '@/core/nav';

export function CrashFallback({ error, onRetry, standalone = false }: { error: Error; onRetry: () => void; standalone?: boolean }) {
  return (
    <div role="alert" className="flex h-full flex-col items-center justify-center gap-4 bg-bg px-6 pt-safe pb-safe text-center text-ink">
      <img src="/favicon.svg" alt="" width={88} height={88} className="rounded-[1.6rem]" />
      <h1 className="font-display text-2xl font-semibold">This screen sprang a leak</h1>
      <p className="max-w-[19rem] text-ink-2">Nothing is lost — everything you saved is safe. Try again, or start from Home.</p>
      <div className="mt-1 flex w-full max-w-[18rem] flex-col gap-2.5">
        <button type="button" onClick={onRetry} className="min-h-12 rounded-pill bg-primary px-5 font-extrabold text-primary-ink">
          Try again
        </button>
        <button
          type="button"
          onClick={() => {
            if (standalone) window.location.assign('/');
            else {
              go('/', { replace: true });
              onRetry();
            }
          }}
          className="min-h-12 rounded-pill border border-line-strong bg-surface px-5 font-extrabold text-ink"
        >
          {standalone ? 'Reload Otter Half' : 'Back to Home'}
        </button>
      </div>
      {import.meta.env.DEV && (
        <pre className="mt-3 max-h-40 w-full overflow-auto rounded-control bg-surface-2 p-3 text-left text-xs text-ink-2">{String(error.stack ?? error.message)}</pre>
      )}
    </div>
  );
}
