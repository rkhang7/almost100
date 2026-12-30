import type { Metadata } from 'next';
import { GameSeoSection } from '../../../../components/game/GameSeoSection.tsx';
import { buildGameMetadata } from '../../../../lib/seo.ts';
import { PerfectCircleGame } from '../../../(vi)/vi/perfect-circle/PerfectCircleGame.tsx';

export const metadata: Metadata = buildGameMetadata('perfect-circle', 'en');

export default function Page() {
  return (
    <>
      <PerfectCircleGame />
      <GameSeoSection slug="perfect-circle" locale="en" />
    </>
  );
}
