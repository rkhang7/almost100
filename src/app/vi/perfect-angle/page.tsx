import type { Metadata } from 'next';
import { PerfectAngleGame } from './PerfectAngleGame.tsx';

export const metadata: Metadata = {
  title: 'Ước lượng góc | Almost100',
  description:
    'Xoay tia thứ hai để tạo góc chính xác theo độ yêu cầu từ 15° đến 165°.',
};

export default function PerfectAnglePage() {
  return <PerfectAngleGame />;
}
