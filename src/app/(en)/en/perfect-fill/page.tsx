import type { Metadata } from 'next';
import { GameSeoSection } from '../../../../components/game/GameSeoSection.tsx';
import { buildGameMetadata } from '../../../../lib/seo.ts';
import { PerfectFillGame } from '../../../(vi)/vi/perfect-fill/PerfectFillGame.tsx';

export const metadata: Metadata = buildGameMetadata('perfect-fill', 'en');

export default function Page() {
  return (
    <>
      <PerfectFillGame />
      <GameSeoSection slug="perfect-fill" locale="en" />
    </>
  );
}
