// Draw the word (spec 3.2 "pad"). The time limit locks the page and never throws anything away.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useMySetting } from '@/core/services';
import { Button, PartnerGate } from '@/core/ui';
import { usePartner } from '@/core/sdk';
import { DrawPad, emptyDrawing, isBlank } from '@/kits/party-canvas-kit';
import type { Drawing } from '@/kits/party-canvas-kit';
import { KEY, TIMER_MS } from '../config';
import type { TimerSetting } from '../config';
import { keepDeviceDrawing, readDeviceDrawing } from '../store/draft';
import type { PickedWord } from '../store/draft';
import { PageWidth, PaperSkeleton } from '../ui/Page';
import type { Frame } from '../ui/Page';
import { WordHeader } from '../ui/WordHeader';

export function useTimerMs(): number | undefined {
  const [timer] = useMySetting<TimerSetting>(KEY.timer, 'standard');
  return TIMER_MS[timer];
}
export function useShortScreen(): boolean {
  const [short, setShort] = useState(() => window.innerHeight < 700);
  useEffect(() => {
    const read = (): void => setShort(window.innerHeight < 700);
    window.addEventListener('resize', read);
    return () => window.removeEventListener('resize', read);
  }, []);
  return short;
}

/** The drawing on the page, restored from this device and kept there on every change. */
export function useDeviceDrawing(rid: string): [Drawing | null, (d: Drawing) => void, { current: Drawing | null }] {
  const [state, setState] = useState<{ rid: string; drawing: Drawing } | null>(null);
  const latest = useRef<Drawing | null>(null);
  useEffect(() => {
    let live = true;
    latest.current = null;
    void readDeviceDrawing(rid).then((d) => {
      if (!live || latest.current) return;
      latest.current = d ?? emptyDrawing(1);
      setState({ rid, drawing: latest.current });
    });
    return () => { live = false; };
  }, [rid]);
  const change = (d: Drawing): void => {
    latest.current = d;
    setState({ rid, drawing: d });
    void keepDeviceDrawing(rid, d);
  };
  return [state?.rid === rid ? state.drawing : null, change, latest];
}

export function PadView({ word, rid, frame, locked, menu, onLock, onBack, onSend }: {
  word: PickedWord; rid: string; frame: Frame; locked: boolean; menu: ReactNode;
  onLock(): void; onBack(): void; onSend(d: Drawing): Promise<void>;
}) {
  const partner = usePartner();
  const [drawing, change, latest] = useDeviceDrawing(rid);
  const [timeUp, setTimeUp] = useState(false);
  const [busy, setBusy] = useState(false);
  const maxMs = useTimerMs();
  const short = useShortScreen();
  const blank = !drawing || isBlank(drawing);
  const over = timeUp || Boolean(maxMs && drawing && !blank && drawing.ms >= maxMs);

  const send = async (): Promise<void> => {
    const page = latest.current;
    if (!page || isBlank(page) || busy) return;
    setBusy(true);
    try {
      await onSend(page);
    } finally {
      setBusy(false);
    }
  };
  return frame({
    menu,
    footer: partner ? (
      <div className="flex gap-2">
        {!locked && blank && <Button variant="secondary" onClick={onBack}>Back to words</Button>}
        <Button className="flex-1" size="lg" disabled={blank} loading={busy} onClick={() => void send()}>Send</Button>
      </div>
    ) : <PartnerGate compact title="Keep drawing" body="Your page stays right here. Sending it takes a second otter." />,
    children: (
      <div className="flex flex-col gap-2">
        <WordHeader word={word} />
        <p className="text-center text-sm font-semibold text-ink-2" aria-live="polite">
          {over ? 'Time. Send it as it is.' : blank ? "No letters or numbers; that's what the blanks are for." : '\u00a0'}
        </p>
        <PageWidth>
          {drawing ? (
            <DrawPad value={drawing} onChange={change} aspect={1} toolbar={short ? 'minimal' : 'full'}
              constraints={maxMs ? { maxMs } : undefined} onStrokeStart={onLock} label={`Drawing page for ${word.text}`}
              onLimit={(l) => { if (l === 'time') setTimeUp(true); }} />
          ) : <PaperSkeleton line="Opening your page." />}
        </PageWidth>
      </div>
    ),
  });
}
