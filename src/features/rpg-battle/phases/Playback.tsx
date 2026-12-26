import type { JSX } from 'react';
import { Button, SegmentedControl } from '@/core/ui';
import { say, T } from '../strings';
import { PhaseBody, PhaseFooter } from './frame';

export interface PlaybackProps {
  title: string; lines: readonly { key: string; text: string }[]; digest: readonly string[] | null; speed: 1 | 2; onSpeed(s: 1 | 2): void;
  calm: boolean; holding: boolean; over: boolean; onNext(): void; onSkip(): void; onGoOn(): void;
}
const VISIBLE = 4;
/** What is happening, in words, while it happens above. */
export function Playback(p: PlaybackProps): JSX.Element {
  const shown = p.lines.slice(-VISIBLE);
  return (
    <PhaseBody label={say(T.logTitle)}>
      <h2 className="font-display text-base font-semibold text-ink-2">{p.title}</h2>
      {p.digest ? <ul className="flex flex-col gap-2 text-[1.0625rem] leading-snug">{p.digest.map((t) => <li key={t}>{t}</li>)}</ul> : (
        <ol className="rpgb-log" aria-live="polite" aria-relevant="additions">
          {shown.map((l, i) => <li key={l.key} data-new={i === shown.length - 1 || undefined}>{l.text}</li>)}
        </ol>
      )}
      <PhaseFooter>
        {p.over && (p.digest || p.calm) ? <Button block size="lg" onClick={p.onGoOn}>{say(T.onward)}</Button> : p.calm ? (
          <div className="flex gap-2"><Button block size="lg" className="flex-1" disabled={!p.holding} onClick={p.onNext}>{say(T.nextUp)}</Button><Button variant="secondary" size="lg" onClick={p.onSkip}>{say(T.skip)}</Button></div>
        ) : (
          <div className="flex items-center gap-2">
            <div className="flex-1"><SegmentedControl label={say(T.speed)} options={[{ value: '1', label: '1x' }, { value: '2', label: '2x' }]} value={String(p.speed) as '1' | '2'} onChange={(v) => p.onSpeed(v === '2' ? 2 : 1)} /></div>
            <Button variant="secondary" size="lg" className="flex-1" onClick={p.onSkip}>{say(T.skip)}</Button>
          </div>
        )}
      </PhaseFooter>
    </PhaseBody>
  );
}
