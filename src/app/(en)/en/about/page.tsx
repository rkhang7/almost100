import type { Metadata } from 'next';
import { AboutPageContent } from '../../../../components/site/AboutPageContent.tsx';
import { buildAboutMetadata } from '../../../../lib/seo.ts';

export const metadata: Metadata = buildAboutMetadata('en');

export default function EnAboutPage() {
  return <AboutPageContent locale="en" />;
}
