// Which self-care screen is open is nobody else's business: from app start on, my partner's phone is told "in the
// Cove" for every `pet-` route, and the exact one never leaves this phone. Draws nothing.
import { setPresenceArea } from '@/core/sdk';
import { COVE_AREA } from '../constants';

setPresenceArea(['/f/pet-'], COVE_AREA);

export default function CoveArea(): null {
  return null;
}
