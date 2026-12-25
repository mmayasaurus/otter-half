// Tide Question — home: today's question first, then what else has washed up, without any sense of a backlog.
import { useEffect, useRef } from 'react';
import type { ReactElement } from 'react';
import { motion } from 'motion/react';
import { BookOpen, ChevronRight, Settings2 } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useMySetting } from '@/core/services';
import { Button, Card, IconButton, ListRow, Screen, Section, Stack, formatDay } from '@/core/ui';
import { DayPanel } from './DayPanel';
import { DayRow } from './Rows';
import { SET_INTRO_SEEN, dayPath } from './model';
import { useTide } from './tide';

const READY_MAX = 3;
const ASHORE_MAX = 3;

export function Home(): ReactElement {
  const { today, days, loaded, shelves, partnerName, count } = useTide();
  const nav = useNav();
  const [introSeen, setIntroSeen] = useMySetting<boolean>(SET_INTRO_SEEN, false);
  const ready = shelves.ready.filter((d) => d.day !== today).slice(0, READY_MAX);
  const ashore = shelves.ashore.slice(0, ASHORE_MAX);
  const drift = shelves.driftOpen.length + shelves.driftTucked.length > 0;
  const firstTime = loaded && !introSeen && !days.some((d) => d.day < today);

  return (
    <DayPanel key={today} dayId={today}>
      {({ content, footer }) => (
        <Screen
          title="Tide Question" footer={footer}
          actions={<>
            <IconButton label="Past questions" icon={BookOpen} onClick={() => nav.go('/history')} />
            <IconButton label="Tide Question settings" icon={Settings2} onClick={() => nav.go('/settings')} />
          </>}
        >
          <Stack gap={5}>
            {firstTime && (
              <Card tone="cove">
                <div className="flex flex-wrap items-center gap-3">
                  <p className="min-w-0 flex-1 basis-48 font-semibold text-ink">One question a day. Answer whenever. They open together.</p>
                  <Button size="sm" variant="secondary" onClick={() => setIntroSeen(true)}>Got it</Button>
                </div>
              </Card>
            )}
            {content}
            {count > 0 && <Lifetime count={count} onOpen={() => nav.go('/history')} />}
            {shelves.early.length > 0 && (
              <Card padded={false}>
                {shelves.early.map((d) => (
                  <ListRow key={d.day} leading="🌅" clamp={false} title={`${partnerName} is already on tomorrow's question`} onClick={() => nav.go(dayPath(d.day))} />
                ))}
              </Card>
            )}
            {ready.map((d) => (
              <Card key={d.day} tone="accent" onClick={() => nav.go(dayPath(d.day))}>
                <span className="flex items-center gap-3">
                  <span className="text-2xl" aria-hidden="true">🐚</span>
                  <span className="min-w-0 flex-1 text-left font-bold text-ink">Two clamshells ready to open · {formatDay(d.day)}</span>
                  <ChevronRight size={20} aria-hidden="true" className="flex-none text-ink-2" />
                </span>
              </Card>
            ))}
            {ashore.length > 0 && (
              <Section
                title="Washed ashore"
                action={(shelves.ashore.length > ASHORE_MAX || drift) && <Button variant="ghost" size="sm" onClick={() => nav.go('/shore')}>See all</Button>}
              >
                <Card padded={false}><ul>{ashore.map((d) => <DayRow key={d.day} day={d} />)}</ul></Card>
              </Section>
            )}
            {drift && <div className="text-center"><Button variant="ghost" size="sm" icon="🪵" onClick={() => nav.go('/shore')}>Driftwood pile</Button></div>}
          </Stack>
        </Screen>
      )}
    </DayPanel>
  );
}

/** The only number there is, and it only goes up. */
function Lifetime({ count, onOpen }: { count: number; onOpen(): void }): ReactElement {
  const still = useReducedMotion();
  const before = useRef(count);
  const grew = count > before.current;
  useEffect(() => {
    before.current = count;
  }, [count]);
  return (
    <button type="button" className="mx-auto flex min-h-11 flex-wrap items-baseline justify-center gap-x-2 rounded-control px-4 py-1" onClick={onOpen}>
      <motion.span
        key={count} className="inline-block font-display text-3xl text-together"
        initial={grew && !still ? { scaleY: 0.6, scaleX: 1.25, y: 6 } : false} animate={{ scaleY: 1, scaleX: 1, y: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 13 }}
      >{count}</motion.span>
      <span className="text-ink-2">{count === 1 ? 'question answered together' : 'questions answered together'}</span>
    </button>
  );
}
