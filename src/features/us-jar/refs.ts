// Pointers to things in the jar. Titles never hold note text: the kit puts them into inbox lines.
import type { LocalDay, UsRef } from '@/kits/us-common-kit';

export const jarRef: UsRef = { module: 'us-jar', kind: 'jar', id: 'main', title: 'Sea-Glass Jar', emoji: '🫙' };
export const noteRef = (id: string): UsRef => ({ module: 'us-jar', kind: 'note', id, title: 'a piece of sea glass', emoji: '🫙' });
export const pourRef = (d: LocalDay): UsRef => ({ module: 'us-jar', kind: 'pour', id: d, title: 'Jar day', emoji: '🫙' });
export const paneRef = (k: number, title: string): UsRef => ({ module: 'us-jar', kind: 'pane', id: String(k), title, emoji: '🫙' });
