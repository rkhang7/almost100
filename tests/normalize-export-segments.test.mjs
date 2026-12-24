import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  isPathStrictlyInsideRoot,
  normalizeExportSegments,
  parseNestedRscSegmentRelativePath,
} from '../scripts/normalize-export-segments-lib.mjs';

function makeTempDir(prefix = 'almost100-norm-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeFileRecursive(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content);
}

test('NORM-01: parseNestedRscSegmentRelativePath handles Windows-style and POSIX-style RSC paths', () => {
  const winParsed = parseNestedRscSegmentRelativePath('__next.vi\\best\\__PAGE__.txt');
  assert.equal(winParsed.valid, true);
  assert.equal(winParsed.flattenedFilename, '__next.vi.best.__PAGE__.txt');

  const posixParsed = parseNestedRscSegmentRelativePath('__next.vi/perfect-circle/__PAGE__.txt');
  assert.equal(posixParsed.valid, true);
  assert.equal(posixParsed.flattenedFilename, '__next.vi.perfect-circle.__PAGE__.txt');

  const defaultParsed = parseNestedRscSegmentRelativePath('__next.@modal/login/__DEFAULT__.txt');
  assert.equal(defaultParsed.valid, true);
  assert.equal(defaultParsed.flattenedFilename, '__next.@modal.login.__DEFAULT__.txt');
});

test('NORM-02: parseNestedRscSegmentRelativePath rejects already normalized, non-RSC, and traversal paths', () => {
  assert.equal(parseNestedRscSegmentRelativePath('__next.vi.best.__PAGE__.txt').valid, false);
  assert.equal(parseNestedRscSegmentRelativePath('__next.vi/best/logo.png').valid, false);
  assert.equal(parseNestedRscSegmentRelativePath('__next.vi/best/notes.txt').valid, false);
  assert.equal(parseNestedRscSegmentRelativePath('__next.vi/best/app.js').valid, false);
  assert.equal(parseNestedRscSegmentRelativePath('__next.vi/best/index.html').valid, false);
  assert.equal(parseNestedRscSegmentRelativePath('__next.vi/../__PAGE__.txt').valid, false);
  assert.equal(parseNestedRscSegmentRelativePath('__next./best/__PAGE__.txt').valid, false);
  assert.equal(parseNestedRscSegmentRelativePath('assets/logo.png').valid, false);
});

test('NORM-03: normalizes nested RSC segment files and ignores PNG, JPG, SVG, CSS, JS, HTML, and non-RSC txt', (t) => {
  const tmp = makeTempDir();
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  const outDir = path.join(tmp, 'out');
  writeFileRecursive(
    path.join(outDir, 'vi', 'best', '__next.vi', 'best', '__PAGE__.txt'),
    'rsc-best-page',
  );
  // Nested unrelated assets inside __next.* (reproducing ISSUE-P3-10 fixture)
  writeFileRecursive(
    path.join(outDir, 'vi', 'best', '__next.vi', 'best', 'fixture.png'),
    Buffer.from([0x89, 0x50, 0x4e, 0x47]),
  );
  writeFileRecursive(
    path.join(outDir, 'vi', 'best', '__next.vi', 'best', 'photo.jpg'),
    Buffer.from([0xff, 0xd8, 0xff]),
  );
  writeFileRecursive(
    path.join(outDir, 'vi', 'best', '__next.vi', 'best', 'icon.svg'),
    '<svg/>',
  );
  writeFileRecursive(
    path.join(outDir, 'vi', 'best', '__next.vi', 'best', 'style.css'),
    'body{}',
  );
  writeFileRecursive(
    path.join(outDir, 'vi', 'best', '__next.vi', 'best', 'chunk.js'),
    'console.log(1)',
  );
  writeFileRecursive(
    path.join(outDir, 'vi', 'best', '__next.vi', 'best', 'index.html'),
    '<html></html>',
  );
  writeFileRecursive(
    path.join(outDir, 'vi', 'best', '__next.vi', 'best', 'notes.txt'),
    'unrelated text file',
  );

  const res = normalizeExportSegments({ outDir });
  assert.equal(res.exists, true);
  assert.equal(res.copiedCount, 1);
  assert.equal(res.skippedNonRscCount, 7);

  const expectedTarget = path.join(outDir, 'vi', 'best', '__next.vi.best.__PAGE__.txt');
  assert.equal(fs.readFileSync(expectedTarget, 'utf8'), 'rsc-best-page');

  for (const forbidden of [
    '__next.vi.best.fixture.png',
    '__next.vi.best.photo.jpg',
    '__next.vi.best.icon.svg',
    '__next.vi.best.style.css',
    '__next.vi.best.chunk.js',
    '__next.vi.best.index.html',
    '__next.vi.best.notes.txt',
  ]) {
    assert.equal(
      fs.existsSync(path.join(outDir, 'vi', 'best', forbidden)),
      false,
      `${forbidden} must NOT be copied`,
    );
  }
});

