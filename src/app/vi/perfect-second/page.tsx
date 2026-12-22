import type { Metadata } from 'next';
import { PerfectSecondGame } from './PerfectSecondGame.tsx';

export const metadata: Metadata = {
  title: 'Đếm 10 giây • Almost100',
  description:
    'Thử thách tự đếm 10 giây trong đầu và dừng đồng hồ ở đúng 10,000 giây.',
};

export default function PerfectSecondPage() {
  return <PerfectSecondGame />;
}
