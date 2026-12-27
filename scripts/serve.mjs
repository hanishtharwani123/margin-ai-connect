import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
const mime = {
  '.html': 'text/html',
  '.woff2': 'font/woff2',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.txt': 'text/plain',
  '.png': 'image/png',
  '.webm': 'video/webm',
  '.zip': 'application/zip',
};
const port = Number(process.env.PORT || 5173);
createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  const file = path === '/' ? 'index.html' : path.slice(1);
  try {
    if (!/^[a-zA-Z0-9._-]+$/.test(file) || !Object.hasOwn(mime, extname(file))) throw Error();
    const bytes = await readFile('build/' + file);
    res.setHeader('Content-Type', mime[extname(file)]);
    res.end(bytes);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
