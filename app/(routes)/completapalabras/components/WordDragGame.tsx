"use client"
import React, { useState, useEffect, useRef } from 'react';
import { IconX } from '@tabler/icons-react';
import { Feedback } from './Feedback';
import { TextDisplay } from './TextDisplay';
import { WordPool } from './WordPool';
import { GameControls } from './GameControls';
import { processText, createWordsForLevel } from '../utils/gameUtils';
import { GameLevel, Word, Blank, Lesson } from './types';
import { db } from '@/lib/firebaseFirestore';
import { doc, getDoc } from 'firebase/firestore';
import GameStatusBar from '@/components/GameStatusBar';
import PurchaseModal from '@/components/PurchaseModal';
import UserDataManager from '@/lib/userDataManager';
import { recordActivityProgress, becameCompleted } from '@/lib/activityProgress';
import { reportActivityFinished } from '@/lib/activityFinished';
import { playSound } from '@/lib/sounds';
import { getActivityById } from '@/lib/activities';

interface WordDragGameProps {
  /** ID del documento en Firestore (colección `completapalabras`), no el
   *  título — antes se pasaba el título directo y se buscaba en un array
   *  hardcodeado; ahora el contenido vive en Firestore (CrESI o docentes),
   *  así que hace falta el ID para poder traer el documento correcto. */
  lessonId: string;
  /** false para uso embebido dentro de una tarea (ver
   *  CompletaPalabrasInline.tsx en components/tareas): sin GameStatusBar
   *  fijo ni layout de página completa. */
  showChrome?: boolean;
}

// El catálogo llama a esta actividad "Completa Palabras" en general — pero
// acá adentro hay varias lecciones distintas (Pubertad, Sexualidad, etc.),
// cada una con su propio progreso. Guardamos las dos cosas: una clave POR
// LECCIÓN (para el selector de lecciones) y el título general (para que el
// resto de la app — Features, ClassroomDesk — reconozca la actividad como
// completada apenas se termine cualquiera de las lecciones).
//
// La clave de progreso sigue basándose en el TÍTULO de la lección (no en
// el ID de Firestore) a propósito: así el progreso que ya tenían guardado
// los alumnos con las 4 lecciones originales de CrESI (Pubertad,
// Sexualidad...) se sigue reconociendo igual, sin resetear a 0% por este
// cambio.
const ACTIVITY = getActivityById('completa');
const ACTIVITY_TITLE = ACTIVITY?.title ?? 'Completa Palabras';
const ACCENT = ACTIVITY?.color ?? '#7B1FA2';

const CORRECT_ANSWER_POINTS = 100;
const INCORRECT_ANSWER_PENALTY = 50;

/** Clave de progreso específica de esta lección (no del catálogo general). */
export function lessonProgressKey(lessonTitle: string): string {
  return `${ACTIVITY_TITLE}-${lessonTitle}`;
}

