// @ts-check
/**
 * Adds the model previewer at /explore/preview/, for `astro dev` only, and fails any build it
 * gets into (`bun run build` runs in CI and before every deploy).
 */
import { existsSync } from 'node:fs';

const HERE = '/src/explore/preview/';

/**
 * Stops a build as soon as it reads one of the previewer's files.
 * @returns {import('vite').Plugin}
 */
function keepOut() {
  return {
    name: 'globechan-preview-guard',
    apply: 'build',
    enforce: 'pre',
    transform(_code, id) {
      if (id.replaceAll('\\', '/').includes(HERE)) throw new Error(`The model previewer is dev only, but this build uses ${id}`);
    },
  };
}

/** @returns {import('astro').AstroIntegration} */
export default function modelPreview() {
  return {
    name: 'globechan-model-preview',
    hooks: {
      'astro:config:setup': ({ command, injectRoute, updateConfig }) => {
        if (command === 'dev') injectRoute({ pattern: '/explore/preview', entrypoint: `.${HERE}Preview.astro` });
        else updateConfig({ vite: { plugins: [keepOut()] } });
      },
      // Whatever made the page: a country called "preview" would also be hidden by it in dev.
      'astro:build:done': ({ dir }) => {
        if (existsSync(new URL('explore/preview', dir))) throw new Error('/explore/preview/ is the dev-only model previewer: it must not be in a build');
      },
    },
  };
}
