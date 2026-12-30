import type { Metadata } from 'next';
import { GameSeoSection } from '../../../../components/game/GameSeoSection.tsx';
import { buildGameMetadata } from '../../../../lib/seo.ts';
import { PerfectCircleGame } from './PerfectCircleGame.tsx';

export const metadata: Metadata = buildGameMetadata('perfect-circle', 'vi');

export default function Page() {
  return (
    <>
      <PerfectCircleGame />
      <GameSeoSection slug="perfect-circle" locale="vi" />
    </>
  );
}
