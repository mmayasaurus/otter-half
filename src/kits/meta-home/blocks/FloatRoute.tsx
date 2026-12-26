// The app shell gives each screen a fixed frame; the screen brings its own scroller.
import '../platform';
import '@/kits/pet-otter-kit'; // in this chunk, so that the lazy art in coveArt is ready with the screen
import { HomeScreen } from '../HomeScreen';

export default function FloatRoute() {
  return (
    <main className="h-full overflow-x-hidden overflow-y-auto overscroll-contain" data-screen="home">
      <HomeScreen />
    </main>
  );
}
