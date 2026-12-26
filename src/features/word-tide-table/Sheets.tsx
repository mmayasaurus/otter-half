// The settings and how-to sheets, opened from Today and from every bite.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { Sheet, Switch } from '@/core/ui';
import { HowToSheet, useHowTo, WordPrefsSection } from '@/kits/word-play-kit';
import { DuoSettings } from '@/kits/word-duo-kit';
import { HowToArt } from './art';
import { HOW_TO } from './content';
import { useRevealLetters } from './store';
import type { Bite } from './types';

export function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }): ReactElement {
  const [letters, setLetters] = useRevealLetters();
  return (
    <Sheet open={open} onClose={onClose} title="Settings">
      <div className="flex flex-col gap-6 pb-2">
        <p className="text-ink-2">In calm mode Tangle has no clock. It scores by nudges and your result wears a leaf.</p>
        <WordPrefsSection />
        <Switch
          label="Show letters in the reveal" description="Start with the words showing, not just the marks."
          value={letters} onChange={(on) => void setLetters(on)}
        />
        <DuoSettings />
      </div>
    </Sheet>
  );
}

/**
 * The kit's `useHowTo`, for slow phones: it opens the sheet after 400 ms, which can be before the phone has read that
 * the player saw it long ago. When that news arrives, a sheet nobody asked for leaves again.
 */
export function useGuide(id: string): { open: boolean; show: () => void; hide: () => void } {
  const { open, show, hide, firstVisit } = useHowTo(id);
  const [asked, setAsked] = useState(false);
  return {
    open: open && (asked || firstVisit),
    show: () => {
      setAsked(true);
      show();
    },
    hide: () => {
      setAsked(false);
      hide();
    },
  };
}

export function HowTo({ topic, open, onClose }: { topic: 'table' | Bite; open: boolean; onClose: () => void }): ReactElement {
  const { title, steps } = HOW_TO[topic];
  return (
    <HowToSheet
      title={title} open={open} onClose={onClose} legend={topic === 'code'}
      steps={steps.map(({ art, text }) => ({ text, art: <HowToArt art={art} /> }))}
    />
  );
}
