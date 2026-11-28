'use client';

// "Con tus N puntos entrarías #X en el histórico": para invitar a sumarse al
// ranking con algo concreto. Se usa el histórico y no el semanal porque al
// sumarse la semana arranca en 0 (ver /api/leaderboard/me); el histórico, en
// cambio, toma todo lo jugado.
import { useEffect, useState } from 'react';
import UserDataManager from '@/lib/userDataManager';
import { fetchLeaderboard } from '@/lib/leaderboardClient';
import { projectedRank } from '@/lib/leaderboard';

export interface ProjectedRank {
  score: number;
  /** Puesto que tendría en el histórico; null si no entraría entre los que se muestran. */
  rank: number | null;
}

export function useProjectedRank(enabled: boolean): ProjectedRank | null {
  const [result, setResult] = useState<ProjectedRank | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const score = Math.max(0, Math.floor(UserDataManager.loadUserData().game.totalScore || 0));
    if (score === 0) return;
    fetchLeaderboard()
      .then((board) => {
        if (!cancelled) setResult({ score, rank: projectedRank(score, board.allTime) });
      })
      .catch(() => undefined); // sin tabla, simplemente no se muestra el dato
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return result;
}

/** Texto para la invitación, o null si no hay nada que decir. */
export function projectedRankText(p: ProjectedRank | null): string | null {
  if (!p || p.score <= 0) return null;
  const pts = p.score.toLocaleString('es-AR');
  return p.rank
    ? `Con tus ${pts} puntos entrarías #${p.rank} en el histórico.`
    : `Ya tenés ${pts} puntos para el histórico.`;
}
