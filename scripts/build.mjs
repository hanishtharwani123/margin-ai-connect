import { build } from 'esbuild';
import { mkdir, rm, writeFile, readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
const key = (process.env.TENSORPASS_SITE_KEY ?? '').trim();
if (key && !/^tpk_[A-Za-z0-9_-]+$/.test(key))
  throw Error('Use only the public TensorPass site key.');
await rm('build', { recursive: true, force: true });
await mkdir('build');
const base = {
  bundle: true,
  entryPoints: ['demo/main.tsx'],
  minify: true,
  jsx: 'automatic',
  target: ['es2022'],
  format: 'esm',
  define: { SITE_KEY: JSON.stringify(key), 'process.env.NODE_ENV': '"production"' },
  legalComments: 'eof',
};
const out = await build({
  ...base,
  outfile: 'build/reader.js',
  loader: { '.woff2': 'file' },
  assetNames: '[name]-[hash]',
  metafile: true,
});
const html = (css, js) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>Margin · Reading Lab</title><meta name="description" content="Select a passage and ask for a clearer explanation, a summary or an example. An independent AI Connect integration.">${css}</head><body><div id="root"></div><noscript>Margin requires JavaScript to read selections and run AI Connect.</noscript>${js}</body></html>`;
await writeFile(
  'build/index.html',
  html(
    '<link rel="stylesheet" href="./reader.css">',
    '<script type="module" src="./reader.js"></script>',
  ),
);
const bundles = await build({
  ...base,
  format: 'iife',
  write: false,
  outfile: 'offline.js',
  loader: { '.woff2': 'dataurl' },
});
const content = (ext) => bundles.outputFiles.find((f) => f.path.endsWith(ext)).text;
const notices = await Promise.all(
  [
    '@fontsource-variable/manrope',
    '@fontsource-variable/source-serif-4',
    'react',
    'react-dom',
    'lucide-react',
    '@tensorpass/aiconnect',
    '@tensorpass/aiconnect-react',
    '@tensorpass/aiconnect-design',
    'scheduler',
    '@modelcontextprotocol/core',
    '@modelcontextprotocol/client',
    '@opentelemetry/api',
    'zod',
    'jose',
    'pkce-challenge',
    'eventsource-parser',
    'eventsource',
    'pdfjs-dist',
  ].map(async (name) => {
    for (const file of ['LICENSE', 'LICENSE.md', 'LICENSE.txt'])
      try {
        return name + '\n' + (await readFile('node_modules/' + name + '/' + file, 'utf8'));
      } catch {}
    throw Error('Missing license for ' + name);
  }),
);
for (const pkg of ['aiconnect', 'aiconnect-react', 'aiconnect-design']) {
  notices.push(await readFile('node_modules/@tensorpass/' + pkg + '/NOTICE', 'utf8'));
}
const notice = notices.join('\n\n');
await writeFile('build/licenses.txt', notice);
await writeFile(
  'Margin.html',
  html(
    '<style>' + content('.css') + '</style>',
    '<script>' + content('.js').replace(/<\/script/gi, '<\\/script') + '</script>',
  ) +
    '\n<!--' +
    notice.replaceAll('--', '- -') +
    '-->',
);
console.log(
  'Demo built. Compressed JS:',
  gzipSync(await readFile('build/reader.js')).length,
  'bytes',
);
console.log(
  'Included packages:',
  [
    ...new Set(
      Object.keys(out.metafile.inputs)
        .filter((x) => x.startsWith('node_modules/'))
        .map((x) => x.split('/')[1]),
    ),
  ].join(', '),
);

await import('./source.mjs');
