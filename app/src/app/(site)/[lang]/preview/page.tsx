import { FinalHome } from '@/site/components/FinalHome';
import type { Locale } from '@/site/data/event';
import { meta, when, type SiteProps } from '@/site/meta';

export async function generateMetadata({ params }: SiteProps) {
  return meta((await params).lang as Locale, 'preview/', 'Preview', when, true);
}

export default async function Page({ params }: SiteProps) {
  return <FinalHome locale={(await params).lang as Locale} />;
}
