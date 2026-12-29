/** Plain calculations behind the admin's student activity view. No database access here. */

export type ActivityType =
  | 'lesson_opened'
  | 'lesson_completed'
  | 'quiz'
  | 'assignment'
  | 'code_run'
  | 'code_submit'
  | 'ai_chat';

export interface ActivityEvent {
  type: ActivityType;
  /** Identifies the thing acted on, so repeats are counted together. */
  ref: string;
  title: string;
  course?: string;
  /** Latest outcome, for example "3/3 tests passed". */
  result?: string;
}

export interface ActivityEntry extends ActivityEvent {
  count: number;
  lastAt: string;
}

export interface ActivityDay {
  userId: string;
  name: string;
  email: string;
  date: string;
  studySeconds: number;
  courses: { title: string; seconds: number }[];
  entries: ActivityEntry[];
}

export function parseActivityDay(data: any): ActivityDay {
  const entries: ActivityEntry[] = Object.values((data?.events || {}) as Record<string, any>)
    .map((e) => ({
      type: e.type,
      ref: String(e.ref || ''),
      title: String(e.title || ''),
      course: e.course,
      result: e.result,
      count: Number(e.count) || 1,
      lastAt: String(e.last_at || ''),
    }))
    .sort((a, b) => b.lastAt.localeCompare(a.lastAt));
  return {
    userId: String(data?.user_id || ''),
    name: String(data?.name || ''),
    email: String(data?.email || ''),
    date: String(data?.date || ''),
    studySeconds: Number(data?.study_seconds) || 0,
    courses: Object.values((data?.courses || {}) as Record<string, any>).map((c) => ({
      title: String(c.title || ''),
      seconds: Number(c.seconds) || 0,
    })),
    entries,
  };
}

export interface ActivitySummary {
  studySeconds: number;
  activeDays: number;
  lessonsCompleted: number;
  codeRuns: number;
  aiChats: number;
  /** One row per practice problem and language, newest result first. */
  problems: { title: string; tries: number; result: string; lastAt: string }[];
}

export function summariseActivity(days: ActivityDay[]): ActivitySummary {
  const summary: ActivitySummary = {
    studySeconds: 0, activeDays: days.length, lessonsCompleted: 0, codeRuns: 0, aiChats: 0, problems: [],
  };
  const lessons = new Set<string>();
  const problems = new Map<string, ActivitySummary['problems'][number]>();
  for (const day of days) {
    summary.studySeconds += day.studySeconds;
    for (const e of day.entries) {
      if (e.type === 'lesson_completed') lessons.add(e.ref);
      if (e.type === 'code_run') summary.codeRuns += e.count;
      if (e.type === 'ai_chat') summary.aiChats += e.count;
      if (e.type === 'code_submit') {
        const row = problems.get(e.ref) || { title: e.title, tries: 0, result: '', lastAt: '' };
        row.tries += e.count;
        if (e.lastAt >= row.lastAt) {
          row.lastAt = e.lastAt;
          row.result = e.result || '';
        }
        problems.set(e.ref, row);
      }
    }
  }
  summary.lessonsCompleted = lessons.size;
  summary.problems = [...problems.values()].sort((a, b) => b.lastAt.localeCompare(a.lastAt));
  return summary;
}

const LABELS: Record<ActivityType, string> = {
  lesson_opened: 'Opened lesson',
  lesson_completed: 'Completed lesson',
  quiz: 'Took quiz',
  assignment: 'Assignment',
  code_run: 'Ran code',
  code_submit: 'Submitted solution',
  ai_chat: 'Asked the AI tutor',
};

export const activityLabel = (type: ActivityType): string => LABELS[type] || 'Activity';

export function formatStudyTime(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (seconds > 0 && minutes === 0) return 'under 1 min';
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export interface CourseProgress {
  key: string;
  title: string;
  percent: number;
  completed: number;
  total: number;
  lastOpened: string;
}

export const toText = (value: any): string => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (typeof value.toDate === 'function') return value.toDate().toISOString();
  return '';
};

const readableSlug = (slug: string) => slug.replace(/[-_]+/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** Joins enrolments with saved progress, one row per course. */
export function mergeCourses(
  enrollments: any[],
  progress: any[],
  slugOf: (id: string) => string
): CourseProgress[] {
  const rows = new Map<string, CourseProgress>();
  const rowFor = (id: string): CourseProgress => {
    const key = slugOf(id);
    let row = rows.get(key);
    if (!row) {
      row = { key, title: readableSlug(key), percent: 0, completed: 0, total: 0, lastOpened: '' };
      rows.set(key, row);
    }
    return row;
  };
  for (const e of enrollments) {
    const id = String(e.course_slug || e.course_id || e.courseId || '');
    if (!id) continue;
    const row = rowFor(id);
    row.title = e.course_title || e.courseTitle || row.title;
    row.percent = Math.max(row.percent, Number(e.progressPercentage ?? e.progress) || 0);
  }
  for (const p of progress) {
    const id = String(p.course_slug || p.course_id || '');
    if (!id) continue;
    const row = rowFor(id);
    row.percent = Math.max(row.percent, Number(p.progress ?? p.progressPercentage) || 0);
    const done = Array.isArray(p.completed_lessons) ? p.completed_lessons.length : 0;
    if (done >= row.completed) {
      row.completed = done;
      row.total = Number(p.total_lessons) || row.total;
    }
    const opened = toText(p.last_accessed);
    if (opened > row.lastOpened) row.lastOpened = opened;
  }
  return [...rows.values()].sort((a, b) => b.lastOpened.localeCompare(a.lastOpened) || b.percent - a.percent);
}
