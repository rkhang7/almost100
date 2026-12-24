import fs from 'node:fs';
import path from 'node:path';

export const RECOGNIZED_RSC_SEGMENT_FILENAMES = new Set([
  '__PAGE__.txt',
  '__DEFAULT__.txt',
  '_tree.txt',
  '_head.txt',
  '_full.txt',
]);

const SEGMENT_PREFIX = '__next.';
const VALID_SEGMENT_PART_RE = /^[a-zA-Z0-9\-_@!$]+$/;

/**
 * Checks whether a single Next.js route segment directory name matches
 * Next.js static export segment encoding (`segment-value-encoding.js`).
 */
export function isValidSegmentPart(part) {
  return (
    typeof part === 'string' &&
    part.length > 0 &&
    part !== '.' &&
    part !== '..' &&
    VALID_SEGMENT_PART_RE.test(part)
  );
}

/**
 * Parses a relative path from a route directory (containing a `__next.*` directory)
 * to a candidate nested RSC segment file. Accepts both `/` and `\` separators.
 */
export function parseNestedRscSegmentRelativePath(relativePath) {
  if (typeof relativePath !== 'string' || relativePath.length === 0) {
    return { valid: false, reason: 'empty-path' };
  }

  const segments = relativePath.split(/[\\/]/);
  if (segments.some((seg) => seg.length === 0)) {
    return { valid: false, reason: 'empty-segment' };
  }

  if (segments.length < 2) {
    return { valid: false, reason: 'not-nested' };
  }

  const rootDirSegment = segments[0];
  if (!rootDirSegment.startsWith(SEGMENT_PREFIX)) {
    return { valid: false, reason: 'missing-next-prefix' };
  }

  const firstPart = rootDirSegment.slice(SEGMENT_PREFIX.length);
  if (!isValidSegmentPart(firstPart)) {
    return { valid: false, reason: 'invalid-root-segment' };
  }

  for (let i = 1; i < segments.length - 1; i += 1) {
    if (!isValidSegmentPart(segments[i])) {
      return { valid: false, reason: 'invalid-intermediate-segment' };
    }
  }

  const leafFilename = segments[segments.length - 1];
  if (!RECOGNIZED_RSC_SEGMENT_FILENAMES.has(leafFilename)) {
    return { valid: false, reason: 'unrecognized-rsc-filename' };
  }

  return {
    valid: true,
    segments,
    flattenedFilename: segments.join('.'),
  };
}

/**
 * Verifies that `candidatePath` resides strictly inside `rootRealPath`.
 */
export function isPathStrictlyInsideRoot(rootRealPath, candidatePath) {
  const rel = path.relative(rootRealPath, candidatePath);
  return (
    rel.length > 0 &&
    rel !== '..' &&
    !rel.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(rel)
  );
}

function safeLstat(targetPath) {
  try {
    return fs.lstatSync(targetPath);
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      return null;
    }
    throw err;
  }
}

function collectNestedSegmentEntries(realOutRoot, currentDir, state) {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isSymbolicLink()) {
      state.skippedSymlinkCount += 1;
      continue;
    }

    const entryRealPath = fs.realpathSync(fullPath);
    if (!isPathStrictlyInsideRoot(realOutRoot, entryRealPath)) {
      state.skippedSymlinkCount += 1;
      continue;
    }

    if (entry.isDirectory()) {
      collectNestedSegmentEntries(realOutRoot, fullPath, state);
    } else if (entry.isFile()) {
      state.files.push(fullPath);
    }
  }
}

/**
 * Normalizes Next.js Windows static-export RSC segment files inside `outDir`.
 *
 * Next.js static export (`next build` with `output: 'export'`) passes
 * backslash-delimited relative paths from `collectSegmentPaths` into
 * `convertSegmentPathToStaticExportFilename`, which only replaces `/`.
 * As a result, Windows builds emit nested directories such as
 * `out/vi/best/__next.vi/best/__PAGE__.txt` instead of the dot-delimited
 * `out/vi/best/__next.vi.best.__PAGE__.txt` requested by the client router.
 * On POSIX systems, Next.js already writes dot-delimited filenames directly,
 * so no nested `__next.*` directories exist in standard POSIX build output.
 */
