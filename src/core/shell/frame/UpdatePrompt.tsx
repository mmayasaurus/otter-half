// "A fresh version is ready" — appears above the tab bar when the service worker has a newer build.
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Sparkles } from 'lucide-react';
import { Button } from '@/core/ui';
import { applyUpdate, useUpdateState } from '../pwa/sw';

export function UpdatePrompt() {
  const state = useUpdateState();
  const [later, setLater] = useState(false);
  const open = state !== 'none' && !later;
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="update"
          role="status"
          initial={{ y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 24, opacity: 0 }}
          className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-3"
        >
          <div className="pointer-events-auto flex w-full max-w-[26rem] items-center gap-3 rounded-card border border-line bg-surface py-2.5 pl-4 pr-2.5 shadow-pop">
            <Sparkles size={20} aria-hidden="true" className="shrink-0 text-shell" />
            <p className="min-w-0 flex-1 text-sm font-bold leading-snug text-ink">
              A fresh version of Otter Half is ready.
              <span className="block font-semibold text-ink-2">Refreshing keeps everything where it is.</span>
            </p>
            <div className="flex shrink-0 flex-col gap-1">
              <Button size="sm" loading={state === 'applying'} onClick={applyUpdate}>Refresh</Button>
              <Button size="sm" variant="ghost" onClick={() => setLater(true)}>Later</Button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
