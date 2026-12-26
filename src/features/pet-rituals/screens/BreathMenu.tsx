// The Tide Breath menu: what my partner left, what I left, and breathing alone. Nothing here says when, or whether
// an echo was opened.
import type { ReactNode } from 'react';
import { Waves } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Button, Card, ListRow, Menu, Screen, Section, confirmDialog, toast } from '@/core/ui';
import { Otter, OtterAvatar } from '@/kits/pet-otter-kit';
import { BREATH_COPY } from '../content/breath';
import { LANTERN_COPY } from '../content/lantern';
import { deleteEcho, useEchoes } from '../data/echoes';
import type { Echo } from '../data/echoes';
import { useHeard } from '../data/prefs';
import { warn } from '../data/warn';
import { breathCount, echoLabel } from '../logic/echo';
import { useRitual } from '../ritual';
import { PendingNote } from './shared';

const summary = (e: Echo): string => `${echoLabel(e.totalMs)} · ${breathCount(e.cycles)}`;

export function BreathMenu(): ReactNode {
  const nav = useNav();
  const { me, partner, their, carried } = useRitual();
  const { mine, theirs } = useEchoes();
  const heard = useHeard();
  const play = (id: string): void => nav.go(`/breath/echo/${id}${carried}`);
  const letGo = async (echo: Echo): Promise<void> => {
    const yes = await confirmDialog({ title: BREATH_COPY.letGoAsk, body: partner ? BREATH_COPY.letGoBody : undefined, confirmLabel: BREATH_COPY.letGo, cancelLabel: BREATH_COPY.keepIt });
    if (!yes) return;
    try {
      await deleteEcho(echo, mine);
    } catch (error) {
      warn('letting an echo go', error);
      toast(LANTERN_COPY.hiccup);
    }
  };

  return (
    <Screen title={BREATH_COPY.title} subtitle={BREATH_COPY.pitch} back>
      <div className="flex flex-col gap-6">
        {partner && theirs.length > 0 && (
          <Section title={BREATH_COPY.from(their)}>
            <Card padded={false}>
              {theirs.map((e) => (
                <ListRow key={e.id} clamp={false} leading={<OtterAvatar memberId={e.by} size={40} face="calm" />} title={summary(e)} subtitle={e.note} onClick={() => play(e.id)}
                  trailing={heard.includes(e.id) ? undefined : <span className="flex items-center gap-1.5 text-sm font-bold text-accent"><span aria-hidden="true" className="size-2.5 rounded-pill bg-accent" />{BREATH_COPY.isNew}</span>} />
              ))}
            </Card>
          </Section>
        )}
        <Card tone="cove" padded="lg">
          <div className="flex flex-wrap items-center gap-x-3">
            <div className="min-w-0 flex-1 basis-40">
              <h2 className="font-display text-xl text-ink">{BREATH_COPY.leaveTitle}</h2>
              <p className="mt-1 text-ink-2">{partner ? BREATH_COPY.leaveBody(their) : BREATH_COPY.leaveAlone}</p>
            </div>
            <Otter memberId={me.id} pose="float" face="calm" size={96} label="" />
          </div>
          <Button className="mt-4" block size="lg" icon={Waves} onClick={() => nav.go(`/breath/record${carried}`)}>{BREATH_COPY.record}</Button>
        </Card>
        {mine.length > 0 && (
          <Section title={BREATH_COPY.yours}>
            <Card padded={false}>
              {mine.map((e) => {
                const ripples = e.ripples ?? 0;
                return (
                  <ListRow key={e.id} clamp={false} leading={<OtterAvatar memberId={me.id} size={40} face="calm" />} title={summary(e)}
                    subtitle={(e.note || (partner && ripples > 0)) && (
                      <>
                        {e.note && <span className="block">{e.note}</span>}
                        {partner && ripples > 0 && <span className="block font-bold text-cove">{BREATH_COPY.rippled(their, ripples)}</span>}
                      </>
                    )}
                    trailing={<Menu label={`${BREATH_COPY.yourEcho}: ${summary(e)}`} items={[
                      { label: BREATH_COPY.breathe, onSelect: () => play(e.id) },
                      { label: BREATH_COPY.letGo, onSelect: () => void letGo(e) },
                    ]} />} />
                );
              })}
            </Card>
          </Section>
        )}
        <Card onClick={() => nav.go(`/breath/solo${carried}`)} className="w-full text-left">
          <span className="flex flex-wrap items-center gap-x-3">
            <span className="min-w-0 flex-1 basis-40">
              <span className="block font-display text-xl text-ink">{BREATH_COPY.soloTitle}</span>
              <span className="block text-ink-2">{partner ? BREATH_COPY.soloBody : BREATH_COPY.soloBodyAlone}</span>
            </span>
            <Otter memberId={partner?.id ?? me.id} pose={partner ? 'sleep-kelp' : 'float'} face="sleepy" size={72} label="" />
          </span>
        </Card>
        <PendingNote />
      </div>
    </Screen>
  );
}
