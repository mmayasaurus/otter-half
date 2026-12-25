// How-to steps outside the arcade shell (shared pools and The Hunt have their own frames).
import type { HowToStep } from '@/kits/arcade-kit';

export function HowTo({ steps }: { steps: readonly HowToStep[] }) {
  return (
    <ol className="flex flex-col gap-4">
      {steps.map((step, i) => (
        <li key={step.title} className="flex gap-3">
          <span aria-hidden="true" className="flex size-8 flex-none items-center justify-center rounded-pill bg-tone-soft font-display text-tone nums">{i + 1}</span>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-ink">{step.title}</p>
            <p className="text-ink-2">{step.body}</p>
            {step.art && <div className="mt-2">{step.art}</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}
