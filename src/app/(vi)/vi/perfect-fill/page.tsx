import type { Metadata } from 'next';
import { GameSeoSection } from '../../../../components/game/GameSeoSection.tsx';
import { buildGameMetadata } from '../../../../lib/seo.ts';
import { PerfectFillGame } from './PerfectFillGame.tsx';

export const metadata: Metadata = buildGameMetadata('perfect-fill', 'vi');

export default function Page() {
  return (
    <>
      <PerfectFillGame />
      <GameSeoSection slug="perfect-fill" locale="vi" />
    </>
  );
}
