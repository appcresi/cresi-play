"use client"
import React, { useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Fredoka } from 'next/font/google';
import {
  IconBrandGoogle,
  IconArrowRight,
  IconLoader,
  IconArrowLeft,
} from '@tabler/icons-react';
import {
  signInAnonymously,
  GoogleAuthProvider,
  signInWithPopup,
} from 'firebase/auth';
import { auth } from '@/lib/firebaseAuth';
import UserDataSync from '@/lib/userDataSync';
import { trackEvent } from '@/lib/analytics';
import type { Character, UserData } from '@/types/user';
import { ACTIVITY_IDS as DEFAULT_FEATURES_IDS } from '@/lib/activities';
import { PrivacyNotice } from '@/components/PrivacyLink';
import { characterImageSrc } from '@/lib/characterImage';
import { joinLeaderboard } from '@/lib/leaderboardClient';
import { publicAlias } from '@/lib/leaderboard';

// ¿Llegó desde una invitación al ranking ("Quiero entrar al ranking",
// "Empezar a jugar" en /ranking)? Entonces la casilla del ranking viene
// marcada y al terminar vuelve al ranking. Se lee de la URL sin
// useSearchParams para no tener que envolver la página en Suspense; en el
// servidor cuenta como "no".
const noSubscribe = () => () => {};
const readFromRanking = () => new URLSearchParams(window.location.search).get('ranking') === '1';

// Misma display face que la landing, usada con la misma restricción
// (solo el título grande).
const fredoka = Fredoka({ subsets: ['latin'], weight: ['600', '700'], display: 'swap' });

const characters: Character[] = [
  { id: 1, name: 'Aventurero', image: '/personaje1.webp' },
  { id: 2, name: 'Exploradora', image: '/personaje2.webp' },
  { id: 3, name: 'Valiente', image: '/personaje3.webp' },
];

const googleProvider = new GoogleAuthProvider();

