import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@/site/styles.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { origin } from '@/site/meta';

export const dynamicParams = false;
export const generateStaticParams = () => [{ lang: 'es' }, { lang: 'en' }];
export const metadata: Metadata = { metadataBase: new URL(origin) };
export const viewport: Viewport = { themeColor: '#000000' };

export default async function SiteLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  return (
    <html lang={lang}>
      <body>
        <div id="root">{children}</div>
      </body>
    </html>
  );
}
