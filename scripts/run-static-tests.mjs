import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  startStaticServer,
  validateStaticExportDir,
} from './static-server-lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

async function main() {
  const outDir = path.resolve(repoRoot, 'out');
  validateStaticExportDir(outDir);

  const server = await startStaticServer({
    outDir,
    host: '127.0.0.1',
    port: 0,
  });

  process.stdout.write(
    `Started ephemeral static verification server at ${server.url} (serving ${server.outDir})\n`,
  );

  const playwrightCli = path.resolve(
    repoRoot,
    'node_modules',
    '@playwright',
    'test',
    'cli.js',
  );
  const extraArgs = process.argv.slice(2);
  const startTime = Date.now();

  let exitCode = 1;
  try {
    exitCode = await new Promise((resolve, reject) => {
      const child = spawn(
        process.execPath,
        [
          playwrightCli,
          'test',
          '-c',
          'playwright.static.config.ts',
          ...extraArgs,
        ],
        {
          cwd: repoRoot,
          stdio: 'inherit',
          env: {
            ...process.env,
            STATIC_BASE_URL: server.url,
          },
        },
      );
      child.on('error', reject);
      child.on('exit', (code, signal) => {
        if (signal) {
          resolve(1);
          return;
        }
        resolve(code ?? 1);
      });
    });
  } finally {
    await server.close();
  }

  const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(2);
  process.stdout.write(
    `Static production verification finished with exit code ${exitCode} in ${elapsedSec}s.\n`,
  );
  process.exit(exitCode);
}

main().catch((err) => {
  process.stderr.write(
    `Static verification error: ${err instanceof Error ? err.message : String(err)}\n`,
  );
  process.exit(1);
});
