import { SpeakerPage } from '@/site/components/SpeakerPage';
import type { Locale } from '@/site/data/event';
import { speakers } from '@/site/data/final';
import { meta, when } from '@/site/meta';

type Props = { params: Promise<{ lang: string; slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => speakers.filter(s => s.slug).map(s => ({ slug: s.slug }));

export async function generateMetadata({ params }: Props) {
  const { lang, slug } = await params;
  const name = speakers.find(s => s.slug === slug)?.name ?? '';
  return meta(lang as Locale, `preview/ponentes/${slug}/`, name, { es: `${name}, ponente de ${when.es}`, en: `${name}, speaker at ${when.en}` }, true);
}

export default async function Page({ params }: Props) {
  const { lang, slug } = await params;
  return <SpeakerPage locale={lang as Locale} slug={slug} />;
}
