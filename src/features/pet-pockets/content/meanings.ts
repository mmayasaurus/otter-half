// Three ideas per call for what it could mean between the two of you (spec 6.2). At most 24 characters each.
import type { OtterCall } from '../types';

export const MEANING_IDEAS: Record<OtterCall, readonly [string, string, string]> = {
  chirp: ['hi, you', 'home now', 'look up'],
  chuckle: ['you had to be there', 'still laughing', 'I saw that'],
  coo: ['soft thought', 'you, specifically', 'miss your face'],
  whistle: ["kettle's on", 'come find me', 'dinner time'],
  twitter: ['good news', 'ooh, guess what', 'it worked'],
  buzz: ['what a day', 'computer says no', 'grumpy but fine'],
  hum: ['all good here', 'take your time', "I'm fine, really"],
  squeak: ['tiny emergency', 'big spider', 'rescue me politely'],
  purr: ['sleepy', 'this is nice', 'five more minutes'],
  hah: ['made you look', 'your turn', 'I was right'],
};
