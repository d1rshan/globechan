/** The link preview cards (og:image), drawn by scripts/build-og.mjs. Pages pick one with Base's `og` prop. */
export const OG_CARDS = {
  daily: {
    src: '/og.png',
    alt: 'globechan, a daily geography game on a 3D globe: a soft pastel globe with one country highlighted in orange, and a "Play today\'s puzzle" button.',
  },
  blitz: {
    src: '/og-blitz.png',
    alt: 'globechan blitz: name every country against the clock. A pastel globe with most of Europe and North Africa named in green, a running clock, and a "Start a blitz" button.',
  },
} as const;
