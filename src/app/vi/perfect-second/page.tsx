import type { Metadata } from 'next';
import { PerfectSecondGame } from './PerfectSecondGame.tsx';

export const metadata: Metadata = {
  title: 'Đếm 10 giây — Almost100',
  description:
    'Không nhìn đồng hồ. Bạn có thể dừng đúng lúc ở mốc 10,000 giây?',
};

export default function PerfectSecondPage() {
  return <PerfectSecondGame />;
}
