/** The models any country can use, one file each (see registry.ts). */
import { collect } from '../registry';

export const PROPS = collect('model', import.meta.glob(['./*.ts', '!./index.ts'], { eager: true, import: 'default' }), 'kit/props');
