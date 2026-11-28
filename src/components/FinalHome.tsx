import { useEffect, useRef, useState } from 'react';
import { event, href, type Locale } from '../data/event';
import { places, program, speakers } from '../data/final';
import { Subscribe } from './ComingSoon';
import { SiteFooter, SiteHeader } from './Site';
import { TedxMark } from './TedxMark';
import type { Explorable, Transition } from './final3d';

// La X de la identidad (la misma del SVG de la coming soon) para las tarjetas de ponentes.
const X = 'M4 4H32L50 34L68 4H96L66 50L96 96H68L50 66L32 96H4L34 50Z';
const NAME: [string, string] = ['Universidad', 'Politécnica Madrid'];

const t = {
  es: {
    nav: { speakers: 'Ponentes', program: 'Programa', where: 'Cómo llegar', partners: 'Partners' }, cta: 'Recibir novedades',
    meta: '26 de febrero de 2027 · ETSII · Madrid', news: 'Recibir novedades', toSpeakers: 'Ponentes',
    step: { label: 'Sala de la Máquina', title: 'Charlas junto a una máquina de vapor de 1832', body: 'Preside el hall de la ETSII y será el punto de encuentro del día: aquí se desayuna, se hacen las pausas y se habla con los ponentes.', explore: 'Recorrer la sala en 3D' },
    speakers: { label: 'Ponentes', title: 'Dieciséis charlas, un escenario', body: 'Charlas de 12 a 18 minutos en el salón de actos de la ETSII. Presentamos a cada ponente en cuanto confirma.', aud: 'Salón de actos', explore: 'Recorrer', linkedin: 'LinkedIn de', tba: 'Por anunciar' },
    program: { label: 'Programa', draft: 'provisional', title: 'Programa', body: 'Cuatro bloques de charlas, pausas en la Sala de la Máquina y clausura con sorteos. El horario puede ajustarse hasta el día.' },
    where: { label: 'Cómo llegar', title: 'Escuela Técnica Superior de Ingenieros Industriales', body: 'En el Palacio de las Artes y la Industria, el edificio de la cúpula junto al Paseo de la Castellana.', cta: 'Abrir en el mapa', model: 'Palacio de las Artes y la Industria' },
    explore: { hall: 'Sala de la Máquina', aud: 'Salón de actos', hint: 'Arrastra para mirar · W A S D o flechas para moverte', close: 'Cerrar', error: 'Tu navegador no puede mostrar la vista 3D.' },
    draft: 'recreación orientativa',
  },
  en: {
    nav: { speakers: 'Speakers', program: 'Programme', where: 'Getting there', partners: 'Partners' }, cta: 'Get updates',
    meta: '26 February 2027 · ETSII · Madrid', news: 'Get updates', toSpeakers: 'Speakers',
    step: { label: 'Machine Hall', title: 'Talks beside an 1832 steam engine', body: 'It presides over the ETSII hall and will be the meeting point of the day: breakfast, breaks and time with the speakers.', explore: 'Explore the hall in 3D' },
    speakers: { label: 'Speakers', title: 'Sixteen talks, one stage', body: '12 to 18-minute talks in the ETSII auditorium. We introduce each speaker as soon as they confirm.', aud: 'Auditorium', explore: 'Explore', linkedin: 'LinkedIn of', tba: 'To be announced' },
    program: { label: 'Programme', draft: 'provisional', title: 'Programme', body: 'Four blocks of talks, breaks in the Machine Hall and a closing with prize draws. Times may change until the day.' },
    where: { label: 'Getting there', title: 'Escuela Técnica Superior de Ingenieros Industriales', body: 'In the Palace of Arts and Industry, the domed building next to Paseo de la Castellana.', cta: 'Open in maps', model: 'Palace of Arts and Industry' },
    explore: { hall: 'Machine Hall', aud: 'Auditorium', hint: 'Drag to look around · W A S D or arrow keys to move', close: 'Close', error: 'Your browser cannot show the 3D view.' },
    draft: 'indicative recreation',
  },
};

// Transición de la portada: despiece por defecto; ?x=fundido para comparar (decisión pendiente del equipo).
const transition = (): Transition => (new URLSearchParams(location.search).get('x') === 'fundido' ? 'fundido' : 'despiece');

