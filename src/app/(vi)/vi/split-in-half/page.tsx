import type { Metadata } from 'next';
import { GameSeoSection } from '../../../../components/game/GameSeoSection.tsx';
import { buildGameMetadata } from '../../../../lib/seo.ts';
import { SplitInHalfGame } from './SplitInHalfGame.tsx';

export const metadata: Metadata = buildGameMetadata('split-in-half', 'vi');

export default function Page() {
  return (
    <>
      <SplitInHalfGame />
      <GameSeoSection slug="split-in-half" locale="vi" />
    </>
  );
}
