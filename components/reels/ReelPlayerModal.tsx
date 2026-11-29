'use client';

// Reproductor vertical (9:16) de un reel, en un modal: se mira sin salir de
// la página. El iframe solo existe mientras el modal está abierto, así nada
// de YouTube se carga antes de que la persona elija un video.
import { Fragment } from 'react';
import { Dialog, Transition } from '@headlessui/react';
import { IconBrandYoutube, IconX } from '@tabler/icons-react';
import { reelEmbedUrl, reelWatchUrl, type Reel } from '@/lib/reels';

export default function ReelPlayerModal({
  reel,
  onClose,
  accent,
  earnedPoints = 0,
}: {
  reel: Reel | null;
  onClose: () => void;
  accent: string;
  /** Puntos que dio abrir este reel (0: ya lo había visto, o no aplica). */
  earnedPoints?: number;
}): JSX.Element {
  return (
    <Transition appear show={reel !== null} as={Fragment}>
      <Dialog as="div" className="relative z-[60]" onClose={onClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-200" enterFrom="opacity-0" enterTo="opacity-100"
          leave="ease-in duration-150" leaveFrom="opacity-100" leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/80" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-3 sm:p-4">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-200" enterFrom="opacity-0 scale-95" enterTo="opacity-100 scale-100"
              leave="ease-in duration-150" leaveFrom="opacity-100 scale-100" leaveTo="opacity-0 scale-95"
            >
              {/* El ancho sale del alto disponible: el video entra entero en la pantalla, sin scroll. */}
              <Dialog.Panel className="w-[min(100%,calc((100dvh-9rem)*9/16))] min-w-[16rem] bg-white dark:bg-gray-800 rounded-2xl shadow-2xl overflow-hidden">
                {reel && (
                  <>
                    <div className="flex items-start justify-between gap-2 px-4 py-3">
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide" style={{ color: accent }}>
                          {reel.topic}
                          {earnedPoints > 0 && (
                            <span className="normal-case tracking-normal rounded-full bg-amber-300 px-2 py-0.5 text-[11px] font-bold text-ink animate-pop">
                              +{earnedPoints} puntos
                            </span>
                          )}
                        </p>
                        <Dialog.Title className="text-sm font-semibold text-ink dark:text-gray-100 leading-snug">
                          {reel.title}
                        </Dialog.Title>
                      </div>
                      <button
                        type="button"
                        onClick={onClose}
                        aria-label="Cerrar"
                        className="shrink-0 p-1.5 -mr-1 rounded-full text-ink/50 dark:text-gray-400 hover:bg-pink-light dark:hover:bg-gray-700"
                      >
                        <IconX size={20} />
                      </button>
                    </div>
                    <div className="relative w-full aspect-[9/16] bg-black">
                      <iframe
                        src={reelEmbedUrl(reel.id)}
                        title={`Reel: ${reel.title}`}
                        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                        allowFullScreen
                        className="absolute inset-0 w-full h-full border-0"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 px-4 py-2.5">
                      <p className="text-xs text-ink/60 dark:text-gray-400 line-clamp-2">{reel.description}</p>
                      <a
                        href={reelWatchUrl(reel.id)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 flex items-center gap-1 text-xs text-ink/50 dark:text-gray-400 hover:text-red-500"
                      >
                        <IconBrandYoutube size={16} />
                        YouTube
                      </a>
                    </div>
                  </>
                )}
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
}
