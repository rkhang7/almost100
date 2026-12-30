import type { Metadata } from 'next';
import { HomePageContent } from '../../../components/site/HomePageContent.tsx';
import { buildHomeMetadata } from '../../../lib/seo.ts';

export const metadata: Metadata = buildHomeMetadata('en');

export default function EnHome() {
  return <HomePageContent locale="en" />;
}
