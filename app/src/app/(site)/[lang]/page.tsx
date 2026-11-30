import { ComingSoon } from '@/site/components/ComingSoon';
import type { Locale } from '@/site/data/event';
import { meta, when, type SiteProps } from '@/site/meta';

export async function generateMetadata({ params }: SiteProps) {
  return meta((await params).lang as Locale, '', '26.02.2027', when);
}

export default async function Page({ params }: SiteProps) {
  return <ComingSoon locale={(await params).lang as Locale} />;
}
