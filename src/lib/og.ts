/** The link preview cards (og:image), drawn by scripts/build-og.mjs. Pages pick one with Base's `og` prop. */
import exploreCards from './explore-og.json';

type ExploreCardKey = `explore-${keyof typeof exploreCards}`;
const exploreOg = Object.fromEntries(Object.entries(exploreCards).map(([slug, { alt }]) => [
  `explore-${slug}`, { src: `/og-explore-${slug}.png`, alt },
])) as Record<ExploreCardKey, { src: string; alt: string }>;

export const OG_CARDS = {
  ...exploreOg,
  home: {
    src: '/og-home.png',
    alt: 'globechan. Geography, made playful. A smiling pastel globe mascot with a sprout.',
  },
  learn: {
    src: '/og-learn.png',
    alt: 'Learn every country at your own pace on globechan’s 3D globe. Egypt is highlighted in orange.',
  },
  daily: {
    src: '/og.png',
    alt: 'globechan, a daily geography game on a 3D globe: a soft pastel globe with one country highlighted in orange, and a "Play today\'s puzzle" button.',
  },
  'name-it': {
    src: '/og-name-it.png',
    alt: 'globechan Name It. Name every country against the clock.',
  },
  'find-it': {
    src: '/og-find-it.png',
    alt: 'globechan Find It. Find every country against the clock.',
  },
  'flag-it': {
    src: '/og-flag-it.png',
    alt: 'globechan Flag It. The sprout mascot holds a teal pennant. Name the country.',
  },
  'border-hop': { src: '/og-border-hop.png', alt: 'globechan Border Hop. Find a route across land borders.' },
  neighbours: {
    src: '/og-neighbours.png',
    alt: 'globechan Neighbours. France is highlighted in orange, with two land neighbours highlighted in green.',
  },
  leaderboard: {
    src: '/og-leaderboard.png',
    alt: 'globechan leaderboard: climb the leaderboard, global or just friends. A gold trophy over an empty podium, and a "See the rankings" button.',
  },
  explore: {
    src: '/og-explore.png',
    alt: 'globechan. Explore tiny worlds. A smiling 3D traveller mascot with a scarf, backpack, and pinwheel.',
  },
  profile: {
    src: '/og-profile.png',
    alt: 'globechan profiles: stats, streaks and bests. A player card with a big avatar, streak, trophy and globe tiles, and a rising line.',
  },
} as const;

export function exploreOgCard(slug: string): ExploreCardKey | 'explore' {
  const key = `explore-${slug}` as ExploreCardKey;
  return Object.hasOwn(exploreOg, key) ? key : 'explore';
}
