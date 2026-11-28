// Contenido de la web final (ES/EN). Ponentes: solo confirmados. Programa: provisional, versión para asistentes
// (la información comercial para partners no se publica).
import type { Locale } from './event';

// PENDIENTE (Abril): escribir la bio de cada ponente (2–3 líneas, ES y EN) en `bio`. Cuando se sepan, añadir el título
// de la charla en `talk` y el bloque del programa en `block` (1–4). Mientras falten, su página muestra «Por anunciar».
export type Speaker = { slug: string; name: string; photo?: string; linkedin?: string; topic: Record<Locale, string>; bio?: Record<Locale, string>; talk?: Record<Locale, string>; block?: 1 | 2 | 3 | 4 };

// ponytail: fotos pendientes de permiso de cada ponente; esta rama no se publica hasta tenerlo.
export const speakers: Speaker[] = [
  { slug: 'jose-manuel-arguijo', name: 'José Manuel Arguijo', photo: '/img/ponentes/jose-manuel.webp', linkedin: 'https://www.linkedin.com/in/jos%C3%A9-manuel-arguijo-barrios-4bab93104/', topic: { es: 'Tema por anunciar', en: 'Topic to be announced' } },
  { slug: 'alvaro-marin-malumbres', name: 'Álvaro Marín Malumbres', photo: '/img/ponentes/alvaro.webp', linkedin: 'https://www.linkedin.com/in/alvaro-marin-malumbres/', topic: { es: 'Tema por anunciar', en: 'Topic to be announced' } },
  { slug: 'claudia-rebollo', name: 'Clau «Quiero Ser Ingeniera»', linkedin: 'https://www.linkedin.com/in/claudia-rebollo-bernabeu-45535425b/', topic: { es: 'Tema por anunciar', en: 'Topic to be announced' } },
  { slug: '', name: '', topic: { es: '', en: '' } }, // hueco vacío: completa la fila de 4 hasta el siguiente anuncio
];

type Slot = { time: string; place: 'hall' | 'aud' | 'desk'; title: Record<Locale, string>; sub?: Record<Locale, string>; end?: true };
export const block = (n: number): Record<Locale, string> => ({ es: `Bloque ${n} de charlas`, en: `Talks, block ${n}` });

export const program: Slot[] = [
  { time: '09:00 – 09:45', place: 'hall', title: { es: 'Acreditación, desayuno y visita a los stands', en: 'Check-in, breakfast and stands' } },
  { time: '09:45 – 10:00', place: 'aud', title: { es: 'Apertura y bienvenida', en: 'Opening and welcome' } },
  { time: '10:00 – 11:30', place: 'aud', title: { es: 'Deep tech, fusión nuclear, espacio y hardware', en: 'Deep tech, nuclear fusion, space and hardware' }, sub: block(1) },
  { time: '11:30 – 12:15', place: 'hall', title: { es: 'Pausa: café y stands', en: 'Break: coffee and stands' } },
  { time: '12:15 – 13:45', place: 'aud', title: { es: 'Inteligencia artificial, robótica móvil y unicornios UPM', en: 'Artificial intelligence, mobile robotics and UPM unicorns' }, sub: block(2) },
  { time: '13:45 – 14:00', place: 'aud', title: { es: 'Cierre de la mañana', en: 'Morning close' } },
  { time: '14:00 – 15:00', place: 'hall', title: { es: 'Comida (jornada completa)', en: 'Lunch (full-day ticket)' } },
  { time: '14:30 – 15:00', place: 'desk', title: { es: 'Acreditación del turno de tarde', en: 'Afternoon check-in' } },
  { time: '15:00 – 16:30', place: 'aud', title: { es: 'Liderazgo, gestión de egos y presencia escénica', en: 'Leadership, managing egos and stage presence' }, sub: block(3) },
  { time: '16:30 – 17:15', place: 'hall', title: { es: 'Pausa: café y stands', en: 'Break: coffee and stands' } },
  { time: '17:15 – 18:45', place: 'aud', title: { es: 'Divulgación, impacto social, nuevas narrativas y comunidad', en: 'Outreach, social impact, new narratives and community' }, sub: block(4) },
  { time: '18:45 – 19:30', place: 'aud', title: { es: 'Clausura y sorteos', en: 'Closing and prize draw' }, end: true },
];

export const places: Record<Slot['place'], Record<Locale, string>> = {
  hall: { es: 'Sala de la Máquina', en: 'Machine Hall' },
  aud: { es: 'Salón de actos', en: 'Auditorium' },
  desk: { es: 'Recepción', en: 'Reception' },
};
