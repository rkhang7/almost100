import fs from 'node:fs';
import path from 'node:path';

export const GAME_EAGER_LOAD_SIGNATURES = [
  { gameId: 'perfect-circle', marker: 'MAX_SAMPLES_EXCEEDED' },
  { gameId: 'perfect-circle', marker: 'RADIUS_TOO_SMALL' },
  { gameId: 'perfect-circle', marker: 'Vòng tròn hoàn hảo tuyệt đối!' },
  { gameId: 'find-center', marker: 'Bạn đã tìm đúng tâm tuyệt đối!' },
  { gameId: 'find-center', marker: 'Chỉ lệch 1 đơn vị sang phải!' },
  { gameId: 'find-center', marker: 'Vị trí thả nằm ngoài bảng chơi.' },
  { gameId: 'perfect-second', marker: 'Đang ẩn đồng hồ' },
  {
    gameId: 'perfect-second',
    marker: 'Bạn đã dừng sớm cả 3 lượt gần nhất.',
  },
  { gameId: 'perfect-second', marker: 'Chỉ thiếu chưa đầy 1 mili giây!' },
  { gameId: 'split-in-half', marker: 'Chia đôi hoàn hảo tuyệt đối!' },
  { gameId: 'split-in-half', marker: 'Đường cắt phải đi qua bên trong đa giác.' },
  { gameId: 'perfect-line', marker: 'Đường thẳng hoàn hảo tuyệt đối!' },
  { gameId: 'perfect-line', marker: 'Nét vẽ quay ngược quá nhiều so với hướng từ A đến B.' },
  { gameId: 'perfect-angle', marker: 'Góc chính xác tuyệt đối!' },
  { gameId: 'perfect-angle', marker: 'Hãy kéo ra xa khỏi đỉnh góc.' },
];

/**
 * Decodes JavaScript `\xHH`, `\uHHHH`, and `\u{H...}` string literal escapes
 * so minified production bundles (where SWC/Terser escapes Latin-1 non-ASCII
 * chars such as `ê` -> `\xea` or `â` -> `\xe2`) can be matched reliably.
 */
export function decodeJsStringEscapes(source) {
  if (typeof source !== 'string' || source.length === 0) {
    return '';
  }
  return source.replace(
    /\\(?:x([0-9a-fA-F]{2})|u\{([0-9a-fA-F]+)\}|u([0-9a-fA-F]{4}))/g,
    (full, hex2, hexBrace, hex4) => {
      const code = Number.parseInt(hex2 ?? hexBrace ?? hex4, 16);
      if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) {
        return full;
      }
      try {
        return String.fromCodePoint(code);
      } catch {
        return full;
      }
    },
  );
}

/**
 * Detects whether homepage scripts eagerly load any game route chunk or
 * game-specific controller/rules/feedback payload.
 */
export function detectEagerGameLoading({
  homeJsPaths,
  gameRouteJsPaths,
  outDir,
  readChunkText,
}) {
  const homeScripts = new Set(homeJsPaths);
  const gameSpecificScripts = gameRouteJsPaths.filter((src) =>
    src.includes('/vi/'),
  );
  const eagerGameChunksOnHome = gameSpecificScripts.filter((src) =>
    homeScripts.has(src),
  );

  const readText =
    readChunkText ??
    ((scriptUrlPath) => {
      const cleanRel = scriptUrlPath.replace(/^\//, '');
      const diskPath = path.join(outDir, cleanRel);
      if (!fs.existsSync(diskPath)) {
        return null;
      }
      return fs.readFileSync(diskPath, 'utf8');
    });

  const eagerControllerHits = [];
  for (const scriptUrlPath of homeJsPaths) {
    const rawContent = readText(scriptUrlPath);
    if (typeof rawContent !== 'string' || rawContent.length === 0) {
      continue;
    }
    const decoded = decodeJsStringEscapes(rawContent);
    const cleanRel = scriptUrlPath.replace(/^\//, '');
    for (const { gameId, marker } of GAME_EAGER_LOAD_SIGNATURES) {
      if (rawContent.includes(marker) || decoded.includes(marker)) {
        eagerControllerHits.push({
          script: cleanRel,
          gameId,
          symbol: marker,
        });
      }
    }
  }

  return {
    eagerGameChunksOnHome,
    eagerControllerHits,
    pass:
      eagerGameChunksOnHome.length === 0 && eagerControllerHits.length === 0,
  };
}
