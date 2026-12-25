import type { Metadata } from 'next';
import { InvisibleBallGame } from './InvisibleBallGame.tsx';

export const metadata: Metadata = {
  title: 'Quả bóng vô hình — Almost100',
  description: 'Quan sát tốc độ bóng rồi nhấn đúng lúc tâm bóng chạm vạch đích sau màn che.',
};

export default function InvisibleBallPage() {
  return <InvisibleBallGame />;
}
