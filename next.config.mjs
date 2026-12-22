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
    };
  }

  return baseConfig;
}
