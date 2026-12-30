import type { Metadata } from 'next';
import { GameSeoSection } from '../../../../components/game/GameSeoSection.tsx';
import { buildGameMetadata } from '../../../../lib/seo.ts';
import { PerfectLineGame } from './PerfectLineGame.tsx';

export const metadata: Metadata = buildGameMetadata('perfect-line', 'vi');

export default function Page() {
  return (
    <>
      <PerfectLineGame />
      <GameSeoSection slug="perfect-line" locale="vi" />
    </>
  );
}
