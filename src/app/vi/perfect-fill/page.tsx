import type { Metadata } from 'next';
import { PerfectFillGame } from './PerfectFillGame.tsx';

export const metadata: Metadata = {
  title: 'Đổ đầy chính xác — Almost100',
  description: 'Nhấn giữ để đổ nước vào bình và thả đúng lúc đạt thể tích yêu cầu.',
};

export default function PerfectFillPage() {
  return <PerfectFillGame />;
}