const WordDragGame: React.FC<WordDragGameProps> = ({ lessonId, showChrome = true }) => {
  const [currentLevel, setCurrentLevel] = useState(0);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [isGameOver, setIsGameOver] = useState(false);
  const [isLevelComplete, setIsLevelComplete] = useState(false);
  const [words, setWords] = useState<Word[]>([]);
  const [blanks, setBlanks] = useState<Blank[]>([]);
  const [textParts, setTextParts] = useState<string[]>([]);
  const [currentLessonData, setCurrentLessonData] = useState<GameLevel | null>(null);
  const [loadError, setLoadError] = useState(false);

  const [isClient, setIsClient] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [showPurchaseModal, setShowPurchaseModal] = useState(false);

  const [draggedWord, setDraggedWord] = useState<Word | null>(null);
  const [draggedBlankId, setDraggedBlankId] = useState<string | null>(null);
  const [selectedWord, setSelectedWord] = useState<Word | null>(null);
  const [selectedBlankId, setSelectedBlankId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [lastTouchTarget, setLastTouchTarget] = useState<Element | null>(null);

  const [userData, setUserData] = useState(UserDataManager.getDefaultUserData());
  const [hasLoaded, setHasLoaded] = useState(false);
  const [sessionScore, setSessionScore] = useState(0);
  // Cuánto del puntaje de esta sesión ya se sumó al total guardado.
  // `saveUserData` corre en cada cambio de puntaje, vidas o estado del
  // nivel (al pasar de nivel, dos veces seguidas): antes sumaba el
  // `sessionScore` ACUMULADO cada vez, así que el total crecía de más
  // (10 niveles a 100 puntos daban 10.000 en vez de 1.000). Ahora se suma
  // solo la diferencia desde el último guardado.
  const persistedSessionScoreRef = useRef(0);

  // Antes esto se calculaba de entrada, porque el título venía como prop.
  // Ahora hay que esperar a que la lección termine de cargar desde
  // Firestore, así que puede ser null momentáneamente.
  const LESSON_KEY = currentLessonData ? lessonProgressKey(currentLessonData.title) : null;

  useEffect(() => {
    setIsClient(true);
    fetchLesson();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId]);

  const fetchLesson = async () => {
    try {
      const snap = await getDoc(doc(db, 'completapalabras', lessonId));
      if (!snap.exists()) {
        console.error('❌ No se encontró la lección de Completa Palabras:', lessonId);
        setLoadError(true);
        return;
      }
      const data = snap.data() as { title: string; lecciones: Lesson[] };
      const lessonData: GameLevel = { title: data.title, lecciones: data.lecciones };
      setCurrentLessonData(lessonData);
      initializeLevel(0, lessonData.lecciones);
    } catch (err) {
      console.error('❌ Error cargando la lección de Completa Palabras:', err);
      setLoadError(true);
    }
  };

  // Recién cargamos los datos del usuario (y registramos la visita) una
  // vez que sabemos el título real de la lección — antes de eso no
  // tenemos la clave de progreso correcta.
  useEffect(() => {
    if (LESSON_KEY) {
      loadUserData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [LESSON_KEY]);

  useEffect(() => {
    if (hasLoaded) {
      saveUserData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionScore, lives, isGameOver, isLevelComplete]);

  const loadUserData = () => {
    if (!LESSON_KEY) return;
    const data = UserDataManager.loadUserData();
    setUserData(data);
    setScore(data.game.totalScore);
    setLives(data.game.totalLives);
    UserDataManager.visitActivity(LESSON_KEY);
    setHasLoaded(true);
  };

  const saveUserData = () => {
    if (!LESSON_KEY) return;
    const current = UserDataManager.loadUserData();
    const finishedLesson =
      isLevelComplete && currentLessonData && currentLevel === currentLessonData.lecciones.length - 1;
    // Pasar un nivel ya cuenta como haber completado la actividad general.
    // Antes hacía falta terminar todos los niveles de un texto y nadie
    // llegaba (0% en el panel). La clave POR LECCIÓN y la pantalla final
    // siguen esperando al texto entero.
    const passedLevel = isLevelComplete && !finishedLesson;

    const lessonPercent = currentLessonData
      ? Math.round(((finishedLesson ? currentLevel + 1 : currentLevel) / currentLessonData.lecciones.length) * 100)
      : 0;

    const scoreDelta = sessionScore - persistedSessionScoreRef.current;
    persistedSessionScoreRef.current = sessionScore;

    const updatedData = {
      ...current,
      game: {
        ...current.game,
        totalScore: Math.max(0, current.game.totalScore + scoreDelta),
        totalLives: lives
      },
      progress: recordActivityProgress(current.progress, [
        { key: LESSON_KEY, score: lessonPercent, complete: Boolean(finishedLesson) },
        // El puntaje y la hora del título general solo se tocan al terminar la lección.
        ...(finishedLesson
          ? [{ key: ACTIVITY_TITLE, score: sessionScore, complete: true }]
          : passedLevel ? [{ key: ACTIVITY_TITLE, complete: true, touchTime: false }] : [])
      ])
    };

    setScore(updatedData.game.totalScore);
    UserDataManager.saveUserData(updatedData);
    setUserData(updatedData);
    // Este guardado corre en cada cambio de puntaje o vidas: solo se avisa al terminar la lección.
    if (finishedLesson) {
      reportActivityFinished(ACTIVITY_TITLE, {
        firstTime: becameCompleted(current.progress, updatedData.progress, ACTIVITY_TITLE),
        silent: !showChrome, // dentro de una tarea no se muestra la pantalla final
      });
    } else if (passedLevel && becameCompleted(current.progress, updatedData.progress, ACTIVITY_TITLE)) {
      // Primera vez que la completa: se avisa en silencio (racha, reto del
      // día, analítica) sin cortar el juego con la pantalla final.
      reportActivityFinished(ACTIVITY_TITLE, { firstTime: true, silent: true });
    }
  };

  const initializeLevel = (level: number, lessons: Lesson[]) => {
    if (!lessons[level]) return;

    const { blanks: newBlanks, textParts: newTextParts, correctWords } = processText(lessons[level].text);
    const newWords = createWordsForLevel(correctWords, lessons[level].extraWords);

    setBlanks(newBlanks);
    setWords(newWords);
    setTextParts(newTextParts);
    setShowFeedback(false);
    setFeedbackMessage('');
    setIsLevelComplete(false);
    clearDragStates();
  };

  const handlePurchaseLife = () => {
    loadUserData();
    setShowPurchaseModal(false);
    if (isGameOver) {
      setIsGameOver(false);
      if (currentLessonData) {
        initializeLevel(currentLevel, currentLessonData.lecciones);
      }
    }
  };

  const handleClosePurchaseModal = () => {
    const data = UserDataManager.loadUserData();
    setScore(data.game.totalScore);
    setLives(data.game.totalLives);
    setUserData(data);

    if (data.game.totalLives < 1) {
      setIsGameOver(true);
    }

    setShowPurchaseModal(false);
  };

  const handleIncorrectAnswer = () => {
    setLives(prevLives => {
      const newLives = prevLives - 1;
      if (newLives <= 0) {
        playSound('sinVidas');
        setIsGameOver(true);
        if (userData.game.totalScore >= 200) {
          setShowPurchaseModal(true);
        }
        return 0;
      }
      return newLives;
    });
    setSessionScore(prevScore => Math.max(0, prevScore - INCORRECT_ANSWER_PENALTY));
  };

  const clearDragStates = () => {
    setDraggedWord(null);
    setDraggedBlankId(null);
    setSelectedWord(null);
    setSelectedBlankId(null);
    setIsDragging(false);
    setLastTouchTarget(null);
  };

  const handleTouchStart = (
    e: React.TouchEvent,
    word: Word | null,
    blankId?: string
  ) => {
    if (isGameOver) return;
    e.preventDefault();
    setSelectedWord(word);
    setSelectedBlankId(blankId || null);
    setIsDragging(true);
    setLastTouchTarget(e.currentTarget);

    if (e.currentTarget instanceof HTMLElement) {
      e.currentTarget.classList.add('touching');
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging || isGameOver) return;
    e.preventDefault();

    const touch = e.touches[0];
    document.querySelectorAll('.drag-over').forEach(el =>
      el.classList.remove('drag-over')
    );

    const elements = document.elementsFromPoint(touch.clientX, touch.clientY);
    const targetElement = elements.find(element =>
      element.getAttribute('data-blank-id') ||
      element.getAttribute('data-word-pool')
    );

    if (targetElement) {
      targetElement.classList.add('drag-over');
      setLastTouchTarget(targetElement);
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (isGameOver) return;
    e.preventDefault();
    if (!isDragging) return;

    if (lastTouchTarget) {
      const blankId = lastTouchTarget.getAttribute('data-blank-id');
      const isWordPool = lastTouchTarget.getAttribute('data-word-pool');

      if (blankId) {
        handleDrop(blankId);
      } else if (isWordPool) {
        handleDropToPool();
      }
    }

    document.querySelectorAll('.touching, .drag-over').forEach(element => {
      element.classList.remove('touching', 'drag-over');
    });
    clearDragStates();
  };

  const handleDragStart = (word: Word | null, blankId?: string) => {
    if (isGameOver) return;
    setDraggedWord(word);
    setDraggedBlankId(blankId || null);
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (isGameOver) return;
    e.preventDefault();
  };

  const handleDrop = (targetBlankId: string) => {
    if (isGameOver) return;
    const wordToMove = draggedWord || selectedWord;
    if (!wordToMove) return;

    const targetBlank = blanks.find(blank => blank.id === targetBlankId);
    if (!targetBlank) return;

    if (targetBlank.filledWord && targetBlank.filledWordId) {
      const wordToReturn: Word = {
        id: targetBlank.filledWordId,
        text: targetBlank.filledWord,
        isCorrect: targetBlank.filledWord === targetBlank.correctWord
      };
      setWords(prevWords => [...prevWords, wordToReturn]);
    }

    const sourceBlankId = draggedBlankId || selectedBlankId;
    if (sourceBlankId) {
      setBlanks(prevBlanks => prevBlanks.map(blank =>
        blank.id === sourceBlankId
          ? { ...blank, filledWord: undefined, filledWordId: undefined }
          : blank
      ));
    } else {
      setWords(prevWords => prevWords.filter(word => word.id !== wordToMove.id));
    }

    setBlanks(prevBlanks => prevBlanks.map(blank =>
      blank.id === targetBlankId
        ? { ...blank, filledWord: wordToMove.text, filledWordId: wordToMove.id }
        : blank
    ));
    playSound('tap');

    clearDragStates();
    setShowFeedback(false);
  };

  const handleDropToPool = () => {
    if (isGameOver) return;
    const wordToReturn = draggedWord || selectedWord;
    const sourceBlankId = draggedBlankId || selectedBlankId;
    if (!wordToReturn || !sourceBlankId) return;
    setWords(prevWords => [...prevWords, wordToReturn]);
    setBlanks(prevBlanks => prevBlanks.map(blank =>
      blank.id === sourceBlankId
        ? { ...blank, filledWord: undefined, filledWordId: undefined }
        : blank
    ));

    clearDragStates();
    setShowFeedback(false);
  };

  const checkAnswers = () => {
    if (isGameOver) return;
    setShowFeedback(true);
    const allBlanksFilledCorrectly = blanks.every(
      blank => blank.filledWord === blank.correctWord
    );

    if (allBlanksFilledCorrectly) {
      setFeedbackMessage('¡Correcto! ¡Muy bien!');
      playSound('correcto');
      setIsLevelComplete(true);
      setSessionScore(prevScore => prevScore + CORRECT_ANSWER_POINTS);

      if (currentLessonData && currentLevel < currentLessonData.lecciones.length - 1) {
        setTimeout(handleNextLevel, 2000);
      }
    } else {
      const correctCount = blanks.filter(
        blank => blank.filledWord === blank.correctWord
      ).length;
      setFeedbackMessage(`Tienes ${correctCount} de ${blanks.length} palabras correctas. ¡Sigue intentando!`);
      playSound('incorrecto');
      handleIncorrectAnswer();
    }
  };

  const handleNextLevel = () => {
    if (isGameOver) return;
    if (currentLessonData && currentLevel < currentLessonData.lecciones.length - 1) {
      setCurrentLevel(prevLevel => {
        const newLevel = prevLevel + 1;
        initializeLevel(newLevel, currentLessonData.lecciones);
        return newLevel;
      });
    }
  };

  const resetGame = () => {
    setCurrentLevel(0);
    // Una sesión nueva: lo ganado antes ya quedó en el total y no se descuenta.
    persistedSessionScoreRef.current = 0;
    setSessionScore(0);
    setLives(3);
    setIsGameOver(false);
    if (currentLessonData) {
      initializeLevel(0, currentLessonData.lecciones);
    }
  };

  if (loadError) {
    return (
      <div className={`flex items-center justify-center ${showChrome ? 'min-h-screen' : 'py-12'} bg-cream dark:bg-gray-900`}>
        <div className="text-center max-w-sm">
          <IconX className="w-10 h-10 text-red-400 mx-auto mb-3" />
          <p className="text-gray-600 dark:text-gray-400">No se pudo cargar esta lección. Puede que ya no exista.</p>
        </div>
      </div>
    );
  }

  if (!isClient || !currentLessonData) {
    return (
      <div className={`flex items-center justify-center ${showChrome ? 'min-h-screen' : 'py-12'} bg-cream dark:bg-gray-900`}>
        <div className="text-center">
          <div
            className="animate-spin rounded-full h-12 w-12 border-b-2 mx-auto mb-4"
            style={{ borderColor: ACCENT }}
          />
          <p className="text-gray-500 dark:text-gray-400">Cargando...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={showChrome ? 'min-h-screen bg-cream dark:bg-gray-900 py-8 px-4' : ''}>
      <div className={showChrome ? 'max-w-5xl mx-auto' : ''}>
        {showChrome ? (
          <div className="mb-6">
            <GameStatusBar
              title={currentLessonData.title}
              score={score}
              lives={lives}
              level={currentLevel + 1}
            />
          </div>
        ) : (
          <p className="text-sm text-ink/60 dark:text-gray-400 mb-3">
            {currentLessonData.title} · Nivel {currentLevel + 1} de {currentLessonData.lecciones.length} · {lives} {lives === 1 ? 'vida' : 'vidas'}
          </p>
        )}

        {isGameOver ? (
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-8">
            <div className="text-center">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <IconX className="w-8 h-8 text-red-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2">¡Game Over!</h2>
              <p className="text-gray-500 dark:text-gray-400 mb-8">Te has quedado sin vidas. ¿Quieres comprar una vida extra para continuar?</p>
              <div className="flex gap-3 justify-center">
                <button
                  onClick={() => setShowPurchaseModal(true)}
                  className="px-6 py-2.5 text-white rounded-full hover:opacity-90 transition-colors font-semibold shadow-sm"
                  style={{ backgroundColor: ACCENT }}
                >
                  Comprar Vida Extra
                </button>
                <button
                  onClick={resetGame}
                  className="px-6 py-2.5 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors font-semibold"
                >
                  Reiniciar Juego
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {showFeedback && (
              <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
                <Feedback
                  message={feedbackMessage}
                  isComplete={isLevelComplete}
                  show={showFeedback}
                />
              </div>
            )}

            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-8">
              <TextDisplay
                textParts={textParts}
                blanks={blanks}
                onDragStart={handleDragStart}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                onDrop={handleDrop}
                handleDragOver={handleDragOver}
                isDragging={isDragging}
                accentColor={ACCENT}
              />
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
              <WordPool
                words={words}
                onDragStart={handleDragStart}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                onDrop={handleDropToPool}
                handleDragOver={handleDragOver}
                isDragging={isDragging}
                accentColor={ACCENT}
              />
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
              <GameControls
                onReset={resetGame}
                onCheck={checkAnswers}
                isComplete={isLevelComplete}
                isLastLevel={currentLevel === currentLessonData.lecciones.length - 1}
                onNext={handleNextLevel}
                onBuyLife={() => setShowPurchaseModal(true)}
                accentColor={ACCENT}
              />
            </div>
          </div>
        )}

        <PurchaseModal
          isOpen={showPurchaseModal}
          onClose={handleClosePurchaseModal}
          onPurchase={handlePurchaseLife}
        />
      </div>

      <style jsx global>{`
        .touching {
          opacity: 0.7;
          transform: scale(1.05);
          transition: all 0.2s ease;
        }
        .drag-over {
          background-color: ${ACCENT}1A;
          border-radius: 8px;
          transition: background-color 0.2s ease;
        }
        [data-blank-id], [data-word-pool] {
          touch-action: none;
          user-select: none;
          -webkit-user-select: none;
        }
      `}</style>
    </div>
  );
};

export default WordDragGame;