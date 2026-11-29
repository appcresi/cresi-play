// Reels: videos cortos (verticales, ~1 minuto) sobre temas de ESI, subidos a
// YouTube como Shorts. Se ven en la sección /reels y un docente puede
// adjuntar uno a una tarea del aula (tipo 'reel' en types/tarea.ts).
//
// Para sumar uno nuevo alcanza con agregarlo acá: `id` es lo que va después
// de youtube.com/shorts/ (o youtu.be/). Los más nuevos, arriba.
import type { AgeCycle } from '@/types/activity';

export interface Reel {
  /** ID del video en YouTube. */
  id: string;
  title: string;
  /** Tema, para agrupar y filtrar en la sección. */
  topic: string;
  /** Una o dos oraciones sobre qué se aprende. */
  description: string;
  ageCycles: AgeCycle[];
}

export const REELS: Reel[] = [
  {
    id: 'sg_aj-spbNo',
    title: 'La menstruación en 8 datos',
    topic: 'Pubertad',
    description:
      'Ovulación, menarquia, el ciclo, cuándo puede haber embarazo, qué usar, qué hacer si duele y por qué no tiene que darte vergüenza.',
    ageCycles: ['primario-2', 'secundario'],
  },
  {
    id: '1zr1hDaQ_BU',
    title: 'Pubertad: 7 cambios en los varones',
    topic: 'Pubertad',
    description:
      'Estirón, vello, voz, acné, botón mamario, crecimiento de los genitales y poluciones nocturnas. Cada cuerpo tiene su tiempo.',
    ageCycles: ['primario-2', 'secundario'],
  },
  {
    id: 'ydiNA0s288Q',
    title: 'Pubertad: 6 cambios en las mujeres',
    topic: 'Pubertad',
    description:
      'Mamas, estirón y caderas, vello, acné, flujo y la primera menstruación, con los productos para menstruar. Cada cuerpo tiene su tiempo.',
    ageCycles: ['primario-2', 'secundario'],
  },
  {
    id: 'LepJO6Wftj0',
    title: 'Cómo se coloca el preservativo',
    topic: 'Prevención',
    description:
      'Seis pasos en un minuto: revisar el envase, abrirlo con los dedos, ver el lado correcto, apretar la punta, desenrollarlo y retirarlo desde la base.',
    ageCycles: ['secundario'],
  },
];

/** Puntos por ver un reel por primera vez (lo mismo que ver una infografía). */
export const REEL_POINTS = 10;

/**
 * Registra que vio `reelId`. Solo la primera vez de cada reel da puntos:
 * volver a abrirlo no suma, así no se pueden juntar puntos abriendo el mismo
 * video una y otra vez.
 */
export function watchReel(
  watched: ReadonlyArray<string> | undefined,
  reelId: string
): { watched: string[]; points: number } {
  const list = watched ?? [];
  if (list.includes(reelId)) return { watched: [...list], points: 0 };
  return { watched: [...list, reelId], points: REEL_POINTS };
}

export function getReelById(id: string | undefined): Reel | undefined {
  return id ? REELS.find((r) => r.id === id) : undefined;
}

/** Temas que tienen al menos un reel, en el orden en que aparecen. */
export function reelTopics(reels: ReadonlyArray<Reel> = REELS): string[] {
  return Array.from(new Set(reels.map((r) => r.topic)));
}

/** Miniatura de YouTube (horizontal con barras: se recorta al centro para la tarjeta vertical). */
export function reelThumbnail(id: string): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

/**
 * Reproductor de youtube-nocookie.com (permitido en frame-src, ver
 * lib/securityHeaders.js): no guarda cookies hasta que se reproduce.
 */
export function reelEmbedUrl(id: string, { autoplay = true }: { autoplay?: boolean } = {}): string {
  const params = new URLSearchParams({ rel: '0', playsinline: '1', modestbranding: '1' });
  if (autoplay) params.set('autoplay', '1');
  return `https://www.youtube-nocookie.com/embed/${id}?${params.toString()}`;
}

export function reelWatchUrl(id: string): string {
  return `https://youtube.com/shorts/${id}`;
}