export function FinalHome({ locale }: { locale: Locale }) {
  const p = t[locale];
  const intro = useRef<HTMLElement>(null), heroCanvas = useRef<HTMLCanvasElement>(null), audCanvas = useRef<HTMLCanvasElement>(null), etsiiCanvas = useRef<HTMLCanvasElement>(null);
  const [step, setStep] = useState<0 | 1 | -1>(0);
  const [explore, setExplore] = useState<Explorable | null>(null);

  // 3D solo en el navegador; si falla (sin WebGL), queda el texto sobre negro.
  useEffect(() => {
    let off: (() => void)[] = [], cancelled = false;
    import('./final3d').then(({ mountHero, mountWindow }) => {
      if (cancelled) return;
      const mode = transition();
      if (heroCanvas.current && intro.current) off.push(mountHero(heroCanvas.current, intro.current, mode, setStep));
      if (audCanvas.current) off.push(mountWindow(audCanvas.current, 'aud', NAME));
      if (etsiiCanvas.current) off.push(mountWindow(etsiiCanvas.current, 'etsii', NAME));
    }).catch(() => {});
    return () => { cancelled = true; off.forEach(f => f()); off = []; };
  }, []);

  // Cabecera fija: transparente en la portada, negra al bajar; se esconde al bajar y vuelve al subir; marca la sección actual.
  useEffect(() => {
    const top = document.querySelector<HTMLElement>('.wf .cs-top'), links = [...document.querySelectorAll<HTMLAnchorElement>('.wf .cs-nav a[href^="#"]')];
    const secs = ['ponentes', 'programa', 'lugar'].map(id => document.getElementById(id)!);
    let lastY = scrollY;
    const onScroll = () => {
      const y = scrollY, past = y > (intro.current?.offsetHeight ?? 0) - innerHeight;
      top?.classList.toggle('is-solid', past);
      top?.classList.toggle('is-hidden', past && y > lastY + 4); if (y < lastY - 4) top?.classList.remove('is-hidden'); lastY = y;
      const mid = innerHeight / 2, cur = secs.find(el => { const b = el.getBoundingClientRect(); return b.top <= mid && b.bottom > mid; });
      links.forEach(a => a.toggleAttribute('aria-current', !!cur && a.hash === '#' + cur.id));
    };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
    return () => removeEventListener('scroll', onScroll);
  }, []);

  return <main id="main" className="cs wf">
    <SiteHeader locale={locale} page="home" nav={[['#ponentes', p.nav.speakers], ['#programa', p.nav.program], ['#lugar', p.nav.where], [href(locale, 'partners'), p.nav.partners]]} cta={['#novedades', p.cta]} />

    <section ref={intro} className="wf-intro" aria-labelledby="wf-title">
      <div className="wf-pin">
        <canvas ref={heroCanvas} aria-hidden="true" />
        <div className="wf-shade" />
        <div className={`wf-step${step === 0 ? ' on' : ''}`}>
          <div className="wf-stack">
            <p className="cs-label">{p.meta}</p>
            <h1 id="wf-title" className="wf-mark"><TedxMark /><span className="sr-only">TEDx</span><span>{NAME.join(' ')}</span></h1>
          </div>
          <div className="wf-btns"><a className="wf-solid" href="#novedades">{p.news}</a><a className="wf-line" href="#ponentes">{p.toSpeakers} <span aria-hidden="true">↓</span></a></div>
        </div>
        <div className={`wf-step${step === 1 ? ' on' : ''}`} aria-hidden={step !== 1}>
          <div className="wf-stack"><p className="cs-label">{p.step.label}</p><h2>{p.step.title}</h2><p>{p.step.body}</p></div>
          <button type="button" className="wf-line" tabIndex={step === 1 ? 0 : -1} onClick={() => setExplore('hall')}>{p.step.explore} <span aria-hidden="true">↗</span></button>
        </div>
      </div>
    </section>

    <section id="ponentes" className="wf-sec" aria-labelledby="wf-sp-title">
      <div className="wf-split">
        <div className="wf-copy"><p className="cs-label">{p.speakers.label}</p><h2 id="wf-sp-title">{p.speakers.title}</h2><p>{p.speakers.body}</p></div>
        <div className="wf-window">
          <canvas ref={audCanvas} aria-hidden="true" />
          <div className="wf-over"><p>{p.speakers.aud} <i>{p.draft}</i></p><button type="button" className="wf-line" onClick={() => setExplore('aud')}>{p.speakers.explore} <span aria-hidden="true">↗</span></button></div>
        </div>
      </div>
      <ul className="wf-speakers">
        {speakers.map((s, i) => <li key={s.name || i}>
          <div className="wf-photo">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={X} /></svg>
            {s.photo ? <img src={s.photo} alt={s.name} width={610} height={720} loading="lazy" /> :
              s.name && <svg className="wf-who" viewBox="0 0 100 90" aria-hidden="true"><circle cx="50" cy="30" r="18" /><path d="M10 90c0-24 18-38 40-38s40 14 40 38z" /></svg>}
          </div>
          <h3 className={s.name ? undefined : 'wf-tba'}>{s.name || p.speakers.tba}</h3>
          <p>{s.topic[locale]}</p>
          {s.linkedin && <a className="wf-in" href={s.linkedin} target="_blank" rel="noreferrer" aria-label={`${p.speakers.linkedin} ${s.name}`}>in</a>}
        </li>)}
      </ul>
    </section>

    <section id="programa" className="wf-sec" aria-labelledby="wf-pr-title">
      <header className="wf-head"><div><h2 id="wf-pr-title">{p.program.title} <i className="wf-tag">{p.program.draft}</i></h2></div><p>{p.program.body}</p></header>
      <ul className="wf-program">
        {program.map(s => <li key={s.time + s.place} className={s.end ? 'end' : undefined}>
          <time>{s.time}</time>
          <div><b>{s.title[locale]}</b>{s.sub && <span>{s.sub[locale]}</span>}</div>
          <small>{places[s.place][locale]}</small>
        </li>)}
      </ul>
    </section>

    <section id="lugar" className="wf-sec" aria-labelledby="wf-wh-title">
      <div className="wf-split">
        <div className="wf-window"><canvas ref={etsiiCanvas} aria-hidden="true" /><div className="wf-over"><p>{p.where.model} <i>{p.draft}</i></p></div></div>
        <div className="wf-copy">
          <p className="cs-label">{p.where.label}</p><h2 id="wf-wh-title">{p.where.title}</h2>
          <p>{p.where.body}</p>
          <address>{event.address.replace(' · Madrid', '')} · 28006 Madrid</address>
          <a className="wf-line" href={event.directions} target="_blank" rel="noreferrer">{p.where.cta} <span aria-hidden="true">↗</span></a>
        </div>
      </div>
    </section>

    <div id="novedades"><Subscribe locale={locale} /></div>
    <SiteFooter locale={locale} />
    {explore && <Explore which={explore} locale={locale} onClose={() => setExplore(null)} />}
  </main>;
}

