import type { Metadata } from 'next';
import { PerfectCircleGame } from './PerfectCircleGame.tsx';

export const metadata: Metadata = {
  title: 'Vẽ vòng tròn — Almost100',
  description:
    'Một nét thôi. Bạn có thể vẽ tròn đến đâu? Vẽ một vòng quanh chấm giữa để đo độ lệch bán kính RMS và khe hở hai đầu.',
};

export default function PerfectCirclePage() {
  return <PerfectCircleGame />;
}
