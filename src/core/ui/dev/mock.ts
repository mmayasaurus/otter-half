// Made-up members for the gallery (no session needed).
import type { Member } from '@/core/sdk';

export const juniper: Member = {
  id: 'demo-a',
  name: 'Juniper',
  color: '#e8674f',
  otter: { fur: '#a9653a', belly: '#f7e0bb', eyes: 'round', hat: 'beanie', accessory: 'scarf' },
  joinedAt: 0,
};
export const wren: Member = {
  id: 'demo-b',
  name: 'Wren',
  color: '#1e9e94',
  otter: { fur: '#5f707b', belly: '#e4e9e6', eyes: 'sparkle', hat: 'flower', accessory: 'glasses' },
  joinedAt: 0,
};
export const longName: Member = {
  id: 'demo-c',
  name: 'Bartholomew-Alexandria',
  color: '#9b7be0',
  otter: { fur: '#d8ccbb', belly: '#fff8ec', eyes: 'wink', hat: 'captain' },
  joinedAt: 0,
};
