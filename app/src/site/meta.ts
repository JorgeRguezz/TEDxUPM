import type { Metadata } from 'next';
import { event, type Locale } from './data/event';

// Lo que hacía scripts/prerender.mjs: title, description, canonical, hreflang y og. noindex solo donde se pida (preview).
const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
export const origin = (process.env.SITE_ORIGIN || (vercelHost ? `https://${vercelHost}` : 'http://localhost:3000')).replace(/\/$/, '');

export const when = { es: `${event.name}. 26 de febrero de 2027, ETSII, Madrid.`, en: `${event.name}. 26 February 2027, ETSII, Madrid.` };

export type SiteProps = { params: Promise<{ lang: string }> };

export function meta(locale: Locale, page: string, title: string, description: Record<Locale, string>, noindex = false): Metadata {
  const full = `${event.name} · ${title}`;
  return {
    title: full,
    description: description[locale],
    alternates: { canonical: `/${locale}/${page}`, languages: { es: `/es/${page}`, en: `/en/${page}` } },
    openGraph: { title: full, description: description[locale], type: 'website', url: `/${locale}/${page}` },
    ...(noindex && { robots: { index: false, follow: false } }),
  };
}
