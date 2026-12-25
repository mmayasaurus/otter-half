import { useId, useState, type ReactNode } from 'react';
import { ChevronDown, EyeOff } from 'lucide-react';
import { haptics } from '@/core/fx';
import { Card, Chip, Divider, Section, Switch, cx } from '@/core/ui';
import { AVOIDABLE, AVOID_LABELS, TIERS_AVAILABLE, TOPICS, TOPIC_LABELS } from '../constants';
import { useRuntime } from '../runtime';
import { useComfort } from '../useComfort';
import { useRaftFacts } from '../useTonight';
import { FenceGlyph } from './glyphs';

/** Closed until asked for, so that a glance at the phone shows nothing, not even that something is set. */
function PrivateFold({ about, children }: { about: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <Card>
      <button type="button" aria-expanded={open} aria-controls={id} aria-label={`${about}. Only you can see this. Tap to ${open ? 'close' : 'open'}`}
        onClick={() => { haptics.tap(); setOpen((v) => !v); }}
        className="flex min-h-11 w-full items-center gap-3 rounded-control text-left text-ink-2">
        <EyeOff size={20} aria-hidden className="shrink-0 text-tone" />
        <span className="flex-1">Only you can see this. Tap to {open ? 'close' : 'open'}</span>
        <ChevronDown size={20} aria-hidden className={cx('shrink-0 transition-transform', open && 'rotate-180')} />
      </button>
      <div id={id} hidden={!open} className="pt-3">{open && children}</div>
    </Card>
  );
}

/** Topic fences, kinds to leave out, the Warm switch and two shared facts. Never shows anything about the
 *  partner's private choices, and never celebrates one. Not for a pass-the-phone screen. */
export function ComfortPanel() {
  const { partner } = useRuntime();
  const { myFences, setFence, myAvoids, setAvoid, mySwitches, setSwitch, heatCap } = useComfort();
  const { facts, set: setFacts } = useRaftFacts();
  const quiet = (write: Promise<void>) => { haptics.tap(); void write; };

  return (
    <div className="flex flex-col gap-6">
      <Section title="Topics to leave out">
        <PrivateFold about="Topics to leave out">
          <div role="group" aria-label="Topics to leave out" className="flex flex-wrap gap-2">
            {TOPICS.map((topic) => {
              const on = myFences.has(topic);
              return (
                <Chip key={topic} selected={on} onClick={() => quiet(setFence(topic, !on))}>
                  <span className="inline-flex items-center gap-1.5">{TOPIC_LABELS[topic]}{on && <FenceGlyph />}</span>
                </Chip>
              );
            })}
          </div>
          <p className="mt-3 text-sm text-ink-2">
            Cards on these topics quietly stay in the box for both of you. The app never says who set what, and you can
            change your mind any time.
          </p>
        </PrivateFold>
      </Section>

      <Section title="Kinds of cards to leave out">
        <PrivateFold about="Kinds of cards to leave out">
          {AVOIDABLE.map((need, i) => (
            <div key={need}>
              {i > 0 && <Divider />}
              <Switch label={AVOID_LABELS[need]} value={myAvoids.has(need)} onChange={(on) => quiet(setAvoid(need, on))} />
            </div>
          ))}
          <p className="mt-3 text-sm text-ink-2">Switch a kind on to leave it out. Cards that need it stay in the box for both of you.</p>
        </PrivateFold>
      </Section>

      <Section title="Warmer cards">
        <Card>
          <Switch label="Warm" value={mySwitches.warm} onChange={(on) => quiet(setSwitch('warm', on))}
            description="Attraction, desire and intimacy, in plain, non-graphic words." />
          {TIERS_AVAILABLE.hot && (
            <>
              <Divider />
              <Switch label="Hot" value={mySwitches.hot} disabled={!mySwitches.warm} onChange={(on) => quiet(setSwitch('hot', on))}
                description="A step further than Warm." />
            </>
          )}
          <p className="mt-2 text-sm text-ink-2">
            Private. Warm cards come into play only if you both choose them. If either of you switches off, they rest
            again straight away and nothing is announced.{!partner && ' It will matter once your partner has joined.'}
          </p>
          {heatCap >= 2 && <p className="mt-2 text-sm font-bold text-ink">Warm cards are in play.</p>}
        </Card>
      </Section>

      <Section title="About us" description="You both see and can change these">
        <Card>
          <Switch label="We share a home" value={facts.home} onChange={(home) => quiet(setFacts({ home }))} />
          <Divider />
          <Switch label="We go back a year or more" value={facts.history} onChange={(history) => quiet(setFacts({ history }))} />
        </Card>
      </Section>
    </div>
  );
}
