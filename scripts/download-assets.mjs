import { mkdir, writeFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const directory = fileURLToPath(new URL('../public/assets/', import.meta.url));
await mkdir(directory, { recursive: true });
const sets = [
  ['ground', 'forrest_ground_01'],
  ['bark', 'bark_brown_01'],
  ['wood', 'weathered_brown_planks'],
  ['rock', 'rock_boulder_dry'],
  ['concrete', 'concrete_wall_006'],
];

async function download(url, filename) {
  const destination = path.join(directory, filename);
  try { await access(destination); return; } catch { /* Download missing assets only. */ }
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status}: ${url}`);
  const data = Buffer.from(await response.arrayBuffer());
  if (data.length < 1000) throw new Error(`Invalid image: ${filename}`);
  await writeFile(destination, data);
  console.log(`${filename}: ${(data.length / 1048576).toFixed(2)} MB`);
}

for (const [prefix, id] of sets) {
  const response = await fetch(`https://api.polyhaven.com/files/${id}`);
  if (!response.ok) throw new Error(`Asset metadata: ${response.status}`);
  const maps = await response.json();
  for (const [map, suffix] of [['diff', 'color'], ['nor_gl', 'normal'], ['rough', 'rough']]) {
    const key = Object.keys(maps).find((key) =>
      key.toLowerCase() === map || (map === 'diff' && key.toLowerCase() === 'diffuse'));
    if (!key || !maps[key]['2k']?.jpg) throw new Error(`Missing ${id} ${map}`);
    await download(maps[key]['2k'].jpg.url, `${prefix}-${suffix}.jpg`);
  }
}
await download('https://ids.si.edu/ids/deliveryService?id=FS-5998_06&max=1600', 'face-original.jpg');
await download('https://ids.si.edu/ids/deliveryService?id=FS-8531_19&max=1600', 'apparition-original.jpg');
await download('https://www.charlieintel.com/cdn-image/wp-content/uploads/2023/10/31/geisha-roblox-monster-1024x576.jpg?width=1200&quality=75&format=auto', 'apparition-reference.jpg');
const pineResponse = await fetch('https://api.polyhaven.com/files/pine_tree_01');
if (!pineResponse.ok) throw new Error(`Pine foliage metadata: ${pineResponse.status}`);
const pine = await pineResponse.json();
for (const [map, suffix] of [['twig_diff', 'color'], ['twig_alpha', 'alpha'], ['twig_nor_gl', 'normal']]) {
  await download(pine[map]['2k'].jpg.url, `pine-${suffix}.jpg`);
}
console.log('All assets available locally. No runtime external requests are needed.');
