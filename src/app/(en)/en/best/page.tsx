import type { Metadata } from 'next';
import { PersonalRecords } from '../../../(vi)/vi/best/PersonalRecords.tsx';
import { buildRecordsMetadata } from '../../../../lib/seo.ts';

export const metadata: Metadata = buildRecordsMetadata('en');

export default function EnPersonalRecordsPage() {
  return <PersonalRecords />;
}
