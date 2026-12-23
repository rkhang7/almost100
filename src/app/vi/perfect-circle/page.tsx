import type { Metadata } from 'next';
import { PerfectCircleGame } from './PerfectCircleGame.tsx';

export const metadata: Metadata = {
  title: 'Vẽ vòng tròn • Almost100',
  description:
    'Bạn có thể vẽ một vòng tròn hoàn hảo? Nhấn giữ và vẽ một vòng quanh chấm giữa để đo độ tròn, độ lệch RMS và khe hở hai đầu.',
};

export default function PerfectCirclePage() {
  return <PerfectCircleGame />;
}
