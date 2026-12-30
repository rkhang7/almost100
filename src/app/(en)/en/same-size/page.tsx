import type { Metadata } from 'next';
import { GameSeoSection } from '../../../../components/game/GameSeoSection.tsx';
import { buildGameMetadata } from '../../../../lib/seo.ts';
import { SameSizeGame } from '../../../(vi)/vi/same-size/SameSizeGame.tsx';

export const metadata: Metadata = buildGameMetadata('same-size', 'en');

export default function Page() {
  return (
    <>
      <SameSizeGame />
      <GameSeoSection slug="same-size" locale="en" />
    </>
  );
}