// Recorrido libre a pantalla completa (modal nativo).
function Explore({ which, locale, onClose }: { which: Explorable; locale: Locale; onClose: () => void }) {
  const p = t[locale].explore, dialog = useRef<HTMLDialogElement>(null), stage = useRef<HTMLDivElement>(null);
  const api = useRef<{ press: (k: string, on: boolean) => void; dispose: () => void } | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    dialog.current?.showModal();
    let cancelled = false;
    import('./final3d').then(({ mountExplore }) => {
      if (!cancelled && stage.current) api.current = mountExplore(stage.current, which, transition(), NAME);
    }).catch(() => setError(true));
    return () => { cancelled = true; api.current?.dispose(); api.current = null; };
  }, [which]);
  const pad = (k: string, label: string) => <button type="button" aria-label={label} onPointerDown={() => api.current?.press(k, true)} onPointerUp={() => api.current?.press(k, false)} onPointerLeave={() => api.current?.press(k, false)}>{label}</button>;
  return <dialog ref={dialog} className="wf-explore" aria-label={p[which]} onClose={onClose}>
    <div ref={stage} className="wf-stage" />
    <header><p><strong>{p[which]}</strong></p><button type="button" className="wf-line" onClick={() => dialog.current?.close()}>{p.close} <span aria-hidden="true">✕</span></button></header>
    <div className="wf-pad" aria-hidden="true"><span />{pad('ArrowUp', '↑')}<span />{pad('ArrowLeft', '←')}{pad('ArrowDown', '↓')}{pad('ArrowRight', '→')}</div>
    <p className="wf-hint">{error ? p.error : p.hint}</p>
  </dialog>;
}
