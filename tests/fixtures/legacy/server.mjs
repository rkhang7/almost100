import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.LEGACY_FIXTURE_PORT ?? '3101');
const host = '127.0.0.1';

const prototypeHtml = fs.readFileSync(
  path.join(__dirname, 'prototype.html'),
  'utf8',
);
const scoreFormatJs = fs.readFileSync(
  path.join(__dirname, 'score-format.js'),
  'utf8',
);

const legacyHomeStubHtml = `<!doctype html>
<html lang="vi">
<head><meta charset="utf-8"><title>Almost100 Legacy Fixture Home</title></head>
<body><main><h1>Almost100 Legacy Fixture</h1><a href="/prototype.html">Mở prototype</a></main></body>
</html>`;

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://${host}:${port}`);

  if (url.pathname === '/' || url.pathname === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(legacyHomeStubHtml);
    return;
  }

  if (url.pathname === '/prototype.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(prototypeHtml);
    return;
  }

  if (url.pathname === '/score-format.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
    res.end(scoreFormatJs);
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not Found');
});

server.listen(port, host, () => {
  process.stdout.write(
    `Legacy prototype fixture server listening at http://${host}:${port}\n`,
  );
});

const shutdown = () => {
  server.close(() => process.exit(0));
  if (typeof server.closeAllConnections === 'function') {
    server.closeAllConnections();
  }
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
