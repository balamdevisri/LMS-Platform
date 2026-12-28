import React, { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { recordQuizAttempt } from '@/services/quizTrackingService';
import {
  difficultyLabel,
  nextLevel,
  normalizeDifficulty,
  pickNext,
  type QuizLevel,
} from '@/services/adaptiveQuiz';

export interface QuizQuestion { id?: string; question: string; options: string[]; correctAnswer: number; explanation?: string; difficulty?: QuizLevel; }

/**
 * Topic assessment, one question at a time with adaptive difficulty:
 * start easy, two correct in a row step up, a wrong answer steps down
 * (see services/adaptiveQuiz). Every question is still asked exactly
 * once, so the score, pass mark and recorded attempt are unchanged —
 * only the order adapts to the learner.
 */
export const AssessmentQuiz: React.FC<{ questions: QuizQuestion[]; moduleTitle?: string; courseSlug?: string; courseTitle?: string }> = ({ questions, moduleTitle, courseSlug, courseTitle }) => {
  const { user, userProfile } = useAuth();
  // Answers keyed by the question's original index, as before.
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [level, setLevel] = useState<QuizLevel>('easy');
  const [streak, setStreak] = useState(0);
  const [currentIndex, setCurrentIndex] = useState<number>(() => pickNext(questions || [], [], 'easy')?.index ?? 0);
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  if (!questions?.length) return null;
  const score = questions.reduce((s, q, i) => s + (answers[i] === q.correctAnswer ? 1 : 0), 0);
  const answeredCount = Object.keys(answers).length;
  // Before the first answer, always start from the easiest question —
  // this also covers questions arriving after the first render.
  const effectiveIndex = answeredCount === 0 && !checked
    ? pickNext(questions, [], 'easy')?.index ?? 0
    : currentIndex;
  const current = questions[effectiveIndex];
  const isLast = answeredCount >= questions.length;

  const submit = async (finalAnswers: Record<number, number>) => {
    setSubmitted(true);
    const finalScore = questions.reduce((s, q, i) => s + (finalAnswers[i] === q.correctAnswer ? 1 : 0), 0);
    await recordQuizAttempt({
      uid: user?.uid, email: (user as any)?.email || userProfile?.email, name: userProfile?.name || userProfile?.fullName,
      courseSlug: courseSlug || courseTitle || 'course', courseTitle, moduleTitle: moduleTitle || 'Topic',
      score: finalScore, total: questions.length, answered: Object.keys(finalAnswers).length,
    });
  };

  const check = () => {
    if (selected === null || checked || !current) return;
    setCurrentIndex(effectiveIndex);
    setAnswers({ ...answers, [effectiveIndex]: selected });
    const next = nextLevel(level, streak, selected === current.correctAnswer);
    setLevel(next.level);
    setStreak(next.streak);
    setChecked(true);
  };

  const next = () => {
    if (isLast) {
      void submit(answers);
      return;
    }
    const picked = pickNext(questions, Object.keys(answers).map(Number), level);
    if (!picked) {
      void submit(answers);
      return;
    }
    setCurrentIndex(picked.index);
    setSelected(null);
    setChecked(false);
  };

  const optionClass = (q: QuizQuestion, picked: boolean, oi: number, reveal: boolean) =>
    reveal
      ? oi === q.correctAnswer
        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40'
        : picked
          ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40'
          : 'border-slate-200 dark:border-slate-700'
      : picked
        ? 'border-indigo-500 bg-white dark:bg-slate-900'
        : 'border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/60';

  return (
    <section className="mt-8 rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/60 dark:bg-indigo-950/30 p-5 space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">📝 Topic Assessment — {moduleTitle || 'Quiz'}</h3>
        {!submitted && (
          <span className="inline-flex items-center rounded-full border border-indigo-300 dark:border-indigo-700 bg-white/80 dark:bg-slate-900/70 px-2.5 py-1 text-xs font-bold text-indigo-700 dark:text-indigo-300">
            Level: {difficultyLabel(level)} • Streak {streak}/2
          </span>
        )}
      </div>

      {!submitted && current ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Question {Math.min(answeredCount + (checked ? 0 : 1), questions.length)} of {questions.length}
            </p>
            <span className="inline-flex items-center rounded-full bg-indigo-100 dark:bg-indigo-900/60 px-2 py-0.5 text-xs font-bold text-indigo-700 dark:text-indigo-300">
              {difficultyLabel(normalizeDifficulty(current.difficulty))}
            </span>
          </div>
          <p className="font-semibold text-sm text-slate-800 dark:text-slate-100 break-words">{current.question}</p>
          <div className="grid gap-2">
            {current.options.map((opt, oi) => {
              const picked = selected === oi;
              return (
                <button key={oi} type="button" disabled={checked} onClick={() => setSelected(oi)}
                  className={`w-full text-left text-sm px-3 py-2 rounded-xl border break-words ${optionClass(current, picked, oi, checked)} text-slate-700 dark:text-slate-200 disabled:cursor-default`}>
                  {String.fromCharCode(65 + oi)}) {opt}
                </button>
              );
            })}
          </div>
          {checked && (
            <div className="space-y-1" aria-live="polite">
              <p className={`text-sm font-bold ${selected === current.correctAnswer ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {selected === current.correctAnswer ? '✅ Correct!' : `Not quite — the correct answer is ${String.fromCharCode(65 + current.correctAnswer)}) ${current.options[current.correctAnswer]}`}
              </p>
              {current.explanation && <p className="text-xs text-slate-500 dark:text-slate-400">💡 {current.explanation}</p>}
            </div>
          )}
          {!checked ? (
            <button type="button" onClick={check} disabled={selected === null}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold disabled:opacity-50">
              Check Answer
            </button>
          ) : (
            <button type="button" onClick={next}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold">
              {isLast ? 'See Result' : 'Next Question'}
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="font-extrabold text-slate-900 dark:text-white">Your score: {score}/{questions.length} ({Math.round((score / questions.length) * 100)}%) {score / questions.length >= 0.6 ? '✅ Passed' : '— revise and try again'}</p>
          {questions.map((q, i) => (
            <div key={q.id || i} className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold text-sm text-slate-800 dark:text-slate-100 break-words">{i + 1}. {q.question}</p>
                <span className="inline-flex items-center rounded-full bg-indigo-100 dark:bg-indigo-900/60 px-2 py-0.5 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                  {difficultyLabel(normalizeDifficulty(q.difficulty))}
                </span>
              </div>
              <div className="grid gap-2">
                {q.options.map((opt, oi) => (
                  <button key={oi} type="button" disabled
                    className={`w-full text-left text-sm px-3 py-2 rounded-xl border break-words ${optionClass(q, answers[i] === oi, oi, true)} text-slate-700 dark:text-slate-200`}>
                    {String.fromCharCode(65 + oi)}) {opt}
                  </button>
                ))}
              </div>
              {q.explanation && <p className="text-xs text-slate-500 dark:text-slate-400">💡 {q.explanation}</p>}
            </div>
          ))}
        </>
      )}
    </section>
  );
};
export default AssessmentQuiz;
