import type { Metadata } from 'next';
import { SameSizeGame } from './SameSizeGame.tsx';

export const metadata: Metadata = {
  title: 'Ghi nhớ kích thước — Almost100',
  description:
    'Quan sát hình tròn mẫu trong 2 giây rồi kéo thanh chỉnh hình tròn mới cho bằng đúng kích thước từ trí nhớ.',
};

export default function SameSizePage() {
  return <SameSizeGame />;
}
