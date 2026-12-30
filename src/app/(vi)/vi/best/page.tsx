import type { Metadata } from 'next';
import { PersonalRecords } from './PersonalRecords.tsx';
import { buildRecordsMetadata } from '../../../../lib/seo.ts';

export const metadata: Metadata = buildRecordsMetadata('vi');

export default function PersonalRecordsPage() {
  return <PersonalRecords />;
}
