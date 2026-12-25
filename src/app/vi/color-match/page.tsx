import type { Metadata } from 'next';
import { ColorMatchGame } from './ColorMatchGame.tsx';

export const metadata: Metadata = {
  title: 'Pha màu — Almost100',
  description:
    'Chỉnh ba thanh đỏ, xanh lá và xanh dương để pha ra màu trùng khớp tuyệt đối với ô màu mẫu sRGB.',
};

export default function ColorMatchPage() {
  return <ColorMatchGame />;
}
