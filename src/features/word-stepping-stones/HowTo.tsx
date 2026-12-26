// The rules, one small picture per step (spec 6.5). The pictures are decoration: the text says everything.
import type { ReactNode } from 'react';
import { AvatarPair } from '@/core/ui';
import { HowToSheet } from '@/kits/word-play-kit';
import { HOW_TO } from './copy';
import { EarsOtter, Stone } from './parts';

const Col = ({ children }: { children: ReactNode }) => <div className="flex flex-col items-center gap-1">{children}</div>;

const ART: ReactNode[] = [
  <Col key="one"><Stone word="wave" bank /><Stone word="save" from="wave" /></Col>,
  <Col key="far"><Stone word="save" from="wave" /><Stone word="sane" from="save" index={1} /><Stone word="sand" from="sane" index={2} target /></Col>,
  <Col key="par"><span className="nums font-display text-2xl font-bold text-ink">3 steps · par 3</span></Col>,
  <div key="ears" className="flex gap-6"><EarsOtter read="warmer" size={56} /><EarsOtter read="colder" size={56} /></div>,
  <AvatarPair key="pair" size={60} />,
];
const STEPS = HOW_TO.map((text, i) => ({ text, art: ART[i] }));

export function HowTo({ open, onClose }: { open: boolean; onClose: () => void }) {
  return <HowToSheet title="How to play" steps={STEPS} open={open} onClose={onClose} />;
}
