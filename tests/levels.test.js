import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { preservedLevels } from '../vite.config.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (...parts) => readFileSync(resolve(root, ...parts));
const hash = (data) => createHash('sha256').update(data).digest('hex');
const manifest = JSON.parse(read('levels', 'snapshots.json'));
function files(directory, prefix = '') {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => entry.isDirectory()
    ? files(resolve(directory, entry.name), `${prefix}${entry.name}/`)
    : [`${prefix}${entry.name}`]);
}

for (const level of ['1', '2']) {
  test(level === '1' ? 'Level 1 retains every original game, interface and field-guide byte'
    : 'Level 2 matches its original snapshot plus explicitly recorded requested revisions', () => {
    const original = manifest.levels[level];
    const snapshot = level === '1' ? original.files
      : Object.assign({}, original.files, ...original.revisions.map((revision) => revision.files));
    const actual = files(resolve(root, 'levels', level, 'src')).map((name) => `src/${name}`);
    assert.deepEqual(actual.sort(), Object.keys(snapshot).filter((name) => name.startsWith('src/')).sort());
    for (const [name, expected] of Object.entries(snapshot)) {
      assert.equal(hash(read('levels', level, ...name.split('/'))), expected, `Level ${level}: ${name}`);
    }
  });
}

test('both levels keep the same original textures and locked dependency versions', () => {
  assert.deepEqual(files(resolve(root, 'public', 'assets')).sort(), Object.keys(manifest.assets).sort());
  for (const [name, expected] of Object.entries(manifest.assets)) {
    assert.equal(hash(read('public', 'assets', name)), expected, name);
  }
  assert.equal(hash(read('package-lock.json')), manifest.lockfileSha256);
});

test('the supplied Level 2 recordings retain their original bytes separately from shared assets', () => {
  const recordings = files(resolve(root, 'public', 'audio')).filter((name) => name.endsWith('.mp3'));
  assert.deepEqual(recordings.sort(), Object.keys(manifest.level2Audio).sort());
  for (const [name, expected] of Object.entries(manifest.level2Audio)) {
    assert.equal(hash(read('public', 'audio', name)), expected, name);
  }
});

test('packaging changes only entry paths and Level 1 storage names, never gameplay', () => {
  const plugin = preservedLevels();
  for (const level of ['1', '2']) {
    const directory = resolve(root, 'levels', level);
    const html = read('levels', level, 'index.html').toString();
    const result = plugin.transformIndexHtml.handler(html, { filename: resolve(directory, 'index.html') });
    assert.equal(result.html, html.replace('src="/src/main.js"', `src="/levels/${level}/src/main.js"`));
    for (const name of files(resolve(directory, 'src'))) {
      const source = read('levels', level, 'src', name).toString();
      const transformed = plugin.transform(source, resolve(directory, 'src', name));
      if (level === '1' && name === 'main.js') {
        assert.equal(transformed.code, source
          .replace("'hollow-signal-save-v1'", "'hollow-signal-level-1-save-v1'")
          .replace("'hollow-signal-settings-v1'", "'hollow-signal-level-1-settings-v1'"));
      } else assert.equal(transformed, undefined, `Unexpected transform: Level ${level}/${name}`);
    }
  }
  assert.equal(plugin.transformIndexHtml.handler(read('index.html').toString(), {
    filename: resolve(root, 'index.html'),
  }), undefined);
});
