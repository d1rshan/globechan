/** The link preview cards (og:image), drawn by scripts/build-og.mjs. Pages pick one with Base's `og` prop. */
export const OG_CARDS = {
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
  leaderboard: {
    src: '/og-leaderboard.png',
    alt: 'globechan leaderboard: climb the leaderboard, global or just friends. A gold trophy over an empty podium, and a "See the rankings" button.',
  },
  explore: {
    src: '/og-explore.png',
    alt: 'globechan Explore. Explore countries in 3D and discover landmarks, food, people, and wildlife.',
  },
  'explore-india': {
    src: '/og-explore-india.png',
    alt: 'Explore India in globechan: the globe mascot on a pastel island with the Taj Mahal, Hawa Mahal, a peacock and an elephant.',
  },
  profile: {
    src: '/og-profile.png',
    alt: 'globechan profiles: stats, streaks and bests. A player card with a big avatar, streak, trophy and globe tiles, and a rising line.',
  },
} as const;
