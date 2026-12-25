import type { Metadata } from 'next';
import { PerfectLineGame } from './PerfectLineGame.tsx';

export const metadata: Metadata = {
  title: 'Vẽ đường thẳng | Almost100',
  description:
    'Vẽ một nét thẳng liên tục từ điểm A đến điểm B và xem độ lệch chính xác.',
};

export default function PerfectLinePage() {
  return <PerfectLineGame />;
}
