import type { Metadata } from 'next';
import { GameSeoSection } from '../../../../components/game/GameSeoSection.tsx';
import { buildGameMetadata } from '../../../../lib/seo.ts';
import { PerfectAngleGame } from './PerfectAngleGame.tsx';

export const metadata: Metadata = buildGameMetadata('perfect-angle', 'vi');

export default function Page() {
  return (
    <>
      <PerfectAngleGame />
      <GameSeoSection slug="perfect-angle" locale="vi" />
    </>
  );
}
