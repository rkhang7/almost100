import type { Metadata } from 'next';
import { GameSeoSection } from '../../../../components/game/GameSeoSection.tsx';
import { buildGameMetadata } from '../../../../lib/seo.ts';
import { PerfectSecondGame } from '../../../(vi)/vi/perfect-second/PerfectSecondGame.tsx';

export const metadata: Metadata = buildGameMetadata('perfect-second', 'en');

export default function Page() {
  return (
    <>
      <PerfectSecondGame />
      <GameSeoSection slug="perfect-second" locale="en" />
    </>
  );
}
