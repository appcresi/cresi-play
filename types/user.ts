export type UserRole = 'student' | 'teacher';

export interface Character {
  id: number;
  name: string;
  image: string;
}

export interface MoodRecord {
  date: string;
  mood: number;
  label: string;
  intensity: number;
  note?: string;
}

/** Una nota que el alumno escribe mientras lee una lección (sección "Mis notas"). */
export interface LessonNote {
  id: string;
  text: string;
  lessonTitle: string;
  level: number;
  createdAt: string;
  updatedAt?: string;
}

/** Un término que la persona buscó en el buscador de preguntas. */
export interface SearchHistoryEntry {
  term: string;
  date: string;
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  unlocked: boolean;
  date?: string;
  /** Nombre de ícono (de @tabler/icons-react) a resolver donde se necesite. */
  iconName?: string;
}

export interface DashboardConfig {
  visibleActivities: string[];
  activityOrder: string[];
}

export interface UserProfile {
  character: Character;
  username: string;
  createdAt: string;
  lastLogin: string;
  /** Ausente = alumno "clásico" de antes de que existieran los roles. */
  role?: UserRole;
  /** Clase a la que pertenece el alumno, si entró con código. */
  classroomId?: string | null;
  className?: string | null;
}

/** Racha de días con actividad (ver lib/dailyStreak.ts). `lastDay` es 'YYYY-MM-DD' local. */
export interface ActivityStreak {
  current: number;
  best: number;
  lastDay: string | null;
}

/** Reto del día ya cumplido (ver lib/dailyChallenge.ts). */
export interface DailyChallengeState {
  day: string;
  activityId: string;
  done: boolean;
}

export interface UserProgress {
  /** Racha de días con actividad; `game.streak` guarda una copia de `current`. */
  activityStreak?: ActivityStreak;
  /** Reto del día: solo se guarda el de HOY (el de ayer ya no importa). */
  dailyChallenge?: DailyChallengeState;
  /** Cuántos retos del día cumplió en total. */
  challengesCompleted?: number;
  completedActivities: string[];
  activityScores: { [activityTitle: string]: number };
  activityTimes: { [activityTitle: string]: string };
  lastVisits: { [activityTitle: string]: string };
  /** Progreso detallado por lección (usado por la actividad "Lecciones"). */
  lessonProgress?: { [lessonTitle: string]: { percentage: number; completed: boolean; timesCompleted?: number } };
  /** IDs de los reels que ya vio (cada uno da puntos una sola vez; ver lib/reels.ts). */
  reelsWatched?: string[];
  /** Progreso de lectura por cuento (usado por la actividad "Literatura"). */
  storyProgress?: { [storyTitle: string]: { lastPage: number; percentage: number; pagesRead: string[] } };
  /** Progreso del test vocacional (respuestas, resultados por área, y el sub-test por profesión). */
  vocationalTest?: {
    answers: Record<number, boolean>;
    results?: Record<string, { name: string; questions: number[]; total: number }>;
    professionAnswers?: Record<string, boolean[]>;
  };
  /** Progreso del test de Lenguajes del Amor (respuesta elegida por pregunta y puntaje por lenguaje). */
  loveLanguagesTest?: {
    answers: Record<number, string>;
    results?: Record<string, number>;
  };
}

export interface UserGame {
  totalScore: number;
  totalLives: number;
  streak: number;
}

export interface UserSettings {
  notifications: boolean;
  theme: 'light' | 'dark';
  language: 'es' | 'en';
}

export interface UserMood {
  history: MoodRecord[];
  lastEntry: MoodRecord | null;
}

export interface UserData {
  profile: UserProfile;
  game: UserGame;
  progress: UserProgress;
  mood: UserMood;
  achievements: Achievement[];
  settings: UserSettings;
  dashboard: DashboardConfig;
  /** Notas que el alumno escribe mientras lee las lecciones. */
  notes: LessonNote[];
  /** Términos buscados en el buscador de preguntas — últimos 200. */
  searchHistory: SearchHistoryEntry[];
  /**
   * Ranking del modo libre (lib/leaderboard.ts). En Firestore lo escribe solo
   * el servidor; acá es la copia local para saber si un invitado sincroniza.
   */
  leaderboard?: { optIn: boolean; since?: string };
}