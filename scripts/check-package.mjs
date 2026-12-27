import { execFileSync } from 'node:child_process';
import { mkdtemp, writeFile, readFile, rm, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { strict as assert } from 'node:assert';
import { build } from 'esbuild';

// Use the actual npm tarball, with peers resolved from the enclosing install.
const project = await mkdtemp(resolve('.consumer-'));
try {
  const pack = JSON.parse(
    execFileSync('npm', ['pack', '--ignore-scripts', '--json', '--pack-destination', project], {
      encoding: 'utf8',
    }),
  )[0];
  const lib = resolve(project, 'node_modules', pack.name);
  await mkdir(lib, { recursive: true });
  execFileSync('tar', ['-xzf', resolve(project, pack.filename), '--strip-components=1', '-C', lib]);
  assert.ok(
    pack.files.every(
      (file) => file.path.startsWith('dist/') || ['README.md', 'package.json'].includes(file.path),
    ),
  );
  await writeFile(resolve(project, 'package.json'), '{"private":true,"type":"module"}');
  const consumer = `import { Margin } from '${pack.name}'
 import { AiConnect } from '@tensorpass/aiconnect'
 import { AiConnectProvider } from '@tensorpass/aiconnect-react'
 import '${pack.name}/style.css'
 import '@tensorpass/aiconnect-react/styles.css'
 const client=new AiConnect()
 export function Demo(){return <AiConnectProvider client={client}><Margin onSave={note=>note.passage.trim()}><article>Hello</article></Margin></AiConnectProvider>}`;
  await writeFile(resolve(project, 'app.tsx'), consumer);
  execFileSync(
    process.execPath,
    [
      resolve('node_modules/typescript/bin/tsc'),
      '--strict',
      '--skipLibCheck',
      '--noEmit',
      '--target',
      'ES2022',
      '--module',
      'ESNext',
      '--moduleResolution',
      'Bundler',
      '--jsx',
      'react-jsx',
      'app.tsx',
    ],
    { cwd: project, stdio: 'inherit' },
  );
  const output = await build({
    absWorkingDir: project,
    entryPoints: ['app.tsx'],
    bundle: true,
    format: 'esm',
    outfile: 'out.js',
    jsx: 'automatic',
    write: false,
  });
  assert.ok(output.outputFiles.find((f) => f.path.endsWith('.css'))?.text.includes('.mg-shell'));
  assert.ok((await readFile(resolve(lib, 'dist/index.js'), 'utf8')).startsWith("'use client'"));
  await writeFile(
    resolve(project, 'smoke.mjs'),
    `import {prepare} from '${pack.name}'
 import assert from 'node:assert/strict'
 assert.equal(prepare({action:'Explain',passage:'Queue'}).label,'Explanation')`,
  );
  execFileSync(process.execPath, ['smoke.mjs'], { cwd: project, stdio: 'inherit' });
  console.log(
    'Package verified:',
    pack.filename,
    '·',
    pack.entryCount,
    'files ·',
    pack.size,
    'bytes',
  );
} finally {
  await rm(project, { recursive: true, force: true });
}
