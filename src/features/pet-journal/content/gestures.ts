import type { OtterCall, OtterFace, OtterPose } from '@/kits/pet-otter-kit';

export interface Gesture { id: string; label: string; icon: string; call: OtterCall; pose: OtterPose; face: OtterFace }
export const GESTURES: Gesture[] = [
  { id: 'held', label: 'Read with love', icon: '🫶', call: 'coo', pose: 'paws-up', face: 'tender' },
  { id: 'beside', label: 'Sitting beside you', icon: '🪵', call: 'hum', pose: 'sit', face: 'calm' },
  { id: 'hooray', label: 'Hooray for this', icon: '🎉', call: 'twitter', pose: 'cheer', face: 'delighted' },
  { id: 'grin', label: 'This made me grin', icon: '😄', call: 'chuckle', pose: 'wave', face: 'cheeky' },
  { id: 'same', label: 'Same here', icon: '🐾', call: 'chirp', pose: 'wave', face: 'happy' },
];
export const gestureById = (id: string | undefined): Gesture | undefined => GESTURES.find((g) => g.id === id);
