import { localeOf, pageOf, slugOf } from './data/event';
import { FinalHome } from './components/FinalHome';
import { Partners } from './components/Partners';
import { SpeakerPage } from './components/SpeakerPage';

// Rama feature/web-final: la home es la web final (no se fusiona hasta el lanzamiento; en main sigue la coming soon).
// La web anterior está en src/legacy/.
export function App({ initialPath }: { initialPath: string }) {
  const locale = localeOf(initialPath), page = pageOf(initialPath);
  if (page === 'partners') return <Partners locale={locale} />;
  if (page === 'ponentes') return <SpeakerPage locale={locale} slug={slugOf(initialPath)} />;
  return <FinalHome locale={locale} />;
}
