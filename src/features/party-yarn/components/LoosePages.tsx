// The unbound story, read aloud before it has a name. Only ever offered to someone whose own title is sealed.
import { useMemo } from 'react';
import { useMembers } from '@/core/sdk';
import { ReadAloudBook } from '@/kits/party-stage-kit';
import { useDice } from '../hooks/useDice';
import { toBookPages } from '../logic/book';
import type { BookPage, Yarn } from '../logic/types';

export function LoosePages({ yarn, pages, onClose }: { yarn: Yarn; pages: BookPage[]; onClose: () => void }) {
  const members = useMembers();
  const dice = useDice(yarn.config.dice);
  const read = useMemo(() => toBookPages(pages, members, dice.labelOf), [pages, members, dice.labelOf]);
  return <ReadAloudBook title="Untitled, for now" pages={read} onClose={onClose} />;
}
