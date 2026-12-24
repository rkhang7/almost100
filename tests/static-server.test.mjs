import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  resolveStaticRequestPath,
  startStaticServer,
  validateStaticExportDir,
} from '../scripts/static-server-lib.mjs';

function makeTempOut() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'almost100-static-srv-'));
  const outDir = path.join(dir, 'out');
  fs.mkdirSync(path.join(outDir, 'vi', 'best'), { recursive: true });
  fs.mkdirSync(path.join(outDir, '_next', 'static', 'chunks'), { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), '<html><body>Home</body></html>');
  fs.writeFileSync(path.join(outDir, '404.html'), '<html><body>404</body></html>');
  fs.writeFileSync(
    path.join(outDir, 'vi', 'best', 'index.html'),
    '<html><body>Best</body></html>',
  );
  fs.writeFileSync(
    path.join(outDir, 'vi', 'best', '__next.vi.best.__PAGE__.txt'),
    'rsc-segment-data',
  );
  fs.writeFileSync(
    path.join(outDir, '_next', 'static', 'chunks', 'main.js'),
    'console.log("ok");',
  );
  fs.writeFileSync(path.join(dir, '.env'), 'SECRET=123');
  fs.writeFileSync(path.join(dir, 'secret.txt'), 'outside-secret');
  fs.writeFileSync(path.join(outDir, '.env.local'), 'DOTFILE_IN_OUT=1');
  return { root: dir, outDir };
}

test('STATIC-SRV-01: validateStaticExportDir fails with actionable message when out/ is missing', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'almost100-missing-out-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  assert.throws(
    () => validateStaticExportDir(path.join(dir, 'out')),
    /npm run build/,
  );
});

test('STATIC-SRV-02: serves index.html, trailing slashes, query strings, RSC txt, and 404 on missing paths', async (t) => {
  const { root, outDir } = makeTempOut();
  const server = await startStaticServer({ outDir, port: 0 });
  t.after(async () => {
    await server.close();
    fs.rmSync(root, { recursive: true, force: true });
  });

  assert.ok(server.url.startsWith('http://127.0.0.1:'));
  assert.ok(server.port > 0);

  const homeRes = await fetch(`${server.url}/`);
  assert.equal(homeRes.status, 200);
  assert.match(homeRes.headers.get('content-type') ?? '', /text\/html/);
  assert.match(await homeRes.text(), /Home/);

  const bestSlashRes = await fetch(`${server.url}/vi/best/?v=1&seed=42`);
  assert.equal(bestSlashRes.status, 200);
  assert.match(await bestSlashRes.text(), /Best/);

  const bestNoSlashRes = await fetch(`${server.url}/vi/best`);
  assert.equal(bestNoSlashRes.status, 200);
  assert.match(await bestNoSlashRes.text(), /Best/);

  const rscRes = await fetch(`${server.url}/vi/best/__next.vi.best.__PAGE__.txt`);
  assert.equal(rscRes.status, 200);
  assert.match(rscRes.headers.get('content-type') ?? '', /text\/plain/);
  assert.equal(await rscRes.text(), 'rsc-segment-data');

  const jsRes = await fetch(`${server.url}/_next/static/chunks/main.js`);
  assert.equal(jsRes.status, 200);
  assert.match(jsRes.headers.get('content-type') ?? '', /javascript/);

  const missingProtoRes = await fetch(`${server.url}/prototype.html`);
  assert.equal(missingProtoRes.status, 404);

  const missingHarnessRes = await fetch(`${server.url}/dev/engine-harness/`);
  assert.equal(missingHarnessRes.status, 404);
});

test('STATIC-SRV-03: blocks directory traversal, dotfiles, .env, and symlink escapes', async (t) => {
  const { root, outDir } = makeTempOut();
  const server = await startStaticServer({ outDir, port: 0 });
  t.after(async () => {
    await server.close();
    fs.rmSync(root, { recursive: true, force: true });
  });

  // Path traversal checks
  assert.equal(
    resolveStaticRequestPath(server.outDir, '/../secret.txt').status,
    403,
  );
  assert.equal(
    resolveStaticRequestPath(server.outDir, '/%2e%2e/.env').status,
    403,
  );
  assert.equal(
    resolveStaticRequestPath(server.outDir, '/.env.local').status,
    404,
  );

  const envHttpRes = await fetch(`${server.url}/.env.local`);
  assert.equal(envHttpRes.status, 404);

  const traversalHttpRes = await fetch(`${server.url}/%2e%2e/secret.txt`);
  assert.ok(traversalHttpRes.status === 403 || traversalHttpRes.status === 404);

  // Symlink escape check
  let symlinkCreated = true;
  try {
    fs.symlinkSync(
      path.join(root, 'secret.txt'),
      path.join(outDir, 'escape.txt'),
      'file',
    );
  } catch {
    symlinkCreated = false;
  }
  if (symlinkCreated) {
    const symRes = await fetch(`${server.url}/escape.txt`);
    assert.equal(symRes.status, 404);
  }
});
