import { Partners } from '@/site/components/Partners';
import { event, type Locale } from '@/site/data/event';
import { meta, type SiteProps } from '@/site/meta';

const description = {
  es: `Cómo colaborar con ${event.name}: tres formas de participar en la jornada del 26 de febrero de 2027.`,
  en: `How to partner with ${event.name}: three ways to take part on 26 February 2027.`,
};

export async function generateMetadata({ params }: SiteProps) {
  return meta((await params).lang as Locale, 'partners/', 'Partners', description);
}

export default async function Page({ params }: SiteProps) {
  return <Partners locale={(await params).lang as Locale} />;
}
