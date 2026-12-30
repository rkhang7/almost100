import type { Metadata } from 'next';
import { GameSeoSection } from '../../../../components/game/GameSeoSection.tsx';
import { buildGameMetadata } from '../../../../lib/seo.ts';
import { ColorMatchGame } from '../../../(vi)/vi/color-match/ColorMatchGame.tsx';

export const metadata: Metadata = buildGameMetadata('color-match', 'en');

export default function Page() {
  return (
    <>
      <ColorMatchGame />
      <GameSeoSection slug="color-match" locale="en" />
    </>
  );
}
