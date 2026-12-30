import type { Metadata } from 'next';
import { GameSeoSection } from '../../../../components/game/GameSeoSection.tsx';
import { buildGameMetadata } from '../../../../lib/seo.ts';
import { SplitInHalfGame } from '../../../(vi)/vi/split-in-half/SplitInHalfGame.tsx';

export const metadata: Metadata = buildGameMetadata('split-in-half', 'en');

export default function Page() {
  return (
    <>
      <SplitInHalfGame />
      <GameSeoSection slug="split-in-half" locale="en" />
    </>
  );
}
