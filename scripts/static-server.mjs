import path from 'node:path';
import {
  DEFAULT_STATIC_HOST,
  DEFAULT_STATIC_PORT,
  startStaticServer,
} from './static-server-lib.mjs';

function parseCliArgs(argv) {
  let port = Number(
    process.env.STATIC_SERVER_PORT ?? process.env.PORT ?? DEFAULT_STATIC_PORT,
  );
  let host = process.env.STATIC_SERVER_HOST ?? DEFAULT_STATIC_HOST;
  let outDir = process.env.STATIC_SERVER_DIR
    ? path.resolve(process.env.STATIC_SERVER_DIR)
    : path.resolve(process.cwd(), 'out');

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if ((arg === '--port' || arg === '-p') && argv[i + 1] !== undefined) {
      port = Number(argv[i + 1]);
      i += 1;
    } else if (arg.startsWith('--port=')) {
      port = Number(arg.slice('--port='.length));
    } else if (arg === '--host' && argv[i + 1] !== undefined) {
      host = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--host=')) {
      host = arg.slice('--host='.length);
    } else if (arg === '--dir' && argv[i + 1] !== undefined) {
      outDir = path.resolve(argv[i + 1]);
      i += 1;
    } else if (arg.startsWith('--dir=')) {
      outDir = path.resolve(arg.slice('--dir='.length));
    }
  }

  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`Invalid port value: ${port}`);
  }

  return { port, host, outDir };
}

async function main() {
  const { port, host, outDir } = parseCliArgs(process.argv.slice(2));
  const instance = await startStaticServer({ port, host, outDir });

  process.stdout.write(
    `Almost100 local static preview server (NOT for production deployment)\n` +
      `Serving: ${instance.outDir}\n` +
      `Local URL: ${instance.url}\n` +
      `Press Ctrl+C to stop.\n`,
  );

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    await instance.close();
    process.exit(0);
  };

  process.on('SIGINT', () => {
    void shutdown();
  });
  process.on('SIGTERM', () => {
    void shutdown();
  });
}

main().catch((err) => {
  process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