export default function UnirseSinCodigoPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [selectedCharacter, setSelectedCharacter] = useState<Character | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState<'anon' | 'google' | null>(null);
  const fromRanking = useSyncExternalStore(noSubscribe, readFromRanking, () => false);
  // null = todavía no la tocó: vale lo que diga la URL.
  const [rankingChoice, setRankingChoice] = useState<boolean | null>(null);
  const wantsRanking = rankingChoice ?? fromRanking;

  const buildUserData = (usernameValue: string, character: Character): UserData => ({
    profile: {
      character,
      username: usernameValue,
      createdAt: new Date().toISOString(),
      lastLogin: new Date().toISOString(),
      role: 'student',
      classroomId: null,
      className: null,
    },
    game: { totalScore: 0, totalLives: 3, streak: 0 },
    progress: { completedActivities: [], activityScores: {}, activityTimes: {}, lastVisits: {} },
    mood: { history: [], lastEntry: null },
    achievements: [],
    settings: { notifications: true, theme: 'light', language: 'es' },
    dashboard: { visibleActivities: DEFAULT_FEATURES_IDS, activityOrder: DEFAULT_FEATURES_IDS },
    notes: [],
    searchHistory: [],
  });

  const finishLogin = async () => {
    // Si vino desde una invitación al ranking, vuelve al ranking.
    let destination = fromRanking ? '/ranking' : '/escritorio';

    // ¿Venía de una partida jugada sin cuenta (ej. desde el botón flotante
    // de la landing) que quiso guardar su progreso? Sumamos ese puntaje a
    // la cuenta recién creada/logueada y volvemos justo a donde estaba,
    // en vez de mandarlo al escritorio general.
    try {
      const pendingRaw = sessionStorage.getItem('cresi_pending_score');
      const returnTo = sessionStorage.getItem('cresi_pending_return_to');

      if (pendingRaw) {
        const pending = JSON.parse(pendingRaw);
        const stored = localStorage.getItem('cresi_user_data');

        if (stored && typeof pending.score === 'number' && pending.score > 0) {
          const data = JSON.parse(stored);
          data.game.totalScore = (data.game.totalScore || 0) + pending.score;
          localStorage.setItem('cresi_user_data', JSON.stringify(data));
        }

        sessionStorage.removeItem('cresi_pending_score');
        sessionStorage.removeItem('cresi_pending_return_to');
        destination = returnTo || destination;
      }
    } catch (err) {
      console.error('❌ Error aplicando el puntaje pendiente:', err);
    }

    // Marcó la casilla del ranking: se lo suma ya (después de aplicar el
    // puntaje pendiente, así entra con todo lo jugado). Si falla — o si es
    // una cuenta de Google que ya está en una clase —, va al ranking, donde
    // puede reintentar o ver por qué no corresponde.
    if (wantsRanking) {
      try {
        await joinLeaderboard('signup');
      } catch (err) {
        console.error('❌ No se pudo sumar al ranking al crear el perfil:', err);
        destination = '/ranking';
      }
    }

    window.dispatchEvent(new Event('cresi-session-updated'));
    router.push(destination);
  };

  const validateBasics = () => {
    if (!username.trim()) {
      setError('Por favor ingresa tu nombre');
      return false;
    }
    if (!selectedCharacter) {
      setError('Por favor selecciona un personaje');
      return false;
    }
    return true;
  };

  const handleAnonymousLogin = async () => {
    if (!validateBasics()) return;
    try {
      setLoading('anon');
      setError('');
      await signInAnonymously(auth);
      const userData = buildUserData(username, selectedCharacter!);
      localStorage.setItem('cresi_user_data', JSON.stringify(userData));
      trackEvent('sign_up', { method: 'anonymous', role: 'student' });
      await finishLogin();
    } catch (err) {
      console.error('❌ Error:', err);
      setError('Error al iniciar sesión como invitado');
    } finally {
      setLoading(null);
    }
  };

  const handleGoogleSignIn = async () => {
    if (!validateBasics()) return;
    try {
      setLoading('google');
      setError('');
      const result = await signInWithPopup(auth, googleProvider);

      await new Promise((resolve) => setTimeout(resolve, 1000));
      const existingData = await UserDataSync.loadFromFirestore();

      if (existingData?.profile?.username) {
        const usernameChanged = existingData.profile.username !== username;
        const avatarChanged = existingData.profile.character.id !== selectedCharacter!.id;

        if (usernameChanged || avatarChanged) {
          existingData.profile.username = username;
          existingData.profile.character = selectedCharacter!;
          existingData.profile.lastLogin = new Date().toISOString();
        }
        if (!existingData.dashboard || existingData.dashboard.visibleActivities.length === 0) {
          existingData.dashboard = {
            visibleActivities: DEFAULT_FEATURES_IDS,
            activityOrder: DEFAULT_FEATURES_IDS,
          };
        }
        localStorage.setItem('cresi_user_data', JSON.stringify(existingData));
        if (usernameChanged || avatarChanged) {
          await UserDataSync.syncCompleteData(existingData);
        }
        trackEvent('login', { method: 'google', role: 'student' });
      } else {
        const userData = buildUserData(username, selectedCharacter!);
        localStorage.setItem('cresi_user_data', JSON.stringify(userData));
        trackEvent('sign_up', { method: 'google', role: 'student' });
      }
      await finishLogin();
    } catch (err) {
      console.error('❌ Error:', err);
      setError('Error al iniciar sesión con Google');
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#FFFBF8] to-[#FFE5E5] dark:from-gray-900 dark:to-gray-900 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-xl max-w-sm w-full border border-[#241B37]/8 dark:border-gray-700 p-6">
        <div className="flex items-center justify-center mb-4">
          <Image src="/logocresi.svg" alt="CrESI" width={64} height={64} className="w-16 h-16" />
        </div>
        <h1 className={`${fredoka.className} text-2xl text-[#241B37] dark:text-gray-100 text-center mb-1`}>
          ¡Te damos la bienvenida!
        </h1>
        <p className="text-[#241B37]/60 dark:text-gray-400 text-center text-sm mb-6">
          Personalizá tu perfil y elegí cómo continuar
        </p>

        <div className="space-y-5">
          <div>
            <label className="block text-xs font-semibold text-[#241B37]/70 dark:text-gray-400 mb-1.5">Tu nombre</label>
            <input
              type="text"
              value={username}
              onChange={(e) => { setUsername(e.target.value); setError(''); }}
              disabled={!!loading}
              className="w-full px-3 py-2.5 border border-[#241B37]/15 dark:border-gray-600 rounded-xl focus:outline-none
                       focus:ring-2 focus:ring-[#FF6B6B] bg-white dark:bg-gray-700 text-[#241B37] dark:text-gray-100 placeholder-[#241B37]/30 dark:placeholder-gray-500 text-sm"
              placeholder="Escribe tu nombre"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#241B37]/70 dark:text-gray-400 mb-2">Elegí tu avatar</label>
            <div className="grid grid-cols-3 gap-2">
              {characters.map((character) => (
                <button
                  key={character.id}
                  onClick={() => { setSelectedCharacter(character); setError(''); }}
                  disabled={!!loading}
                  className={`p-2 rounded-xl transition-all focus:outline-none focus:ring-2 focus:ring-[#FF6B6B]
                    ${selectedCharacter?.id === character.id
                      ? 'bg-[#FFE5E5] dark:bg-gray-700 ring-2 ring-[#FF6B6B]'
                      : 'bg-cream dark:bg-gray-700 hover:bg-[#FFE5E5] dark:hover:bg-gray-600'}
                    ${loading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                >
                  <div className="relative w-full aspect-square rounded-lg bg-white mb-1 flex items-center justify-center overflow-hidden shadow-sm border border-[#241B37]/8">
                    <Image src={characterImageSrc(character.image)} alt={character.name} fill sizes="120px" className="object-cover" />
                  </div>
                  <p className="text-center text-xs font-medium text-[#241B37]/70 dark:text-gray-400 leading-tight">{character.name}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Ranking: voluntario. Viene marcada solo si llegó desde una
              invitación al ranking; si no, la decide la persona. */}
          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FFF3D6] dark:bg-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={wantsRanking}
              onChange={(e) => setRankingChoice(e.target.checked)}
              disabled={!!loading}
              className="mt-0.5 w-4 h-4 accent-[#FF6B6B] shrink-0"
            />
            <span className="text-xs text-[#241B37]/80 dark:text-gray-200 leading-snug">
              <span className="font-semibold">
                Quiero aparecer en el ranking semanal
                {username.trim() ? <> como <strong>{publicAlias(username)}</strong></> : ' con mi nombre de pila'}
              </span>
              <span className="block text-[#241B37]/55 dark:text-gray-400 mt-0.5">
                Nunca mostramos tu nombre completo. Podés salir cuando quieras.
              </span>
            </span>
          </label>

          {error && (
            <div className="p-2.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl">
              <p className="text-red-600 dark:text-red-400 text-xs">{error}</p>
            </div>
          )}

          <div className="space-y-2.5 pt-1">
            <button
              onClick={handleAnonymousLogin}
              disabled={!!loading}
              className="w-full flex items-center justify-center gap-2 bg-[#FFE5E5] hover:bg-[#FFD6D6]
                       text-[#E8514F] font-bold py-3 px-4 rounded-full transition-colors text-sm
                       disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading === 'anon' ? <IconLoader className="w-4 h-4 animate-spin" /> : <IconArrowRight className="w-4 h-4" />}
              Entrar sin registrarse
            </button>

            <button
              onClick={handleGoogleSignIn}
              disabled={!!loading}
              className="w-full flex items-center justify-center gap-2 bg-white dark:bg-gray-700 border border-[#241B37]/15 dark:border-gray-600
                       hover:bg-cream dark:hover:bg-gray-600 text-[#241B37] dark:text-gray-100 font-bold py-3 px-4 rounded-full transition-colors text-sm
                       disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading === 'google' ? <IconLoader className="w-4 h-4 animate-spin" /> : <IconBrandGoogle className="w-4 h-4 text-[#4285F4]" />}
              Continuar con Google
            </button>
            <PrivacyNotice />
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-[#241B37]/8 dark:border-gray-700 text-xs">
            <Link href="/" className="flex items-center gap-1 text-[#241B37]/40 dark:text-gray-500 hover:text-[#241B37]/70 dark:hover:text-gray-300">
              <IconArrowLeft className="w-3.5 h-3.5" /> Inicio
            </Link>
            <Link href="/clase" className="font-semibold text-[#2FB8AC] hover:text-[#238F85]">
              ¿Tenés un código de clase?
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}