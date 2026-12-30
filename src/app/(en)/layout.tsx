import '../globals.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { LocaleProvider } from '../../i18n/LocaleContext.tsx';
import { getDictionary } from '../../i18n/index.ts';

const dict = getDictionary('en');

export const metadata: Metadata = {
  title: dict.home.seoTitle,
  description: dict.home.seoDescription,
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function EnRootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <LocaleProvider locale="en">{children}</LocaleProvider>
      </body>
    </html>
  );
}
