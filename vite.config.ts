import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * The visual layer lives in design/ and is shared with the standalone design/preview.html, which
 * references art as ../public/assets/... . The game serves public/ at the site root, so rewrite
 * those URLs to /assets/... when the game imports the design CSS. design/ files stay untouched.
 */
function designCssUrls(): Plugin {
  return {
    name: 'chord-trench-design-css-urls',
    enforce: 'pre',
    transform(code, id) {
      const path = id.split('?')[0].replace(/\\/g, '/');
      if (!path.includes('/design/') || !path.endsWith('.css')) return null;
      return { code: code.replaceAll('../public/assets/', '/assets/'), map: null };
    },
  };
}

export default defineConfig({
  // Relative base: works at /chord-trench/ on GitHub Pages and at / locally.
  base: './',
  publicDir: 'public',
  plugins: [designCssUrls()],
  build: {
    target: 'es2020',
    // public/assets/ is copied to dist/assets/; keep bundler output separate.
    assetsDir: 'bundle',
    assetsInlineLimit: 0,
    sourcemap: false,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
