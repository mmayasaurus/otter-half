// The Float: one thumb-scroll that answers "what is here for me today" (spec 3.4).
import './float.css';
import { Component, memo, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { LABEL } from '@/core/copy';
import { Button } from '@/core/ui';
import { HOME } from './config';
import { t } from './logic';
import { SystemCardProbes, TodayProbes } from './model/probes';
import { HomeModelProvider, useBuildHomeModel } from './model/useHomeModel';
import { useReplay } from './model/useReplay';
import { port } from './port';
import type { Person } from './port';
import { AtSeaChip, useSeaLine } from './sections/AtSeaChip';
import { CardStack } from './sections/CardStack';
import { Coach } from './sections/Coach';
import { Greeting } from './sections/Greeting';
import { Header } from './sections/Header';
import { OtterPair } from './sections/OtterPair';
import { PawHoldSection } from './sections/PawHoldSection';
import { QuickDock } from './sections/QuickDock';
import { TideSection } from './sections/TideSection';
import { TodayRow } from './sections/TodayRow';
import { TouchSection } from './sections/TouchSection';
import { WaitingSection } from './sections/WaitingSection';
import { WakeSection } from './sections/WakeSection';
import { WelcomeSlot } from './sections/WelcomeSlot';
import { DockEditor } from './sheets/DockEditor';
import { MyDaySheet } from './sheets/MyDaySheet';
import { TideSheet } from './sheets/TideSheet';
import { floatShown } from './touch/stage';
import { TouchWheel } from './touch/TouchWheel';
import { useTouchCaption } from './touch/useCaption';
import type { HomeWiring } from './types';
import { freezeWiring, homeLinks } from './wiring';

const NO_CARDS: NonNullable<HomeWiring['systemCards']> = [];

class Snag extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  componentDidCatch(error: unknown): void {
    console.error('[meta-home] the Float failed', error);
  }
  render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="font-display text-[1.4rem] font-semibold text-ink">{t('error.float')}</p>
        <Button onClick={() => this.setState({ failed: false })}>{LABEL.tryAgain}</Button>
        <Button variant="ghost" onClick={() => port().go(homeLinks().hub)}>{t('error.hub')}</Button>
      </div>
    );
  }
}

/** Reads touch captions and at-sea changes aloud (spec 9). On its own, so that a caption draws nothing else again. */
function LiveLine() {
  const seaLine = useSeaLine();
  const caption = useTouchCaption();
  return <p className="sr-only" aria-live="polite">{caption ?? seaLine ?? ''}</p>;
}

// The public three stay plain functions; here they draw again only when the model changes.
const Otters = memo(OtterPair);
const Today = memo(TodayRow);
const DockRow = memo(QuickDock);

/** The screen at '/'. Draws nothing until there is a session. */
export function HomeScreen() {
  const me = port().useMe();
  return me ? <Snag><Float key={me.id} me={me} /></Snag> : null;
}

function Float({ me }: { me: Person }) {
  const p = port();
  const { systemCards = NO_CARDS } = freezeWiring();
  const model = useBuildHomeModel(me);
  const { features } = p.useFeatures();
  const top = useRef<HTMLDivElement>(null);
  const { open } = model;
  const paired = model.partner !== null;

  useEffect(() => {
    floatShown.set(true);
    return () => floatShown.set(false);
  }, []);

  // ?touches=1 / ?wheel=1 / ?myday=1 / ?dock=edit: acted on once, then taken out of the address
  const search = p.useSearch();
  const atOnce = useRef(false);
  const query = new URLSearchParams(search);
  if (query.get('touches') === '1') atOnce.current = true;
  useEffect(() => {
    const q = new URLSearchParams(search);
    const asked = { touches: q.get('touches') === '1', wheel: q.get('wheel') === '1', myday: q.get('myday') === '1', dock: q.get('dock') === 'edit' };
    if (!Object.values(asked).some(Boolean)) return;
    if (asked.touches) top.current?.scrollIntoView({ block: 'start' });
    if (asked.wheel && paired) open('wheel');
    else if (asked.myday) open('myday');
    else if (asked.dock) open('dock');
    for (const key of Object.keys(asked)) q.delete(key);
    const rest = q.toString();
    p.go(rest ? `/?${rest}` : '/', { replace: true });
  }, [search, paired, open, p]);

  useReplay({ max: model.welcome.active ? HOME.REPLAY_MAX_WELCOME : HOME.REPLAY_MAX, atOnce: atOnce.current });

  const { Blocks } = p.ui;
  return (
    <HomeModelProvider value={model}>
      <TodayProbes features={features} />
      <SystemCardProbes hooks={systemCards} />
      <div ref={top} data-testid="float" data-tucked={model.dimmed ? 'true' : undefined} className="mh-root min-h-full text-ink">
        <div className="mx-auto flex w-full max-w-[34rem] flex-col gap-3 px-4 pb-6 pt-safe-1">
          <h1 className="sr-only">{t('title.float')}</h1>
          <LiveLine />
          <Header />
          <div className="relative">
            <Otters />
            <AtSeaChip />
          </div>
          <Coach id="otters" />
          <Greeting />
          <WelcomeSlot />
          <TouchSection />
          <PawHoldSection />
          <WaitingSection />
          <Today />
          <TideSection />
          <CardStack />
          <WakeSection />
          <div className="flex flex-col gap-3 empty:hidden"><Blocks slot="home.bottom" /></div>
          <DockRow />
          <footer className="flex justify-center pt-1">
            <button type="button" onClick={() => p.go(homeLinks().settings)} className="min-h-11 rounded-control px-4 font-bold text-ink-2 underline decoration-line-strong underline-offset-4">{t('footer.locker')}</button>
          </footer>
        </div>
      </div>
      <MyDaySheet />
      <TideSheet />
      <DockEditor open={model.sheet === 'dock'} onClose={model.close} />
      <TouchWheel open={model.sheet === 'wheel'} onClose={model.close} />
    </HomeModelProvider>
  );
}
