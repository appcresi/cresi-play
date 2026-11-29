'use client';

// Sección Reels: los videos cortos de lib/reels.ts en tarjetas verticales,
// con filtro por tema (si hay más de uno) y un reproductor en modal.
//
// Cada reel da REEL_POINTS la primera vez que se abre (volver a abrirlo no
// suma, así no se farmea). Mirar el primero marca la sección como hecha y,
// al cerrar el video, avisa el final (racha del día + pantalla "qué sigue").
// Ese aviso se da al cerrar y no al abrir, para que la tarjeta no tape el video.
import { useEffect, useRef, useState } from 'react';
import { IconCircleCheckFilled, IconMovie } from '@tabler/icons-react';
import GameStatusBar from '@/components/GameStatusBar';
import ReelPlayerModal from '@/components/reels/ReelPlayerModal';
import ReelThumb from '@/components/reels/ReelThumb';
import UserDataManager from '@/lib/userDataManager';
import { recordActivityProgress } from '@/lib/activityProgress';
import { reportActivityFinished } from '@/lib/activityFinished';
import { trackEvent } from '@/lib/analytics';
import { getActivityById } from '@/lib/activities';
import { playSound } from '@/lib/sounds';
import { REELS, REEL_POINTS, reelTopics, watchReel, type Reel } from '@/lib/reels';

const ACTIVITY = getActivityById('reels');
const ACTIVITY_TITLE = ACTIVITY?.title ?? 'Reels';
const ACCENT = ACTIVITY?.color ?? '#C2185B';
const ALL = 'Todos';

export default function ReelsClient(): JSX.Element {
  const [selected, setSelected] = useState<Reel | null>(null);
  const [topic, setTopic] = useState(ALL);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [watched, setWatched] = useState<string[]>([]);
  /** Puntos que dio el reel abierto ahora (0 si ya lo había visto). */
  const [earned, setEarned] = useState(0);
  /** Pendiente de avisar al cerrar el video: null = nada que avisar. */
  const pendingFinish = useRef<{ firstTime: boolean } | null>(null);
  const reported = useRef(false);

  useEffect(() => {
    const data = UserDataManager.loadUserData();
    setScore(data.game.totalScore);
    setLives(data.game.totalLives);
    setWatched(data.progress.reelsWatched ?? []);
    UserDataManager.visitActivity(ACTIVITY_TITLE);
  }, []);

  const topics = reelTopics();
  const visible = topic === ALL ? REELS : REELS.filter((r) => r.topic === topic);

  const open = (reel: Reel) => {
    setSelected(reel);
    trackEvent('reel_open', { reel_id: reel.id, reel_title: reel.title, topic: reel.topic, from: 'section' });

    const current = UserDataManager.loadUserData();
    const firstTime = !current.progress.completedActivities.includes(ACTIVITY_TITLE);
    const { watched: nextWatched, points } = watchReel(current.progress.reelsWatched, reel.id);
    const totalScore = current.game.totalScore + points;
    UserDataManager.saveUserData({
      ...current,
      game: { ...current.game, totalScore },
      progress: recordActivityProgress({ ...current.progress, reelsWatched: nextWatched }, [
        points > 0
          ? { key: ACTIVITY_TITLE, complete: true, score: points, scoreMode: 'add' }
          : { key: ACTIVITY_TITLE, complete: true },
      ]),
    });
    setWatched(nextWatched);
    setEarned(points);
    if (points > 0) {
      setScore(totalScore);
      playSound('puntos');
    }
    if (!reported.current && !pendingFinish.current) pendingFinish.current = { firstTime };
  };

  const close = () => {
    setSelected(null);
    if (pendingFinish.current && !reported.current) {
      reported.current = true;
      reportActivityFinished(ACTIVITY_TITLE, { firstTime: pendingFinish.current.firstTime });
      pendingFinish.current = null;
    }
  };

  return (
    <div className="min-h-screen bg-cream dark:bg-gray-900">
      <GameStatusBar title={ACTIVITY_TITLE} score={score} lives={lives} level={1} />

      <section className="w-full max-w-6xl mx-auto px-4 pt-24 pb-16">
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden mb-6">
          <div className="h-16 md:h-24" style={{ background: `linear-gradient(to right, ${ACCENT}, ${ACCENT}B3)` }} />
          <div className="px-6 py-5">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ backgroundColor: `${ACCENT}15` }}>
                <IconMovie size={18} style={{ color: ACCENT }} />
              </div>
              <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: ACCENT }}>
                Un minuto, un tema
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-semibold text-ink dark:text-gray-100 mb-1">Reels</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 max-w-2xl">
              Videos cortos sobre cuidado, prevención y derechos. Tocá uno para mirarlo acá mismo: +{REEL_POINTS} puntos
              por cada reel nuevo que veas.
            </p>
          </div>
        </div>

        {topics.length > 1 && (
          <div className="flex flex-wrap gap-2 mb-5" role="group" aria-label="Filtrar por tema">
            {[ALL, ...topics].map((t) => {
              const active = t === topic;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTopic(t)}
                  aria-pressed={active}
                  className={`px-3.5 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                    active
                      ? 'text-white border-transparent'
                      : 'bg-white dark:bg-gray-800 text-ink/70 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-gray-300'
                  }`}
                  style={active ? { backgroundColor: ACCENT } : undefined}
                >
                  {t}
                </button>
              );
            })}
          </div>
        )}

        <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {visible.map((reel) => (
            <li key={reel.id} className="relative">
              <button
                type="button"
                onClick={() => open(reel)}
                aria-label={`Ver el reel: ${reel.title}`}
                className="group block w-full text-left rounded-xl shadow-sm hover:shadow-md transition-shadow focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                style={{ '--tw-ring-color': ACCENT } as React.CSSProperties}
              >
                <ReelThumb reel={reel} />
              </button>
              {watched.includes(reel.id) ? (
                <span className="pointer-events-none absolute top-2 right-2 flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
                  <IconCircleCheckFilled size={13} className="text-emerald-300" /> Visto
                </span>
              ) : (
                <span className="pointer-events-none absolute top-2 right-2 rounded-full bg-amber-300 px-2 py-0.5 text-[11px] font-bold text-ink shadow-sm">
                  +{REEL_POINTS}
                </span>
              )}
            </li>
          ))}
        </ul>

        {REELS.length < 4 && (
          <p className="mt-6 text-center text-sm text-gray-400 dark:text-gray-500">Pronto vamos a sumar más reels.</p>
        )}
      </section>

      <ReelPlayerModal reel={selected} onClose={close} accent={ACCENT} earnedPoints={earned} />
    </div>
  );
}
