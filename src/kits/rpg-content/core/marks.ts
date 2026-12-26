import type { MarkDef } from '@/kits/rpg-engine';

export const marks: MarkDef[] = [
  { id: 'soaked', name: 'Soaked', desc: 'Dripping and heavy. Easy to wring out.', shape: 'three drops', appliedBy: ['breakwater', 'weatherhand'], cashedBy: ['whipcord', 'lightkeeper'], fadeLine: 'It has mostly dried off.' },
  { id: 'warmed', name: 'Warmed', desc: 'Relaxed, and starting to unknot by itself.', shape: 'a rising curl of steam', appliedBy: ['weatherhand', 'kelpwright'], cashedBy: ['breakwater', 'rigger'], fadeLine: 'It has cooled down again.' },
  { id: 'snagged', name: 'Snagged', desc: 'Caught on something. Now it has to hold still.', shape: 'a hook', appliedBy: ['kelpwright', 'rigger'], cashedBy: ['weatherhand', 'lightkeeper'], fadeLine: 'It has wriggled free.' },
  { id: 'dizzy', name: 'Dizzy', desc: 'Turned around, and facing the wrong way about it.', shape: 'a spiral', appliedBy: ['whipcord', 'lightkeeper'], cashedBy: ['breakwater', 'weatherhand'], fadeLine: 'It knows which way is up again.' },
  { id: 'listening', name: 'Listening', desc: 'Has stopped to hear you out. This is your moment.', shape: 'an ear trumpet', appliedBy: ['breakwater', 'whipcord'], cashedBy: ['kelpwright', 'rigger'], fadeLine: 'Its attention has wandered.' },
  { id: 'lit', name: 'Lit', desc: 'Plainly visible, with nowhere to hide.', shape: 'a small lantern', appliedBy: ['lightkeeper', 'rigger'], cashedBy: ['whipcord', 'kelpwright'], fadeLine: 'The light has moved on.' },
];
