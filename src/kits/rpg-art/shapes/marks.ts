// The six marks on a 24 box: one silhouette each, plus an inner line so the shape alone identifies it.
import type { MarkId } from '@/kits/rpg-engine';

export const MARK_ART: Record<MarkId, { shape: string; detail: string; rays?: string; color: string }> = {
  soaked: { color: '#2F8FB0', shape: 'M12 2.2C8 7.8 5 11.4 5 15.2A7 7 0 0 0 19 15.2C19 11.4 16 7.8 12 2.2Z',
    detail: 'M8.2 14C9.4 12.8 10.7 12.8 12 14S14.6 15.2 15.8 14M9 17.6C10 16.6 11 16.6 12 17.6S14 18.6 15 17.6' },
  warmed: { color: '#E0792B', shape: 'M2.6 20C2.6 13.4 6.6 9 12 9S21.4 13.4 21.4 20C21.4 21 21 21.4 20 21.4H4C3 21.4 2.6 21 2.6 20Z',
    rays: 'M12 2.4V5.6M4.8 4.6 6.6 7.2M19.2 4.6 17.4 7.2', detail: 'M12 18.6C9.4 17.2 14.6 15.6 12 12.8' },
  snagged: { color: '#4E8A4A', shape: 'M12 1.6 22.4 12 12 22.4 1.6 12Z', detail: 'M12 6.8V13.4C12 17.2 7.4 16.8 7.8 13.4M12 6.8H12.1' },
  dizzy: { color: '#8E6FC0', shape: 'M12 2.4A9.6 9.6 0 1 1 12 21.6 9.6 9.6 0 1 1 12 2.4Z',
    detail: 'M12.2 12.2C13 10.6 14.9 12.2 13.8 13.8 12.2 16 8.4 14.8 8.4 11.8 8.4 8 13.2 6.4 16 8.8 18.8 11.4 17.8 16 14.6 17.6' },
  listening: { color: '#D06A86', shape: 'M12 21.6C10.4 21.6 9.6 20.6 9 19.4L2.8 12.4C1.4 10.6 2.2 8.2 4.2 7.8 4 5.6 6 3.8 8.2 4.4 9.2 2.4 14.8 2.4 15.8 4.4 18 3.8 20 5.6 19.8 7.8 21.8 8.2 22.6 10.6 21.2 12.4L15 19.4C14.4 20.6 13.6 21.6 12 21.6Z',
    detail: 'M12 7V17.4M7.2 8.8 10.4 17M16.8 8.8 13.6 17' },
  lit: { color: '#E2B13C', shape: 'M12 1.4C12.8 7.6 16.4 11.2 22.6 12 16.4 12.8 12.8 16.4 12 22.6 11.2 16.4 7.6 12.8 1.4 12 7.6 11.2 11.2 7.6 12 1.4Z',
    detail: 'M12 10.8A1.2 1.2 0 1 1 12 13.2 1.2 1.2 0 1 1 12 10.8Z' },
};
