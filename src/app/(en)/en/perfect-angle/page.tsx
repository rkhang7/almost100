import type { Metadata } from 'next';
import { GameSeoSection } from '../../../../components/game/GameSeoSection.tsx';
import { buildGameMetadata } from '../../../../lib/seo.ts';
import { PerfectAngleGame } from '../../../(vi)/vi/perfect-angle/PerfectAngleGame.tsx';

export const metadata: Metadata = buildGameMetadata('perfect-angle', 'en');

export default function Page() {
  return (
    <>
      <PerfectAngleGame />
      <GameSeoSection slug="perfect-angle" locale="en" />
    </>
  );
}
