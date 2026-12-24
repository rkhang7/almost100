import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeExportSegments } from './normalize-export-segments-lib.mjs';

export {
  RECOGNIZED_RSC_SEGMENT_FILENAMES,
  isPathStrictlyInsideRoot,
  isValidSegmentPart,
  normalizeExportSegments,
  parseNestedRscSegmentRelativePath,
} from './normalize-export-segments-lib.mjs';

function isDirectCliRun() {
  if (!process.argv[1]) {
    return false;
  }
  return path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
}

if (isDirectCliRun()) {
  const outArg = process.argv[2];
  const result = normalizeExportSegments(outArg ? { outDir: outArg } : {});
  if (result.copiedCount > 0) {
    process.stdout.write(
      `Normalized ${result.copiedCount} static-export RSC segment file(s) in out/.\n`,
    );
  }
}
