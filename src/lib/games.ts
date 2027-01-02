/** The home catalogue also determines which routes belong to the Games tab. */
export const games = [
  {
    id: 'name-it',
    mode: 'name',
    title: 'Name It',
    description: 'Name as many countries as you can before time runs out.',
    art: '/name-it.svg',
    tint: 'var(--lilac)',
  },
  {
    id: 'find-it',
    mode: 'find',
    title: 'Find It',
    description: 'Find each country on the globe before time runs out.',
    art: '/find-it.svg',
    tint: 'var(--accent)',
  },
  {
    id: 'flag-it',
    mode: 'flag',
    title: 'Flag It',
    description: 'Name the country behind each flag before time runs out.',
    art: '/flag-it.svg',
    tint: 'var(--mint)',
  },
];

/** Casual modes do not participate in ranked leaderboards. */
export const casualGames = [
  { id: 'border-hop', title: 'Border Hop', description: 'Find your way across land borders, one country at a time.', art: '/border-hop.svg', tint: 'var(--primary)' },
  {
    id: 'neighbours',
    title: 'Neighbours',
    description: 'Guess which countries share a land border at your own pace.',
    art: '/neighbours.webp',
    tint: 'var(--lilac)',
  },
];