test('NORM-04: repeated execution is idempotent and preserves existing valid target', (t) => {
  const tmp = makeTempDir();
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  const outDir = path.join(tmp, 'out');
  const nestedSrc = path.join(outDir, 'vi', 'about', '__next.vi', 'about', '__PAGE__.txt');
  const flatTarget = path.join(outDir, 'vi', 'about', '__next.vi.about.__PAGE__.txt');

  writeFileRecursive(nestedSrc, 'rsc-about-payload');
  writeFileRecursive(flatTarget, 'rsc-about-payload');

  const first = normalizeExportSegments({ outDir });
  assert.equal(first.copiedCount, 0);
  assert.equal(first.existingValidCount, 1);

  const second = normalizeExportSegments({ outDir });
  assert.equal(second.copiedCount, 0);
  assert.equal(second.existingValidCount, 1);
  assert.equal(fs.readFileSync(flatTarget, 'utf8'), 'rsc-about-payload');
});

test('NORM-05: POSIX already-flattened output performs zero mutations', (t) => {
  const tmp = makeTempDir();
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  const outDir = path.join(tmp, 'out');
  const flatTarget = path.join(outDir, 'vi', 'best', '__next.vi.best.__PAGE__.txt');
  writeFileRecursive(flatTarget, 'posix-flat-rsc');
  writeFileRecursive(path.join(outDir, 'vi', 'best', 'index.html'), '<html></html>');
  writeFileRecursive(path.join(outDir, '_next', 'static', 'chunks', 'main.js'), 'js');

  const res = normalizeExportSegments({ outDir });
  assert.equal(res.copiedCount, 0);
  assert.equal(res.existingValidCount, 0);
  assert.equal(res.skippedNonRscCount, 0);
  assert.equal(fs.readFileSync(flatTarget, 'utf8'), 'posix-flat-rsc');
});

test('NORM-06: missing output directory returns safely without creating files', (t) => {
  const tmp = makeTempDir();
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  const missingOut = path.join(tmp, 'does-not-exist');
  const res = normalizeExportSegments({ outDir: missingOut });
  assert.equal(res.exists, false);
  assert.equal(res.copiedCount, 0);
  assert.equal(fs.existsSync(missingOut), false);
});

test('NORM-07: detects conflicting destination content without overwriting', (t) => {
  const tmp = makeTempDir();
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  const outDir = path.join(tmp, 'out');
  const nestedSrc = path.join(outDir, 'vi', 'find-center', '__next.vi', 'find-center', '__PAGE__.txt');
  const flatTarget = path.join(outDir, 'vi', 'find-center', '__next.vi.find-center.__PAGE__.txt');

  writeFileRecursive(nestedSrc, 'new-payload');
  writeFileRecursive(flatTarget, 'different-existing-payload');

  assert.throws(
    () => normalizeExportSegments({ outDir }),
    /Conflicting static-export RSC segment destination/,
  );
  // Existing destination must remain untouched
  assert.equal(fs.readFileSync(flatTarget, 'utf8'), 'different-existing-payload');
});

test('NORM-08: skips symbolic links and never reads or writes outside output root', (t) => {
  const tmp = makeTempDir();
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  const outDir = path.join(tmp, 'out');
  const outsideFile = path.join(tmp, 'outside-secret.txt');
  const outsideDir = path.join(tmp, 'outside-dir');
  writeFileRecursive(outsideFile, 'secret-content');
  writeFileRecursive(path.join(outsideDir, 'nested', '__PAGE__.txt'), 'outside-rsc');
  fs.mkdirSync(path.join(outDir, 'vi', 'best', '__next.vi', 'best'), { recursive: true });

  assert.equal(isPathStrictlyInsideRoot(tmp, outDir), true);
  assert.equal(isPathStrictlyInsideRoot(outDir, outsideFile), false);

  let symlinkCreated = true;
  try {
    fs.symlinkSync(
      outsideFile,
      path.join(outDir, 'vi', 'best', '__next.vi', 'best', '__PAGE__.txt'),
      'file',
    );
    fs.symlinkSync(
      outsideDir,
      path.join(outDir, 'vi', 'best', '__next.outside'),
      'dir',
    );
  } catch {
    symlinkCreated = false;
  }

  if (symlinkCreated) {
    const res = normalizeExportSegments({ outDir });
    assert.equal(res.copiedCount, 0);
    assert.ok(res.skippedSymlinkCount >= 1);
    assert.equal(
      fs.existsSync(path.join(outDir, 'vi', 'best', '__next.vi.best.__PAGE__.txt')),
      false,
    );
    assert.equal(
      fs.existsSync(path.join(outDir, 'vi', 'best', '__next.outside.nested.__PAGE__.txt')),
      false,
    );
  }
});
