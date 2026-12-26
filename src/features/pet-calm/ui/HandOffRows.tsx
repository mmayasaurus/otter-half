// The couple layer of this module: offers, never reports. Each one is a link into another module.
import { EllipsisVertical, HeartHandshake, ListPlus, Waves } from 'lucide-react';
import { useNav } from '@/core/nav';
import { usePartner } from '@/core/sdk';
import { IconButton, ListRow, Menu, type MenuItem } from '@/core/ui';
import { useInstalled } from '../bridge';
import { duetLink, pinLink } from '../logic/links';
import type { MenuEntry, Variant } from '../types';

interface HandOff {
  id: 'pin' | 'duet';
  /** In a header menu. */
  short: string;
  /** As a row on Done. */
  title: string;
  sub: string;
  icon: typeof ListPlus;
  go(): void;
}
export interface HandOffNames {
  length?: string;
  scape?: string;
}

export function useHandOffs(entry: MenuEntry | undefined, variant: Variant, names: HandOffNames): HandOff[] {
  const nav = useNav();
  const partner = usePartner();
  const goals = useInstalled('pet-goals');
  const rituals = useInstalled('pet-rituals');
  if (!entry) return [];
  const list: HandOff[] = [];
  if (goals) {
    list.push({
      id: 'pin', short: 'Pin as a goal', title: 'Pin as a goal', sub: 'Make this one of your own', icon: ListPlus,
      go: () => nav.open('pet-goals', pinLink(entry, names)),
    });
  }
  if (partner && rituals && entry.tool === 'breath') {
    const seconds = variant.seconds ?? entry.lengthsSec[0];
    list.push({
      id: 'duet', short: `Breathe with ${partner.name}`, title: `Breathe this with ${partner.name}`, sub: 'The same swell, both phones', icon: HeartHandshake,
      go: () => nav.open('pet-rituals', duetLink(entry.id, seconds)),
    });
  }
  return list;
}

/** The three dots, in a size that leaves the title its room when the text is large. */
export function HeadMenu({ items }: { items: MenuItem[] }) {
  return <Menu label="More" items={items} trigger={(props) => <IconButton {...props} className="pcl-head-key" label="More" icon={EllipsisVertical} />} />;
}

/** Header menu of a tool. Draws nothing when there is nothing to offer. */
export function MoreMenu({ handOffs, patterns }: { handOffs: HandOff[]; patterns?: () => void }) {
  const items: MenuItem[] = handOffs.map((h) => ({ label: h.short, icon: h.icon, onSelect: h.go }));
  if (patterns) items.push({ label: 'All patterns', icon: Waves, onSelect: patterns });
  return items.length > 0 ? <HeadMenu items={items} /> : null;
}

export function HandOffRow({ handOff }: { handOff: HandOff }) {
  const Icon = handOff.icon;
  return <ListRow leading={<Icon size={22} className="text-tone" aria-hidden="true" />} title={handOff.title} subtitle={handOff.sub} clamp={false} onClick={handOff.go} />;
}
