// The Svelte layer's own test run: each piece rendered beside the React layer's, from the same
// props, and the two must give the same markup and work the same (the plot kit's way).
//
// The kit has no dependencies of its own, and `node --test` cannot compile a .svelte file, so
// this run borrows an app's. Make `eula-kit/node_modules` (beside `kit/`, so the kit's own
// files resolve from it too) a junction to an app that has svelte 5,
// @sveltejs/vite-plugin-svelte, react, react-dom, jsdom and vitest, for example Freally File
// Manager's `apps/freally-ui/node_modules`; then, from this folder:
//
//   node ../node_modules/vitest/vitest.mjs run --config vitest.config.mjs
//
// and remove the junction. Run it after any change to the React or the Svelte layer, before
// the seal. The junction is never committed (`eula-kit/.gitignore`).
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [svelte({ hot: false })],
  test: {
    environment: 'jsdom',
    // ⚠ Not `*.test.js`: the kit's own `node --test eula-kit/` would collect it, and cannot run it.
    include: ['*.parity.js'],
    globals: false,
  },
  resolve: {
    conditions: ['browser'],
  },
  server: {
    fs: { strict: false },
  },
});
