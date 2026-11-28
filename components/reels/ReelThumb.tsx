// Tarjeta vertical de un reel (miniatura de YouTube + botón de play). La
// usan la sección /reels, el selector de la tarea y el reel adjunto a una
// tarea. La miniatura es horizontal con el video en el centro: object-cover
// en un marco 9:16 deja justo la franja del video.
import { IconPlayerPlayFilled } from '@tabler/icons-react';
import { reelThumbnail, type Reel } from '@/lib/reels';

export default function ReelThumb({
  reel,
  className = '',
  showTitle = true,
}: {
  reel: Reel;
  className?: string;
  showTitle?: boolean;
}): JSX.Element {
  return (
    <span className={`relative block aspect-[9/16] overflow-hidden rounded-xl bg-gray-900 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- miniatura externa de YouTube (i.ytimg.com) */}
      <img
        src={reelThumbnail(reel.id)}
        alt=""
        loading="lazy"
        className="absolute inset-0 w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
      />
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="w-12 h-12 rounded-full bg-black/55 backdrop-blur-sm flex items-center justify-center text-white shadow-lg transition-transform group-hover:scale-110">
          <IconPlayerPlayFilled size={22} />
        </span>
      </span>
      {showTitle && (
        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent px-3 pt-8 pb-3">
          <span className="block text-[10px] font-semibold uppercase tracking-wide text-white/80">{reel.topic}</span>
          <span className="block text-sm font-semibold text-white leading-snug line-clamp-2">{reel.title}</span>
        </span>
      )}
    </span>
  );
}
