import { createRoot } from 'react-dom/client';
import '@/styles.css';
import { OtterAvatar, OTTER_FURS, OTTER_COSMETICS, OTTER_MOODS } from '../otter';

function App() {
  return (
    <div style={{ height: '100dvh', overflow: 'auto', padding: 16 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {OTTER_MOODS.map((m) => <OtterAvatar key={m} look={{ fur: OTTER_FURS[0].fur, belly: OTTER_FURS[0].belly }} mood={m} size={110} />)}
        {OTTER_FURS.map((f, i) => <OtterAvatar key={f.id} look={{ fur: f.fur, belly: f.belly, eyes: (['round','sleepy','sparkle','wink'] as const)[i % 4] }} size={84} />)}
        {OTTER_COSMETICS.hat.map((h, i) => <OtterAvatar key={h.id} look={{ ...OTTER_FURS[i % 12], hat: h.id }} size={110} />)}
        {OTTER_COSMETICS.accessory.map((h, i) => <OtterAvatar key={h.id} look={{ ...OTTER_FURS[(i + 3) % 12], accessory: h.id }} size={110} />)}
        {OTTER_COSMETICS.held.map((h, i) => <OtterAvatar key={h.id} look={{ ...OTTER_FURS[(i + 5) % 12], held: h.id }} size={110} />)}
        {OTTER_COSMETICS.pattern.map((h, i) => <OtterAvatar key={h.id} look={{ ...OTTER_FURS[(i + 1) % 12], pattern: h.id }} size={110} />)}
        {[24, 32, 40, 56, 72].map((s) => <OtterAvatar key={s} look={{ ...OTTER_FURS[1], hat: 'beanie', accessory: 'scarf' }} size={s} mood="happy" />)}
        <OtterAvatar look={{ ...OTTER_FURS[2], hat: 'straw', accessory: 'shades', held: 'mug' }} size={240} mood="calm" />
      </div>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
