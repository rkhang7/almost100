import './globals.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Almost100 — Bạn có thể đạt 100%?',
  description:
    'Những thử thách độ chính xác tưởng chừng đơn giản: Vẽ vòng tròn, Tìm tâm và Đếm 10 giây. Chỉ sai số đo bằng 0 mới đạt 100%.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
