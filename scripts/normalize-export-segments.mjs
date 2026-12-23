import fs from 'node:fs';
import path from 'node:path';

/**
 * Normalizes Next.js 16.5.3 Windows static-export segment RSC filenames in `out/`.
 *
 * On Windows, `next export` passes backslash-delimited relative paths from
 * `collectSegmentPaths` into `convertSegmentPathToStaticExportFilename`, emitting
 * nested directories such as `out/vi/best/__next.vi/best/__PAGE__.txt` instead of
 * the dot-delimited `out/vi/best/__next.vi.best.__PAGE__.txt` requested by the
 * client router during `<Link>` prefetching and SPA navigation.
 *
 * On POSIX systems this script is a safe no-op.
 */
const outDir = path.resolve(process.cwd(), 'out');

function walkDirs(dir, visitor) {
  if (!fs.existsSync(dir)) {
    return;
  }
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      visitor(dir, entry.name, full);
      walkDirs(full, visitor);
    }
  }
}

function collectFiles(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectFiles(full));
    } else {
      files.push(full);
    }
  }
  return files;
}

let copiedCount = 0;

walkDirs(outDir, (parentDir, dirName, fullDir) => {
  if (!dirName.startsWith('__next.')) {
    return;
  }
  const nestedFiles = collectFiles(fullDir);
  for (const file of nestedFiles) {
    const relFromParent = path.relative(parentDir, file);
    const segments = relFromParent.split(path.sep);
    if (segments.length < 2) {
      continue;
    }
    const flattenedName = segments.join('.');
    const targetPath = path.join(parentDir, flattenedName);
    if (!fs.existsSync(targetPath)) {
      fs.copyFileSync(file, targetPath);
      copiedCount += 1;
    }
  }
});

if (copiedCount > 0) {
  process.stdout.write(
    `Normalized ${copiedCount} static-export RSC segment file(s) in out/.\n`,
  );
}
