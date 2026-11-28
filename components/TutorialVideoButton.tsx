'use client';

import React, { Fragment, useState, useSyncExternalStore } from 'react';
import { Dialog, Transition } from '@headlessui/react';
import { IconPlayerPlayFilled, IconX, IconBrandYoutube } from '@tabler/icons-react';
import { trackEvent } from '@/lib/analytics';

// Botón "Ver tutorial" de las tarjetas de cada sección (ver `tutorialVideoId`
// en lib/activities.ts) y el modal que reproduce el video sin salir de la
// página. Nada de YouTube se carga hasta que se abre el modal; el
// reproductor es el de youtube-nocookie.com, permitido en frame-src
// (lib/securityHeaders.js).
//
// Muchas tarjetas son clickeables enteras: el clic del botón no sigue de
// largo (stopPropagation + preventDefault), así ver el tutorial no abre la
// sección ni la cuenta como visitada.

type Variant = 'chip' | 'icon';

// Para llamar la atención, el botón da un saltito cada pocos segundos con un
// halo (animaciones `tutorial-nudge` / `tutorial-halo` de tailwind.config.ts).
// Solo con `motion-safe` (respeta "reducir movimiento" del sistema), se
// frena al pasar el mouse, y deja de moverse una vez que se vio ese video.
const SEEN_KEY = (videoId: string) => `cresi_tutorial_visto_${videoId}`;

function readSeen(videoId: string): boolean {
  try {
    return localStorage.getItem(SEEN_KEY(videoId)) !== null;
  } catch {
    return false; // sin localStorage: sigue animado
  }
}

function subscribeToStorage(onChange: () => void): () => void {
  window.addEventListener('storage', onChange);
  return () => window.removeEventListener('storage', onChange);
}

/** Desfase estable por video, para que los botones no salten todos a la vez. */
function nudgeDelay(videoId: string): string {
  const sum = videoId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return `${(sum % 7) * 0.45}s`;
}

export default function TutorialVideoButton({
  videoId,
  title,
  variant = 'chip',
  className = '',
}: {
  videoId: string;
  /** Nombre de la sección, para el título del modal y la analítica. */
  title: string;
  variant?: Variant;
  className?: string;
}): JSX.Element {
  const [open, setOpen] = useState(false);
  // En el servidor (y en el primer render) cuenta como "no visto", así no hay
  // desajuste de hidratación; ya en el navegador se lee localStorage.
  const seenStored = useSyncExternalStore(
    subscribeToStorage,
    () => readSeen(videoId),
    () => false
  );
  const [openedNow, setOpenedNow] = useState(false);
  const seen = seenStored || openedNow;

  const openModal = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setOpen(true);
    setOpenedNow(true);
    try {
      localStorage.setItem(SEEN_KEY(videoId), '1');
    } catch {
      // sin localStorage: no pasa nada
    }
    trackEvent('tutorial_video_open', { section: title, video_id: videoId });
  };

  const delay = { animationDelay: nudgeDelay(videoId) };
  const moving = seen ? '' : 'motion-safe:animate-tutorial-nudge hover:[animation-play-state:paused]';
  // El envoltorio lleva la posición que pide quien lo usa (p. ej. `absolute …`); si no pide
  // ninguna, `relative` para que el halo se ubique sobre el botón.
  const wrapper = `${/\b(absolute|fixed|sticky)\b/.test(className) ? '' : 'relative'} inline-flex ${className}`;
  const halo = seen ? null : (
    <span
      aria-hidden
      style={delay}
      className="absolute inset-0 rounded-full bg-red-400 pointer-events-none opacity-0 motion-safe:animate-tutorial-halo"
    />
  );

  return (
    <>
      {variant === 'chip' ? (
        <span className={wrapper}>
          {halo}
          <button
            type="button"
            onClick={openModal}
            onKeyDown={(e) => e.stopPropagation()}
            aria-label={`Ver el video tutorial de ${title}`}
            style={delay}
            className={`relative inline-flex items-center gap-1 rounded-full bg-white/90 hover:bg-white text-ink shadow-sm
                        px-2 py-0.5 md:px-2.5 md:py-1 text-[10px] md:text-xs font-semibold transition-colors ${moving}`}
          >
            <IconPlayerPlayFilled size={11} className="text-red-500" />
            Tutorial
          </button>
        </span>
      ) : (
        <span className={wrapper}>
          {halo}
          <button
            type="button"
            onClick={openModal}
            onKeyDown={(e) => e.stopPropagation()}
            aria-label={`Ver el video tutorial de ${title}`}
            title="Ver el video tutorial"
            style={delay}
            className={`relative w-8 h-8 rounded-full flex items-center justify-center bg-red-50 dark:bg-red-950/40 text-red-500
                        hover:bg-red-500 hover:text-white transition-colors ${moving}`}
          >
            <IconPlayerPlayFilled size={14} />
          </button>
        </span>
      )}

      <Transition appear show={open} as={Fragment}>
        <Dialog as="div" className="relative z-[60]" onClose={() => setOpen(false)}>
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-200" enterFrom="opacity-0" enterTo="opacity-100"
            leave="ease-in duration-150" leaveFrom="opacity-100" leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-black/70" />
          </Transition.Child>

          <div className="fixed inset-0 overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex min-h-full items-center justify-center p-4">
              <Transition.Child
                as={Fragment}
                enter="ease-out duration-200" enterFrom="opacity-0 scale-95" enterTo="opacity-100 scale-100"
                leave="ease-in duration-150" leaveFrom="opacity-100 scale-100" leaveTo="opacity-0 scale-95"
              >
                <Dialog.Panel className="w-full max-w-4xl bg-white dark:bg-gray-800 rounded-2xl shadow-2xl overflow-hidden">
                  <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-pink-light dark:border-gray-700">
                    <Dialog.Title className="text-sm md:text-base font-semibold text-ink dark:text-gray-100 truncate">
                      Tutorial: {title}
                    </Dialog.Title>
                    <div className="flex items-center gap-1 shrink-0">
                      <a
                        href={`https://youtu.be/${videoId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hidden sm:flex items-center gap-1 px-2 py-1 text-xs text-ink/50 dark:text-gray-400 hover:text-red-500"
                      >
                        <IconBrandYoutube size={16} />
                        Ver en YouTube
                      </a>
                      <button
                        type="button"
                        onClick={() => setOpen(false)}
                        aria-label="Cerrar"
                        className="p-1.5 rounded-full text-ink/50 dark:text-gray-400 hover:bg-pink-light dark:hover:bg-gray-700"
                      >
                        <IconX size={20} />
                      </button>
                    </div>
                  </div>
                  <div className="relative w-full aspect-video bg-black">
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`}
                      title={`Video tutorial: ${title}`}
                      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                      allowFullScreen
                      className="absolute inset-0 w-full h-full border-0"
                    />
                  </div>
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition>
    </>
  );
}
