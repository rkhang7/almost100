import type { Metadata } from 'next';
import { GameSeoSection } from '../../../../components/game/GameSeoSection.tsx';
import { buildGameMetadata } from '../../../../lib/seo.ts';
import { InvisibleBallGame } from '../../../(vi)/vi/invisible-ball/InvisibleBallGame.tsx';

export const metadata: Metadata = buildGameMetadata('invisible-ball', 'en');

export default function Page() {
  return (
    <>
      <InvisibleBallGame />
      <GameSeoSection slug="invisible-ball" locale="en" />
    </>
  );
}
