import { cp, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const path of ['index.html', 'styles.css', 'app.js', 'version-2.html', 'version-2.css', 'version-2.js', 'version-switcher.css', 'assets']) {
  await cp(new URL(path, root), new URL(path, output), { recursive: true });
}
console.log(`Site statique prêt : ${fileURLToPath(output)}`);
