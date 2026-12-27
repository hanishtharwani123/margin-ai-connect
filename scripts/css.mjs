import { copyFile } from 'node:fs/promises';
await copyFile('src/style.css', 'dist/style.css');
