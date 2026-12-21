import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};
createServer(async (req, res) => {
  const path = new URL(req.url, 'http://127.0.0.1').pathname;
  const name = /^\/(media\/)?[\w-]+\.(js|css|woff2?)$/.test(path) ? path : '/index.html';
  try {
    const body = await readFile('dist/studio/browser' + name);
    res.writeHead(200, { 'Content-Type': types[extname(name)] }).end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(4291, '127.0.0.1');
