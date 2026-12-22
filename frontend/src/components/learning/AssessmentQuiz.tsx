import React, { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { recordQuizAttempt } from '@/services/quizTrackingService';

export interface QuizQuestion { id?: string; question: string; options: string[]; correctAnswer: number; explanation?: string; }

export const AssessmentQuiz: React.FC<{ questions: QuizQuestion[]; moduleTitle?: string; courseSlug?: string; courseTitle?: string }> = ({ questions, moduleTitle, courseSlug, courseTitle }) => {
  const { user, userProfile } = useAuth();
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  if (!questions?.length) return null;
  const score = questions.reduce((s, q, i) => s + (answers[i] === q.correctAnswer ? 1 : 0), 0);
  const submit = async () => {
    setSubmitted(true);
    await recordQuizAttempt({
      uid: user?.uid, email: (user as any)?.email || userProfile?.email, name: userProfile?.name || userProfile?.fullName,
      courseSlug: courseSlug || courseTitle || 'course', courseTitle, moduleTitle: moduleTitle || 'Topic',
      score, total: questions.length, answered: Object.keys(answers).length,
    });
  };
  return (
    <section className="mt-8 rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/60 dark:bg-indigo-950/30 p-5 space-y-5">
      <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">📝 Topic Assessment — {moduleTitle || 'Quiz'}</h3>
      {questions.map((q, i) => (
        <div key={q.id || i} className="space-y-2">
          <p className="font-semibold text-sm text-slate-800 dark:text-slate-100">{i + 1}. {q.question}</p>
          <div className="grid gap-2">
            {q.options.map((opt, oi) => {
              const picked = answers[i] === oi;
              const state = submitted ? (oi === q.correctAnswer ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40' : picked ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40' : 'border-slate-200 dark:border-slate-700') : picked ? 'border-indigo-500 bg-white dark:bg-slate-900' : 'border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/60';
              return (
                <button key={oi} type="button" disabled={submitted} onClick={() => setAnswers({ ...answers, [i]: oi })}
                  className={`text-left text-sm px-3 py-2 rounded-xl border ${state} text-slate-700 dark:text-slate-200`}>
                  {String.fromCharCode(65 + oi)}) {opt}
                </button>
              );
            })}
          </div>
          {submitted && q.explanation && <p className="text-xs text-slate-500 dark:text-slate-400">💡 {q.explanation}</p>}
        </div>
      ))}
      {!submitted ? (
        <button type="button" onClick={submit} disabled={Object.keys(answers).length < questions.length}
          className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold disabled:opacity-50">
          Submit Assessment ({Object.keys(answers).length}/{questions.length} answered)
        </button>
      ) : (
        <p className="font-extrabold text-slate-900 dark:text-white">Your score: {score}/{questions.length} ({Math.round((score / questions.length) * 100)}%) {score / questions.length >= 0.6 ? '✅ Passed' : '— revise and try again'}</p>
      )}
    </section>
  );
};
export default AssessmentQuiz;
