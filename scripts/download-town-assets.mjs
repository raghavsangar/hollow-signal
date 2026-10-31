import { mkdir, writeFile, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('../public/town/', import.meta.url));
const assets = { asphalt: 'asphalt_02', brick: 'brick_wall_001',
  plaster: 'blue_plaster_weathered', roof: 'clay_roof_tiles_02',
  paving: 'brick_floor', stone: 'stone_wall_02' };
const channels = { color: 'Diffuse', normal: 'nor_gl', rough: 'Rough' };
const headers = { 'User-Agent': 'HollowSignal-local-development/1.0' };
await mkdir(root, { recursive: true });
for (const [name, id] of Object.entries(assets)) {
  const missing = [];
  for (const suffix of Object.keys(channels)) {
    try { await access(resolve(root, `${name}-${suffix}.jpg`)); } catch { missing.push(suffix); }
  }
  if (!missing.length) continue;
  const response = await fetch(`https://api.polyhaven.com/files/${id}`, { headers, signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`${id}: ${response.status}`);
  const files = await response.json();
  for (const suffix of missing) {
    const file = files[channels[suffix]]['2k'].jpg;
    const download = await fetch(file.url, { headers, signal: AbortSignal.timeout(60000) });
    if (!download.ok) throw new Error(`${file.url}: ${download.status}`);
    const bytes = Buffer.from(await download.arrayBuffer());
    if (createHash('md5').update(bytes).digest('hex') !== file.md5) throw new Error(`Checksum failed: ${id}/${suffix}`);
    await writeFile(resolve(root, `${name}-${suffix}.jpg`), bytes);
    console.log(`${name}-${suffix}.jpg (${bytes.length} bytes, verified)`);
  }
}
