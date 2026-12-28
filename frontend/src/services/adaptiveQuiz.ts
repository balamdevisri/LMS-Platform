/**
 * Adaptive quiz difficulty — pure helpers, no I/O.
 *
 * Rules:
 * - A quiz starts at `easy`.
 * - Two correct answers in a row move the learner one level up
 *   (easy -> medium -> hard, clamped at hard) and reset the streak.
 * - A wrong answer moves the learner one level down
 *   (hard -> medium -> easy, clamped at easy) and resets the streak.
 * - The next question is the first unanswered question at the current
 *   level; if none remain at that level, the nearest level wins
 *   (ties prefer the easier level), then original order. Questions are
 *   never repeated, and every question is eventually asked, so the
 *   total count and scoring are unchanged — only the order adapts.
 */

export type QuizLevel = 'easy' | 'medium' | 'hard';

export interface AdaptiveState {
  level: QuizLevel;
  streak: number;
}

export interface PickedQuestion<T> {
  question: T;
  /** Index of the question in the original array. */
  index: number;
}

const LEVEL_ORDER: Record<QuizLevel, number> = { easy: 0, medium: 1, hard: 2 };
const LEVELS: QuizLevel[] = ['easy', 'medium', 'hard'];

/** Unknown / missing difficulty is treated as `medium`. */
export function normalizeDifficulty(value: unknown): QuizLevel {
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    if (v === 'easy' || v === 'medium' || v === 'hard') return v;
  }
  return 'medium';
}

export function difficultyLabel(level: QuizLevel): string {
  return level.charAt(0).toUpperCase() + level.slice(1);
}

/** Next level + streak after answering one question. */
export function nextLevel(level: QuizLevel, streak: number, isCorrect: boolean): AdaptiveState {
  const current = LEVEL_ORDER[normalizeDifficulty(level)];
  if (!isCorrect) {
    return { level: LEVELS[Math.max(0, current - 1)], streak: 0 };
  }
  const nextStreak = (Number.isFinite(streak) && streak > 0 ? Math.floor(streak) : 0) + 1;
  if (nextStreak >= 2) {
    return { level: LEVELS[Math.min(LEVELS.length - 1, current + 1)], streak: 0 };
  }
  return { level: LEVELS[current], streak: nextStreak };
}

/**
 * Pick the next unanswered question for `level`.
 *
 * `answeredIds` holds the original indexes (or ids, when a question has
 * one — indexes are always accepted) of questions already answered.
 * Returns null when every question has been answered.
 */
export function pickNext<T extends { id?: string; difficulty?: unknown }>(
  questions: readonly T[],
  answeredIds: ReadonlySet<string | number> | readonly (string | number)[],
  level: QuizLevel,
): PickedQuestion<T> | null {
  const answered = answeredIds instanceof Set ? answeredIds : new Set(answeredIds);
  const target = LEVEL_ORDER[normalizeDifficulty(level)];
  let best: PickedQuestion<T> | null = null;
  let bestDistance = Infinity;
  let bestOrder = Infinity;
  (questions || []).forEach((question, index) => {
    if (answered.has(index) || (question?.id != null && answered.has(question.id))) return;
    const order = LEVEL_ORDER[normalizeDifficulty(question?.difficulty)];
    const distance = Math.abs(order - target);
    // Nearest level first; on a tie prefer the easier level; then the
    // earliest question in the original order (forEach keeps the first).
    if (distance < bestDistance || (distance === bestDistance && order < bestOrder)) {
      best = { question, index };
      bestDistance = distance;
      bestOrder = order;
    }
  });
  return best;
}
