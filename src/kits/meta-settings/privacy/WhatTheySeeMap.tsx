// The truth in plain words, with nothing to switch (spec 3.7 and 6.2).
import type { ReactElement, ReactNode } from 'react';
import { Link } from 'wouter';
import { Eye, Lock, ShieldCheck } from 'lucide-react';
import { useNames } from '@/core/copy';
import type { PrivacyTopic } from '../types';
import { str } from '../strings';
import { TOPICS } from './levels';
import { ALWAYS_SHARED, NEVER_SHARED, NOBODY_ELSE, topicLine } from './map-lines';
import { useMyLevels } from './store';

function Panel({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }): ReactElement {
  return (
    <section className="rounded-card border border-line bg-surface p-4">
      <h2 className="mb-2 flex items-center gap-2 text-lg">
        <span className="flex-none text-primary" aria-hidden="true">{icon}</span>
        {title}
      </h2>
      <ul className="flex flex-col">{children}</ul>
    </section>
  );
}

function Line({ children, topic }: { children: ReactNode; topic?: PrivacyTopic }): ReactElement {
  return (
    <li className="flex flex-wrap items-center gap-x-3 border-t border-line py-2 first:border-t-0">
      <span className="min-w-0 flex-[1_1_9rem] break-words text-[0.9375rem]">{children}</span>
      {topic && (
        <Link
          href="/settings/privacy" aria-label={`${str('map.change')}: ${str(`privacy.topic.${topic}`)}`}
          className="ml-auto grid min-h-11 place-items-center px-1 text-sm font-bold text-primary underline"
        >
          {str('map.change')}
        </Link>
      )}
    </li>
  );
}

export function WhatTheySeeMap(): ReactElement {
  const { partner } = useNames();
  const { levelOf } = useMyLevels();
  const topicLines = (kept: boolean) =>
    TOPICS.filter((t) => (levelOf(t) === 'private') === kept).map((t) => (
      <Line key={t} topic={t}>{topicLine(t, levelOf(t), partner)}</Line>
    ));
  return (
    <div className="flex flex-col gap-4">
      <Panel icon={<Eye size={20} />} title={str('map.can', { partner })}>
        {ALWAYS_SHARED.map((line) => <Line key={line}>{line}</Line>)}
        {topicLines(false)}
      </Panel>
      <Panel icon={<Lock size={20} />} title={str('map.only')}>
        {NEVER_SHARED.map((line) => <Line key={line}>{line}</Line>)}
        {topicLines(true)}
      </Panel>
      <Panel icon={<ShieldCheck size={20} />} title={str('map.nobody')}>
        {NOBODY_ELSE.map((line) => <Line key={line}>{line}</Line>)}
      </Panel>
    </div>
  );
}
