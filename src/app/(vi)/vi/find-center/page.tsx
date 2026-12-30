import type { Metadata } from 'next';
import { GameSeoSection } from '../../../../components/game/GameSeoSection.tsx';
import { buildGameMetadata } from '../../../../lib/seo.ts';
import { FindCenterGame } from './FindCenterGame.tsx';

export const metadata: Metadata = buildGameMetadata('find-center', 'vi');

export default function Page() {
  return (
    <>
      <FindCenterGame />
      <GameSeoSection slug="find-center" locale="vi" />
    </>
  );
}
