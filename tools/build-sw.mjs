// Writes sw.js with the list of every file the game needs offline and a version
// hash of their contents. Run after changing any game file:  npm run build:sw
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const KEEP = /\.(html|js|css|json|webmanifest|svg|png|webp|mp3|ttf|txt)$/;

async function walk(dir) {
  const out = [];
  for (const e of await readdir(join(root, dir), { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else if (KEEP.test(e.name)) out.push(p.split(sep).join('/'));
  }
  return out;
}

export async function listOfflineFiles() {
  const files = ['index.html', 'operator.html', 'card.html', 'manifest.webmanifest', ...(await walk('src')), ...(await walk('assets'))].filter((f) => !f.startsWith('assets/art/') && !f.startsWith('assets/audio/') && !/^assets\/sprites\/.*\.png$/.test(f));
  return files.sort();
}

export async function buildServiceWorker() {
  const files = await listOfflineFiles();
  const hash = createHash('sha256');
  for (const f of files) hash.update(f).update(await readFile(join(root, f)));
  const template = await readFile(join(root, 'tools/sw-template.js'), 'utf8');
  const body = template
    .replace('__VERSION__', hash.digest('hex').slice(0, 12))
    .replace('__FILES__', JSON.stringify(files.map((f) => (f === 'index.html' ? './' : f)), null, 2));
  await writeFile(join(root, 'sw.js'), body);
  return { files: files.length };
}

if (process.argv[1] && relative(process.argv[1], fileURLToPath(import.meta.url)) === '') {
  const r = await buildServiceWorker();
  console.log(`sw.js written, ${r.files} files precached`);
}
