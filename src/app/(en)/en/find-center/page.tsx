import type { Metadata } from 'next';
import { GameSeoSection } from '../../../../components/game/GameSeoSection.tsx';
import { buildGameMetadata } from '../../../../lib/seo.ts';
import { FindCenterGame } from '../../../(vi)/vi/find-center/FindCenterGame.tsx';

export const metadata: Metadata = buildGameMetadata('find-center', 'en');

export default function Page() {
  return (
    <>
      <FindCenterGame />
      <GameSeoSection slug="find-center" locale="en" />
    </>
  );
}
