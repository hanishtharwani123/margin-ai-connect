// Explicit allowlist: avoid publishing environment files, Git state, build output or credentials.
import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
const sections = [
  [
    'React library',
    ['src/engine.ts', 'src/useReader.ts', 'src/selection.ts', 'src/index.tsx', 'src/style.css'],
  ],
  [
    'Reading lab',
    ['demo/app.tsx', 'demo/articles.ts', 'demo/illustration.tsx', 'demo/main.tsx', 'demo/page.css'],
  ],
  [
    'Verification',
    [
      'playwright.config.mjs',
      'e2e/reader.spec.mjs',
      'e2e/walkthrough.spec.mjs',
      'tests/engine.test.mjs',
      'tests/dom.test.mjs',
      'scripts/check-package.mjs',
    ],
  ],
  ['Documentation', ['README.md', 'docs/REVIEW.md', 'docs/ENGINEERING.md']],
  [
    'Packaging',
    [
      'package.json',
      'tsconfig.json',
      'tsconfig.lib.json',
      'scripts/css.mjs',
      'scripts/build.mjs',
      'scripts/serve.mjs',
      'scripts/source.mjs',
      '.github/workflows/ci.yml',
      '.github/workflows/pages.yml',
      '.prettierrc',
      '.gitignore',
    ],
  ],
];
const files = sections.flatMap(([, paths]) => paths);
const escapeHTML = (s) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const rows = await Promise.all(
  sections.map(async ([label, paths]) => {
    const entries = await Promise.all(
      paths.map(async (path) => {
        const code = await readFile(path, 'utf8');
        const lines = code.trimEnd().split('\n');
        return `<details name="code" ${path === 'src/engine.ts' ? 'open' : ''}><summary>${path}<small>${lines.length} lines</small></summary><pre tabindex="0" aria-label="${path}"><code>${lines.map((line) => '<span>' + escapeHTML(line) + '</span>').join('\n')}</code></pre></details>`;
      }),
    );
    return '<h2>' + label + '</h2>' + entries.join('');
  }),
);
const body = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Margin · Source</title><link rel="stylesheet" href="./source.css"></head>
<body><main><header><a href="./">← Reading lab</a> <a href="margin-source.zip" download>Download source ↓</a></header>
<h1>Inside Margin</h1>
<p>A React reading assistant by <a href="https://github.com/hanishtharwani123" rel="noreferrer">@hanishtharwani123</a> built with TensorPass AI Connect.</p>
<p>Start with <b>engine.ts</b> for the SDK call and context rules. Open <b>useReader.ts</b> for cancellation, then <b>dom.test.mjs</b> for a wallet round trip with a test double. The download also includes the npm lockfile.</p>
${rows.join('')}
<footer>Independent integration · AI-assisted development · <a href="./licenses.txt">Third-party notices</a></footer></main></body></html>`;
await writeFile('build/source.html', body);
await writeFile(
  'build/source.css',
  `
*{box-sizing:border-box}body{background:#f9faff;color:#1b2640;margin:0;font:16px/1.6 system-ui,sans-serif}main{margin:30px auto 64px;width:min(98%,1000px);padding:0 16px}header,footer{border-bottom:1px solid #d6dceb;display:flex;justify-content:space-between;padding:18px 0;gap:14px;flex-wrap:wrap}a{color:#3245c5;font-weight:620;text-underline-offset:4px}h1{font:700 clamp(36px,5vw,54px)/1 Georgia,serif;letter-spacing:-.045em;margin:48px 0 18px}h2{font-size:1.18rem;margin:32px 0 12px}p{max-width:72ch}details{border:1px solid #d9dfec;border-radius:10px;background:white;margin:6px 0;overflow:hidden}summary{cursor:pointer;color:#283dad;padding:12px 15px;overflow-wrap:anywhere;font-weight:600}small{float:right;color:#596583;font-weight:450}pre{margin:0;padding:20px 16px;background:#152038;color:#f6f8ff;font:14px/1.65 ui-monospace,monospace;overflow:auto;max-height:68vh;counter-reset:line}code span:before{counter-increment:line;content:counter(line);display:inline-block;text-align:right;color:#aab6d6;min-width:3ch;margin-right:20px;user-select:none}footer{margin-top:40px;font-size:.9rem}summary:focus-visible{outline:2px solid #394cee;outline-offset:-3px}
`,
);
execFileSync('zip', ['-X', '-q', 'build/margin-source.zip', ...files, 'package-lock.json']);
