import { rm, cp, mkdir, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';

await rm("dist",{recursive:true,force:true});
await cp("drizzle","dist/drizzle",{recursive:true});
await mkdir('dist/client', { recursive: true });
await mkdir('dist/server', { recursive: true });
await cp('web', 'dist/client', {
  recursive: true,
  filter: path => !path.endsWith('.html')
});
await build({
  entryPoints: ['worker/index.js'],
  outfile: 'dist/server/index.js',
  bundle: true,
  format: 'esm',
  platform: 'browser',
  loader: { '.html': 'text' },
  minify: true,
});
const config = {
  main: 'index.js',
  compatibility_date: '2026-05-15',
  assets: { directory: '../client', binding: 'ASSETS' },
  d1_databases: [{ migrations_dir: '../drizzle', binding: 'DB', database_name: 'film-mate', database_id: '00000000-0000-4000-8000-000000000000' }],
};
await writeFile('dist/server/wrangler.json', JSON.stringify(config, null, 2));
