import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Lock, X } from 'lucide-react';
import { getPresentationLessonTitle } from '@/services/courseNormalizer';
import { formatDuration } from '@/utils/courseTime';
import type { ModuleData } from './ModuleAccordion';

interface CourseSidebarOutlineProps {
  modules: ModuleData[];
  allLessons: { id: string | number; title: string; moduleTitle: string }[];
  selectedLessonId: string | number;
  completedLessonIds: (string | number)[];
  onSelectLesson: (id: string | number) => void;
  /** Shown as a drawer over the page on small screens. */
  onClose?: () => void;
}

const cleanModuleTitle = (title: string) =>
  String(title || '').replace(/^(🟢|🟡|🔵|🔴)\s*/u, '').replace(/^module\s*\d+\s*[:.\-–—]?\s*/i, '').trim() || title;

/** Modules that open and close, with what is done, what is open and what is still locked. */
export const CourseSidebarOutline: React.FC<CourseSidebarOutlineProps> = ({
  modules, allLessons, selectedLessonId, completedLessonIds, onSelectLesson, onClose,
}) => {
  const groups = useMemo(() => {
    const done = new Set(completedLessonIds.map(String));
    const position = new Map(allLessons.map((l, i) => [String(l.id), i]));
    return (modules || []).filter(Boolean).map((mod: any, modIdx) => {
      const raw: any[] = mod.lessons?.length
        ? mod.lessons
        : (mod.topics || []).flatMap((t: any) => t?.learningUnits || t?.units || t?.lessons || []);
      const lessons = raw
        // Drafts are not part of the student's list, so they have no position.
        .filter((l) => l && position.has(String(l.id)))
        .map((l) => {
          const index = position.get(String(l.id))!;
          return {
            id: l.id,
            title: getPresentationLessonTitle(l.title, modIdx + 1, raw.length),
            duration: formatDuration(l.duration),
            isDone: done.has(String(l.id)),
            isUnlocked: index === 0 || done.has(String(allLessons[index - 1].id)),
          };
        });
      return { id: String(mod.id ?? modIdx), title: cleanModuleTitle(mod.title), lessons, doneCount: lessons.filter((l) => l.isDone).length };
    });
  }, [modules, allLessons, completedLessonIds]);

  const activeGroup = groups.find((g) => g.lessons.some((l) => String(l.id) === String(selectedLessonId)))?.id;
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set(activeGroup ? [activeGroup] : []));
  const activeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (activeGroup) setOpenIds((prev) => (prev.has(activeGroup) ? prev : new Set(prev).add(activeGroup)));
  }, [activeGroup]);
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest' });
  }, [selectedLessonId, openIds]);

  const toggle = (id: string) =>
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <div className="flex h-full flex-col bg-slate-50 text-slate-900 dark:bg-slate-900 dark:text-slate-100">
      <div className="flex h-12 shrink-0 items-center justify-between pl-5 pr-2">
        <h2 className="text-sm font-semibold">Course outline</h2>
        {onClose && (
          <button type="button" onClick={onClose} aria-label="Close outline" className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav aria-label="Lessons" className="flex-1 overflow-y-auto overscroll-contain px-2 pb-6">
        {groups.map((group, i) => {
          const isOpen = openIds.has(group.id);
          const allDone = group.lessons.length > 0 && group.doneCount === group.lessons.length;
          return (
            <div key={group.id}>
              <button
                type="button"
                onClick={() => toggle(group.id)}
                aria-expanded={isOpen}
                className="flex w-full cursor-pointer items-start gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-slate-200/60 dark:hover:bg-slate-800/70"
              >
                <span className={`mt-px w-5 shrink-0 text-sm tabular-nums ${allDone ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`}>
                  {allDone ? <Check className="mt-0.5 h-4 w-4" aria-label="Module complete" /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium leading-snug">{group.title}</span>
                  <span className="mt-0.5 block text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {group.doneCount} of {group.lessons.length} done
                  </span>
                </span>
                <ChevronDown className={`mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </button>

              {isOpen && (
                <ul className="mb-2 ml-[22px] border-l border-slate-200 pl-2 dark:border-slate-700">
                  {group.lessons.map((lesson) => {
                    const isActive = String(lesson.id) === String(selectedLessonId);
                    return (
                      <li key={lesson.id}>
                        <button
                          ref={isActive ? activeRef : undefined}
                          type="button"
                          disabled={!lesson.isUnlocked}
                          aria-current={isActive ? 'true' : undefined}
                          title={lesson.isUnlocked ? undefined : 'Complete the previous lesson to open this one'}
                          onClick={() => { onSelectLesson(lesson.id); onClose?.(); }}
                          className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm ${
                            isActive
                              ? 'bg-indigo-100 font-medium text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-200'
                              : lesson.isUnlocked
                                ? 'cursor-pointer text-slate-700 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800/70'
                                : 'cursor-not-allowed text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                            {lesson.isDone ? (
                              <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-label="Done" />
                            ) : !lesson.isUnlocked ? (
                              <Lock className="h-3.5 w-3.5" aria-label="Locked" />
                            ) : (
                              <span className={`h-2 w-2 rounded-full ${isActive ? 'bg-indigo-600 dark:bg-indigo-400' : 'border border-slate-400'}`} />
                            )}
                          </span>
                          <span className="min-w-0 flex-1 leading-snug">{lesson.title}</span>
                          {lesson.duration && <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">{lesson.duration}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );
};
