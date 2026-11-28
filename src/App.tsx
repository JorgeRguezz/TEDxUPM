import { localeOf, pageOf } from './data/event';
import { FinalHome } from './components/FinalHome';
import { Partners } from './components/Partners';

// Rama feature/web-final: la home es la web final (no se fusiona hasta el lanzamiento; en main sigue la coming soon).
// La web anterior está en src/legacy/.
export function App({ initialPath }: { initialPath: string }) {
  const locale = localeOf(initialPath);
  return pageOf(initialPath) === 'partners' ? <Partners locale={locale} /> : <FinalHome locale={locale} />;
}
