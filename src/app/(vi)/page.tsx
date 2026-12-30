import type { Metadata } from 'next';
import { HomePageContent } from '../../components/site/HomePageContent.tsx';
import { buildHomeMetadata } from '../../lib/seo.ts';

export const metadata: Metadata = buildHomeMetadata('vi');

export default function Home() {
  return <HomePageContent locale="vi" />;
}
