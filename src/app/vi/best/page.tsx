import type { Metadata } from 'next';
import { PersonalRecords } from './PersonalRecords.tsx';

export const metadata: Metadata = {
  title: 'Kỷ lục cá nhân — Almost100',
  description:
    'Xem kỷ lục cá nhân, lịch sử gần nhất và quản lý dữ liệu trò chơi được lưu cục bộ trên thiết bị của bạn.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function PersonalRecordsPage() {
  return <PersonalRecords />;
}
