import { copyFile, mkdir, readFile } from 'node:fs/promises';
// Metro doesn't emit MapLibre's module worker from import.meta.url.
// Serve the pinned npm package's worker locally, not from an unpinned CDN.
const source = new URL('../node_modules/maplibre-gl/', import.meta.url);
const target = new URL('../public/maplibre/', import.meta.url);
await mkdir(target, { recursive: true });
for (const name of ['maplibre-gl-worker.mjs', 'maplibre-gl-shared.mjs']) {
  await copyFile(new URL('dist/' + name, source), new URL(name, target));
}
await copyFile(new URL('LICENSE.txt', source), new URL('LICENSE.txt', target));
const { version } = JSON.parse(await readFile(new URL('package.json', source), 'utf8'));
console.log('Prepared local MapLibre worker v' + version);
