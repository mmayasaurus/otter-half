// Dev page: /src/kits/rpg-art/dev/demo.html, or ?only=pair,faces for some sections.
import { createRoot } from 'react-dom/client';
import { RpgArtGallery } from '../index';

const only = new URLSearchParams(location.search).get('only');
createRoot(document.getElementById('root')!).render(<RpgArtGallery {...(only ? { only } : {})} />);
