import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

export const DEFAULT_STATIC_HOST = '127.0.0.1';
export const DEFAULT_STATIC_PORT = 4173;

const MIME_TYPES = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.htm', 'text/html; charset=utf-8'],
  ['.js', 'application/javascript; charset=utf-8'],
  ['.mjs', 'application/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.map', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.gif', 'image/gif'],
  ['.ico', 'image/x-icon'],
  ['.woff2', 'font/woff2'],
  ['.woff', 'font/woff'],
  ['.ttf', 'font/ttf'],
  ['.xml', 'application/xml; charset=utf-8'],
  ['.webmanifest', 'application/manifest+json; charset=utf-8'],
]);

export function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_TYPES.get(ext) ?? 'application/octet-stream';
}

export function isPathInsideRoot(rootRealPath, candidatePath) {
  const rel = path.relative(rootRealPath, candidatePath);
  return (
    rel === '' ||
    (rel !== '..' &&
      !rel.startsWith(`..${path.sep}`) &&
      !path.isAbsolute(rel))
  );
}

/**
 * Validates that the production static export directory exists and contains `index.html`.
 */
export function validateStaticExportDir(outDir) {
  const resolvedOutDir = path.resolve(outDir);
  if (!fs.existsSync(resolvedOutDir)) {
    throw new Error(
      `Static export directory not found: ${resolvedOutDir}. Run "npm run build" first.`,
    );
  }
  const dirStat = fs.lstatSync(resolvedOutDir);
  if (dirStat.isSymbolicLink() || !dirStat.isDirectory()) {
    throw new Error(
      `Static export path is not a directory: ${resolvedOutDir}. Run "npm run build" first.`,
    );
  }
  const indexHtmlPath = path.join(resolvedOutDir, 'index.html');
  if (!fs.existsSync(indexHtmlPath)) {
    throw new Error(
      `Missing ${indexHtmlPath}. Run "npm run build" to generate the static export.`,
    );
  }
  return fs.realpathSync(resolvedOutDir);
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

/**
 * Resolves a request pathname safely against `realOutRoot`, preventing
 * directory traversal, dotfile/env exposure, and symlink escapes.
 */
export function resolveStaticRequestPath(realOutRoot, rawPathname) {
  if (typeof rawPathname !== 'string' || !rawPathname.startsWith('/')) {
    return { status: 400, reason: 'invalid-path' };
  }

  let decodedPathname;
  try {
    decodedPathname = decodeURIComponent(rawPathname);
  } catch {
    return { status: 400, reason: 'malformed-uri' };
  }

  if (decodedPathname.includes('\0') || decodedPathname.includes('\\')) {
    return { status: 400, reason: 'invalid-characters' };
  }

  const rawSegments = decodedPathname.split('/').filter((seg) => seg.length > 0);
  for (const seg of rawSegments) {
    if (seg === '.' || seg === '..') {
      return { status: 403, reason: 'path-traversal' };
    }
    // Block all dotfiles / dot-directories (.env, .git, .htaccess, etc.)
    if (seg.startsWith('.')) {
      return { status: 404, reason: 'hidden-path-blocked' };
    }
  }

  const candidatePath =
    rawSegments.length === 0
      ? realOutRoot
      : path.join(realOutRoot, ...rawSegments);

  if (!isPathInsideRoot(realOutRoot, candidatePath)) {
    return { status: 403, reason: 'outside-root' };
  }

  const stat = safeLstat(candidatePath);
  if (!stat) {
    return { status: 404, reason: 'not-found' };
  }
  if (stat.isSymbolicLink()) {
    return { status: 404, reason: 'symlink-blocked' };
  }

  let filePath = candidatePath;
  if (stat.isDirectory()) {
    filePath = path.join(candidatePath, 'index.html');
    const indexStat = safeLstat(filePath);
    if (!indexStat || indexStat.isSymbolicLink() || !indexStat.isFile()) {
      return { status: 404, reason: 'directory-index-missing' };
    }
  } else if (!stat.isFile()) {
    return { status: 404, reason: 'not-a-file' };
  }

  const realFilePath = fs.realpathSync(filePath);
  if (!isPathInsideRoot(realOutRoot, realFilePath)) {
    return { status: 403, reason: 'realpath-outside-root' };
  }

  return {
    status: 200,
    filePath: realFilePath,
    contentType: getMimeType(realFilePath),
  };
}

function sendNotFound(res, realOutRoot, method) {
  const custom404 = path.join(realOutRoot, '404.html');
  const stat404 = safeLstat(custom404);
  if (stat404 && !stat404.isSymbolicLink() && stat404.isFile()) {
    const body = fs.readFileSync(custom404);
    res.writeHead(404, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': body.byteLength,
      'Cache-Control': 'no-store',
    });
    res.end(method === 'HEAD' ? undefined : body);
    return;
  }

  const fallbackBody = Buffer.from('Not Found', 'utf8');
  res.writeHead(404, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': fallbackBody.byteLength,
    'Cache-Control': 'no-store',
  });
  res.end(method === 'HEAD' ? undefined : fallbackBody);
}

/**
 * Starts a local HTTP static server for the built `out/` directory.
 * Exclusively intended for local preview and automated verification.
 */
export async function startStaticServer(options = {}) {
  const outDir = options.outDir ?? path.resolve(process.cwd(), 'out');
  const host = options.host ?? DEFAULT_STATIC_HOST;
  const port = options.port ?? DEFAULT_STATIC_PORT;
  const realOutRoot = validateStaticExportDir(outDir);

  const server = http.createServer((req, res) => {
    const method = (req.method ?? 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') {
      res.writeHead(405, {
        'Content-Type': 'text/plain; charset=utf-8',
        Allow: 'GET, HEAD',
      });
      res.end('Method Not Allowed');
      return;
    }

    let parsedUrl;
    try {
      parsedUrl = new URL(req.url ?? '/', `http://${host}`);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }

    const resolved = resolveStaticRequestPath(realOutRoot, parsedUrl.pathname);
    if (resolved.status !== 200) {
      if (resolved.status === 404) {
        sendNotFound(res, realOutRoot, method);
        return;
      }
      res.writeHead(resolved.status, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(resolved.status === 403 ? 'Forbidden' : 'Bad Request');
      return;
    }

    try {
      const body = fs.readFileSync(resolved.filePath);
      res.writeHead(200, {
        'Content-Type': resolved.contentType,
        'Content-Length': body.byteLength,
        'Cache-Control': 'no-cache',
      });
      res.end(method === 'HEAD' ? undefined : body);
    } catch (err) {
      if (err && err.code === 'ENOENT') {
        sendNotFound(res, realOutRoot, method);
        return;
      }
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Internal Server Error');
    }
  });

  await new Promise((resolve, reject) => {
    const onError = (err) => {
      server.removeListener('listening', onListening);
      reject(err);
    };
    const onListening = () => {
      server.removeListener('error', onError);
      resolve();
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, host);
  });

  const address = server.address();
  if (!address || typeof address === 'string') {
    server.close();
    throw new Error('Unexpected static server address type');
  }

  const actualUrl = `http://${host}:${address.port}`;
  let closed = false;

  const close = () =>
    new Promise((resolve) => {
      if (closed) {
        resolve();
        return;
      }
      closed = true;
      server.close(() => resolve());
      if (typeof server.closeAllConnections === 'function') {
        server.closeAllConnections();
      }
    });

  return {
    server,
    host,
    port: address.port,
    url: actualUrl,
    outDir: realOutRoot,
    close,
  };
}
