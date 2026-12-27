/** What only this country has. The same in every country: its models and rides are found by their files. */
import type { CountryModels } from '../../engine/layout';
import { collect } from '../../kit/registry';

export default {
  models: collect('model', import.meta.glob('./models/*.ts', { eager: true, import: 'default' })),
  rides: collect('ride', import.meta.glob('./rides/*.ts', { eager: true, import: 'default' })),
} satisfies CountryModels;
