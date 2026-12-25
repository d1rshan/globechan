/** The rides any country can use, one file each (see registry.ts), and the traveller. */
import { collect } from '../registry';

export type { Mover, MovingPart } from '../mover';
export { TRAVELLER } from '../traveller';

export const RIDES = collect('ride', import.meta.glob(['./*.ts', '!./index.ts'], { eager: true, import: 'default' }), 'kit/movers');
