'use client';

// Reel adjunto a una tarea: se ve la tarjeta vertical y, al tocarla, el
// video se reproduce ahí mismo (sin pestañas nuevas). Tocar play cuenta como
// "lo miró" (onComplete): saber si llegó al final pediría cargar la API de
// YouTube, que la política de seguridad no deja, y para un video de un
// minuto alcanza.
import { useState } from 'react';
import { IconCircleCheck } from '@tabler/icons-react';
import ReelThumb from '@/components/reels/ReelThumb';
import { getReelById, reelEmbedUrl, type Reel } from '@/lib/reels';
import { trackEvent } from '@/lib/analytics';

export function ReelInline({
  reelId,
  label,
  onComplete,
}: {
  reelId: string;
  /** Título guardado al crear la tarea (por si el reel ya no está en la lista). */
  label?: string;
  onComplete?: () => void;
}): JSX.Element {
  const [playing, setPlaying] = useState(false);
  const reel: Reel = getReelById(reelId) ?? {
    id: reelId,
    title: label ?? 'Reel',
    topic: 'Reel',
    description: '',
    ageCycles: [],
  };

  const play = () => {
    setPlaying(true);
    trackEvent('reel_open', { reel_id: reel.id, reel_title: reel.title, topic: reel.topic, from: 'tarea' });
    onComplete?.();
  };

  return (
    <div className="border border-pink-light dark:border-gray-700 rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row gap-4 items-center sm:items-start">
      <div className="w-full max-w-[16rem] shrink-0">
        {playing ? (
          <div className="relative aspect-[9/16] rounded-xl overflow-hidden bg-black">
            <iframe
              src={reelEmbedUrl(reel.id)}
              title={`Reel: ${reel.title}`}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              className="absolute inset-0 w-full h-full border-0"
            />
          </div>
        ) : (
          <button type="button" onClick={play} aria-label={`Ver el reel: ${reel.title}`} className="group block w-full">
            <ReelThumb reel={reel} showTitle={false} />
          </button>
        )}
      </div>
      <div className="flex-1 min-w-0 space-y-2 text-center sm:text-left">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-coral-dark dark:text-coral">{reel.topic}</p>
        <h3 className="text-sm font-semibold text-ink dark:text-gray-100">{reel.title}</h3>
        {reel.description && <p className="text-sm text-ink/70 dark:text-gray-300 leading-relaxed">{reel.description}</p>}
        {playing ? (
          <p className="inline-flex items-center gap-1.5 text-sm font-medium text-mint-text dark:text-mint-accent">
            <IconCircleCheck size={16} /> Reel visto
          </p>
        ) : (
          <button
            type="button"
            onClick={play}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-mint text-mint-text rounded-full text-sm font-semibold hover:bg-mint-light transition-colors"
          >
            Ver el reel
          </button>
        )}
      </div>
    </div>
  );
}
