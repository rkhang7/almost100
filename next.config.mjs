import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js';

export default function nextConfig(phase) {
  const baseConfig = {
    output: 'export',
    trailingSlash: true,
    devIndicators: false,
  };

  if (phase === PHASE_DEVELOPMENT_SERVER) {
    return {
      ...baseConfig,
      pageExtensions: ['dev.tsx', 'tsx', 'ts', 'jsx', 'js'],
      webpack: (config, { dev }) => {
        if (dev) {
          const existingIgnored = config.watchOptions?.ignored;
          const devArtifactGlobs = [
            '**/docs/**',
            '**/test-results/**',
            '**/playwright-report/**',
            '**/out/**',
          ];
          const artifactPattern =
            '[/\\\\](?:docs|test-results|playwright-report|out)(?:[/\\\\]|$)';

          let mergedIgnored;
          if (Array.isArray(existingIgnored)) {
            mergedIgnored = [...existingIgnored, ...devArtifactGlobs];
          } else if (typeof existingIgnored === 'string') {
            mergedIgnored = [existingIgnored, ...devArtifactGlobs];
          } else if (existingIgnored instanceof RegExp) {
            mergedIgnored = new RegExp(
              `(?:${existingIgnored.source})|(?:${artifactPattern})`,
            );
          } else {
            mergedIgnored = ['**/node_modules/**', '**/.next/**', ...devArtifactGlobs];
          }

          config.watchOptions = {
            ...config.watchOptions,
            ignored: mergedIgnored,
          };
        }
        return config;
      },
    };
  }

  return baseConfig;
}
