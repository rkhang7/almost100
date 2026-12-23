import type { Metadata } from 'next';
import { FindCenterGame } from './FindCenterGame.tsx';

export const metadata: Metadata = {
  title: 'Tìm tâm — Almost100',
  description:
    'Đôi mắt của bạn chính xác đến mức nào? Chạm, kéo hoặc dùng phím mũi tên để ước lượng tâm hình tròn trên lưới 1.000 × 1.000.',
};

export default function FindCenterPage() {
  return <FindCenterGame />;
}