export function normalizeExportSegments(options = {}) {
  const outDir = path.resolve(options.outDir ?? path.resolve(process.cwd(), 'out'));

  const outStat = safeLstat(outDir);
  if (!outStat) {
    return {
      exists: false,
      outDir,
      copiedCount: 0,
      existingValidCount: 0,
      skippedNonRscCount: 0,
      skippedSymlinkCount: 0,
      copiedFiles: [],
      conflicts: [],
    };
  }

  if (outStat.isSymbolicLink() || !outStat.isDirectory()) {
    throw new Error(`Output root is not a real directory: ${outDir}`);
  }

  const realOutRoot = fs.realpathSync(outDir);
  const summary = {
    exists: true,
    outDir: realOutRoot,
    copiedCount: 0,
    existingValidCount: 0,
    skippedNonRscCount: 0,
    skippedSymlinkCount: 0,
    copiedFiles: [],
    conflicts: [],
  };

  function visitRouteDir(routeDir) {
    const entries = fs.readdirSync(routeDir, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      const fullPath = path.join(routeDir, entry.name);
      if (entry.isSymbolicLink()) {
        summary.skippedSymlinkCount += 1;
        continue;
      }

      if (!entry.isDirectory()) {
        continue;
      }

      const entryRealPath = fs.realpathSync(fullPath);
      if (!isPathStrictlyInsideRoot(realOutRoot, entryRealPath)) {
        summary.skippedSymlinkCount += 1;
        continue;
      }

      if (entry.name.startsWith(SEGMENT_PREFIX)) {
        const nestedState = { files: [], skippedSymlinkCount: 0 };
        collectNestedSegmentEntries(realOutRoot, entryRealPath, nestedState);
        summary.skippedSymlinkCount += nestedState.skippedSymlinkCount;

        for (const sourceFile of nestedState.files) {
          const relFromParent = path.relative(routeDir, sourceFile);
          const parsed = parseNestedRscSegmentRelativePath(relFromParent);
          if (!parsed.valid) {
            summary.skippedNonRscCount += 1;
            continue;
          }

          const targetPath = path.join(routeDir, parsed.flattenedFilename);
          if (!isPathStrictlyInsideRoot(realOutRoot, targetPath)) {
            throw new Error(
              `Refusing to write outside output root: ${targetPath}`,
            );
          }

          const sourceBytes = fs.readFileSync(sourceFile);
          const existingTargetStat = safeLstat(targetPath);

          if (existingTargetStat) {
            if (existingTargetStat.isSymbolicLink() || !existingTargetStat.isFile()) {
              summary.conflicts.push({
                sourceFile,
                targetPath,
                reason: 'target-not-regular-file',
              });
              continue;
            }

            const existingBytes = fs.readFileSync(targetPath);
            if (Buffer.compare(sourceBytes, existingBytes) === 0) {
              summary.existingValidCount += 1;
              continue;
            }

            summary.conflicts.push({
              sourceFile,
              targetPath,
              reason: 'content-mismatch',
            });
            continue;
          }

          fs.writeFileSync(targetPath, sourceBytes, { flag: 'wx' });
          summary.copiedCount += 1;
          summary.copiedFiles.push({
            sourceFile,
            targetPath,
            flattenedFilename: parsed.flattenedFilename,
          });
        }
        continue;
      }

      visitRouteDir(entryRealPath);
    }
  }

  visitRouteDir(realOutRoot);

  if (summary.conflicts.length > 0) {
    const details = summary.conflicts
      .map((c) => `${c.targetPath} (${c.reason} from ${c.sourceFile})`)
      .join('; ');
    throw new Error(
      `Conflicting static-export RSC segment destination(s) detected: ${details}`,
    );
  }

  return summary;
}
