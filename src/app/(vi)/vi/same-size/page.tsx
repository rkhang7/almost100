import type { Metadata } from 'next';
import { GameSeoSection } from '../../../../components/game/GameSeoSection.tsx';
import { buildGameMetadata } from '../../../../lib/seo.ts';
import { SameSizeGame } from './SameSizeGame.tsx';

export const metadata: Metadata = buildGameMetadata('same-size', 'vi');

export default function Page() {
  return (
    <>
      <SameSizeGame />
      <GameSeoSection slug="same-size" locale="vi" />
    </>
  );
}
