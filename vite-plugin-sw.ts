import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';
import type { Plugin, ResolvedConfig } from 'vite';

/**
 * Erzeugt nach dem Build `sw.js` aus `src/sw/sw.template.js`.
 * Die Liste aller Build-Dateien wird vorab gecacht; die Version ist ein Hash
 * über deren Inhalt, sodass jede Änderung einen neuen App-Cache erzeugt.
 */
export function serviceWorkerPlugin(): Plugin {
  let config: ResolvedConfig;

  async function listFiles(dir: string): Promise<string[]> {
    const entries = await readdir(dir, { withFileTypes: true });
    const nested = await Promise.all(
      entries.map((entry) => {
        const path = join(dir, entry.name);
        return entry.isDirectory() ? listFiles(path) : Promise.resolve([path]);
      }),
    );
    return nested.flat();
  }

  return {
    name: 'redo-service-worker',
    apply: 'build',
    configResolved(resolved) {
      config = resolved;
    },
    async closeBundle() {
      const outDir = resolve(config.root, config.build.outDir);
      const files = (await listFiles(outDir))
        .map((file) => relative(outDir, file).split(sep).join('/'))
        .filter((file) => file !== 'sw.js' && !file.endsWith('.map'))
        .sort();
      const hash = createHash('sha256');
      for (const file of files) {
        hash.update(file);
        hash.update(await readFile(join(outDir, file)));
      }
      const version = hash.digest('hex').slice(0, 12);
      const assets = ['./', ...files.map((file) => `./${file}`)];
      const template = await readFile(resolve(config.root, 'src/sw/sw.template.js'), 'utf8');
      const output = template
        .replace("'__VERSION__'", JSON.stringify(version))
        .replace('__ASSETS__', JSON.stringify(assets, null, 2));
      await writeFile(join(outDir, 'sw.js'), output);
      config.logger.info(`ReDo Service Worker: ${assets.length} Dateien, Version ${version}`);
    },
  };
}
