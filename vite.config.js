import { defineConfig, normalizePath } from 'vite';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('.', import.meta.url));

export function preservedLevels() {
  const firstMain = normalizePath(resolve(root, 'levels', '1', 'src', 'main.js'));
  return {
    name: 'preserved-levels',
    enforce: 'pre',
    transformIndexHtml: {
      order: 'pre',
      handler(html, context) {
        const level = normalizePath(context.filename).match(/\/levels\/([123])\/index\.html$/)?.[1];
        if (!level) return;
        const entry = 'src="/src/main.js"';
        if (!html.includes(entry)) throw new Error(`Level ${level}: original entry point is missing.`);
        return {
          html: html.replace(entry, `src="/levels/${level}/src/main.js"`),
          tags: [
            { tag: 'meta', attrs: { name: 'hollow-level', content: level }, injectTo: 'head' },
            { tag: 'script', attrs: { type: 'module', src: '/launcher/level-navigation.js' }, injectTo: 'body' },
          ],
        };
      },
    },
    transform(code, id) {
      if (normalizePath(id.split('?')[0]) !== firstMain) return;
      // Only storage names change; the archived game files remain byte-for-byte intact.
      for (const kind of ['save', 'settings']) {
        const key = `'hollow-signal-${kind}-v1'`;
        if (!code.includes(key)) throw new Error(`Level 1: original ${kind} key is missing.`);
        code = code.replace(key, `'hollow-signal-level-1-${kind}-v1'`);
      }
      return { code, map: null };
    },
  };
}

export default defineConfig({
  plugins: [preservedLevels()],
  build: {
    rolldownOptions: {
      input: {
        launcher: resolve(root, 'index.html'),
        level1: resolve(root, 'levels', '1', 'index.html'),
        level2: resolve(root, 'levels', '2', 'index.html'),
        level3: resolve(root, 'levels', '3', 'index.html'),
      },
    },
  },
});
