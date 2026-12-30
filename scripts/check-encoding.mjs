import fs from 'node:fs';
import path from 'node:path';

const TEXT_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.css',
  '.json',
  '.html',
]);

const SKIP_DIRS = new Set([
  'node_modules',
  '.next',
  '.git',
  'test-results',
  'playwright-report',
  '.turbo',
]);

/**
 * Matches U+FFFD replacement character and classic UTF-8-decoded-as-CP1252/Latin1
 * mojibake sequences commonly seen when Vietnamese UTF-8 text is re-saved wrongly.
 */
const MOJIBAKE_REGEX =
  /(?:\uFFFD|áº[\u0080-\u00BF\u20AC-\u2122]|á»[\u0080-\u00BF\u20AC-\u2122]|Ã[\u0080-\u00BF]|Ä[\u0080-\u00BF\u2018-\u201D]|Æ[\u0080-\u00BF\u0152-\u0178]|â€|â†|âœ|âš|â—|â–|Â·|Â°|Â±|Â©|Ä‘|Æ°|Æ¡)/g;

const SOURCE_ROOTS = ['src', 'scripts', 'tests'];
const GENERATED_HTML_ROOT = 'out';

function collectFiles(rootDir, { htmlOnly = false } = {}, out = []) {
  if (!fs.existsSync(rootDir)) return out;
  for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const fullPath = path.join(rootDir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(fullPath, { htmlOnly }, out);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (htmlOnly ? ext === '.html' : TEXT_EXTENSIONS.has(ext)) {
        out.push(fullPath);
      }
    }
  }
  return out;
}

function scanFile(filePath, cwd) {
  const relPath = path.relative(cwd, filePath).replaceAll('\\', '/');
  // Avoid flagging the encoding check's own regex literal
  if (
    relPath === 'scripts/check-encoding.mjs' ||
    relPath === 'tests/sprint-05-1-localization.test.mjs' ||
    relPath === 'tests/static/sprint-05-1-localization.spec.ts'
  ) {
    return [];
  }
  const raw = fs.readFileSync(filePath);
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(raw);
  } catch {
    return [{ file: relPath, line: 1, match: '<INVALID_UTF8>', snippet: 'File is not valid UTF-8' }];
  }

  const findings = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    MOJIBAKE_REGEX.lastIndex = 0;
    const m = MOJIBAKE_REGEX.exec(line);
    if (m) {
      findings.push({
        file: relPath,
        line: i + 1,
        match: m[0],
        snippet: line.trim().slice(0, 140),
      });
    }
  }
  return findings;
}

function main() {
  const cwd = process.cwd();
  const files = [];

  for (const root of SOURCE_ROOTS) {
    collectFiles(path.join(cwd, root), { htmlOnly: false }, files);
  }

  const outDir = path.join(cwd, GENERATED_HTML_ROOT);
  const outExists = fs.existsSync(outDir);
  if (outExists) {
    collectFiles(outDir, { htmlOnly: true }, files);
  }

  const allFindings = [];
  for (const file of files) {
    allFindings.push(...scanFile(file, cwd));
  }

  if (allFindings.length > 0) {
    const byFile = new Map();
    for (const f of allFindings) {
      if (!byFile.has(f.file)) byFile.set(f.file, []);
      byFile.get(f.file).push(f);
    }
    console.error(
      `[check:encoding] FAILED: Found ${allFindings.length} mojibake/encoding issue(s) across ${byFile.size} file(s):`,
    );
    for (const [file, items] of byFile) {
      console.error(`  ${file} (${items.length} line(s)):`);
      for (const item of items.slice(0, 5)) {
        console.error(`    L${item.line}: ${JSON.stringify(item.match)} -> ${item.snippet}`);
      }
      if (items.length > 5) {
        console.error(`    ... and ${items.length - 5} more line(s)`);
      }
    }
    process.exit(1);
  }

  console.log(
    `[check:encoding] PASS: Scanned ${files.length} file(s)` +
      (outExists ? ' (including generated out/*.html)' : ' (out/ not present)') +
      ' — 0 encoding/mojibake issues.',
  );
}

main();
