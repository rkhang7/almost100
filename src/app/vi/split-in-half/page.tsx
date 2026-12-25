import type { Metadata } from 'next';
import { SplitInHalfGame } from './SplitInHalfGame.tsx';

export const metadata: Metadata = {
  title: 'Chia đôi hình | Almost100',
  description:
    'Kẻ một đường thẳng chia đa giác lồi thành hai phần có diện tích bằng nhau chính xác.',
};

export default function SplitInHalfPage() {
  return <SplitInHalfGame />;
}
