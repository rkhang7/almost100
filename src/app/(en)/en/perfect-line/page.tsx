import type { Metadata } from 'next';
import { GameSeoSection } from '../../../../components/game/GameSeoSection.tsx';
import { buildGameMetadata } from '../../../../lib/seo.ts';
import { PerfectLineGame } from '../../../(vi)/vi/perfect-line/PerfectLineGame.tsx';

export const metadata: Metadata = buildGameMetadata('perfect-line', 'en');

export default function Page() {
  return (
    <>
      <PerfectLineGame />
      <GameSeoSection slug="perfect-line" locale="en" />
    </>
  );
}
