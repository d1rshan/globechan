/** Starts the globe for a game page: loads it, wires up the settings menu, fades out the loader. */
import type { GameGlobe } from '../lib/globe';
import { $ } from './ui';

export function bootGlobe(devHook: Record<string, unknown> = {}): Promise<GameGlobe | null> {
  return import('../lib/globe')
    .then(({ GameGlobe }) => GameGlobe.create($('globe')))
    .then((g) => {
      import('./globe-controls').then((m) => m.initGlobeControls(g));
      // A long press on a phone would otherwise open the context menu / callout over the globe.
      $('globe').addEventListener('contextmenu', (e) => e.preventDefault());
      const loading = $('loading');
      loading.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: 'ease-out' }).onfinish = () =>
        loading.remove();
      // Dev-only hook for browser tests; stripped from production builds.
      if (import.meta.env.DEV) Object.assign(window, { __globechan: { globe: g, ...devHook } });
      return g;
    })
    .catch((err) => {
      console.error(err);
      $('loading').innerHTML =
        '<p class="fun">Oh no, the globe couldn’t start 😕<br><span style="font-size:.9rem">It needs WebGL: try another browser or turn on hardware acceleration.</span></p>';
      return null;
    });
}
