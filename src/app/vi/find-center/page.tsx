import type { Metadata } from 'next';
import { FindCenterGame } from './FindCenterGame.tsx';

export const metadata: Metadata = {
  title: 'Tìm tâm • Almost100',
  description:
    'Bạn có thể tìm chính xác tâm hình tròn? Chạm, kéo hoặc dùng phím mũi tên để ước lượng tâm trên lưới 1.000 × 1.000.',
};

export default function FindCenterPage() {
  return <FindCenterGame />;
}
