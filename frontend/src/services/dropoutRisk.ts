// Dropout-risk assessment for the admin Enrollments view.
//
// Pure and honest by design: it only uses real enrollment / quiz-attempt
// fields. There is no course deadline or expected-pace field in Firestore,
// so "pace" here is simply days since enrollment versus progress, and the
// reason strings say so. Missing progress is treated as unknown, never 0%.
// Nothing here writes to Firestore.

export type DropoutRiskLevel = 'high' | 'medium' | 'low' | 'insufficient';

export interface DropoutRiskEnrollment {
  user_id?: string;
  user_email?: string;
  course_id?: string;
  course_slug?: string;
  status?: string;
  progress?: number | string | null;
  progressPercentage?: number | string | null;
  progress_percentage?: number | string | null;
  completed?: boolean;
  enrolled_at?: unknown;
  enrolledAt?: unknown;
  created_at?: unknown;
  progress_updated_at?: unknown;
  updated_at?: unknown;
  [key: string]: unknown;
}

export interface DropoutRiskQuizAttempt {
  uid?: string;
  user_id?: string;
  email?: string;
  courseSlug?: string;
  course_slug?: string;
  score?: number | string | null;
  total?: number | string | null;
  createdAt?: unknown;
  created_at?: unknown;
  [key: string]: unknown;
}

export interface DropoutRiskResult {
  level: DropoutRiskLevel;
  reasons: string[];
  suggestedAction: string;
  /** Epoch ms of last known activity (progress update or quiz), or null. */
  lastActiveAt: number | null;
  daysInactive: number | null;
  daysSinceEnrolled: number | null;
  /** Mean quiz percentage across matched valid attempts, or null. */
  quizAvg: number | null;
  quizCount: number;
  /** Known progress 0-100, or null when the record has no progress field. */
  progress: number | null;
  /** True for completed / cancelled enrollments (excluded from risk). */
  excluded: boolean;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Parse ISO strings, epoch numbers, Dates and Firestore Timestamp-likes. */
export function parseTimestampMs(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) {
    const t = value.getTime();
    return Number.isNaN(t) ? null : t;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0) return null;
    // Epoch seconds (~1.7e9) vs milliseconds (~1.7e12).
    return value < 1e11 ? value * 1000 : value;
  }
  if (typeof value === 'string') {
    const t = Date.parse(value);
    return Number.isNaN(t) ? null : t;
  }
  if (typeof value === 'object') {
    const v = value as Record<string, unknown>;
    if (typeof v.toMillis === 'function') {
      const t = (v.toMillis as () => unknown)();
      return typeof t === 'number' && Number.isFinite(t) ? t : null;
    }
    if (typeof v.toDate === 'function') {
      const d = (v.toDate as () => unknown)();
      return d instanceof Date && !Number.isNaN(d.getTime()) ? d.getTime() : null;
    }
    const seconds = v.seconds ?? v._seconds;
    if (typeof seconds === 'number' && Number.isFinite(seconds)) {
      const nanos = v.nanoseconds ?? v._nanoseconds;
      const extraMs = typeof nanos === 'number' && Number.isFinite(nanos) ? nanos / 1e6 : 0;
      return seconds * 1000 + extraMs;
    }
  }
  return null;
}

function knownProgress(enrollment: DropoutRiskEnrollment): number | null {
  for (const raw of [enrollment.progress, enrollment.progressPercentage, enrollment.progress_percentage]) {
    if (raw === null || raw === undefined || raw === '') continue;
    const n = Number(raw);
    if (Number.isFinite(n)) return Math.min(100, Math.max(0, n));
  }
  return null;
}

function daysBetween(fromMs: number, nowMs: number): number {
  return Math.max(0, Math.floor((nowMs - fromMs) / DAY_MS));
}

function matchedAttempts(
  enrollment: DropoutRiskEnrollment,
  quizAttempts: DropoutRiskQuizAttempt[],
): { percents: number[]; lastQuizAt: number | null } {
  const percents: number[] = [];
  let lastQuizAt: number | null = null;
  const courseKeys = [enrollment.course_slug, enrollment.course_id].filter(Boolean) as string[];

  for (const attempt of quizAttempts || []) {
    const attemptUser = attempt.user_id || attempt.uid;
    const sameUser = enrollment.user_id && attemptUser
      ? attemptUser === enrollment.user_id
      : Boolean(
          enrollment.user_email && attempt.email &&
          String(attempt.email).toLowerCase() === String(enrollment.user_email).toLowerCase(),
        );
    if (!sameUser) continue;

    const attemptCourse = attempt.courseSlug || attempt.course_slug;
    if (courseKeys.length > 0) {
      // Cannot attribute an attempt with no course to this enrollment.
      if (!attemptCourse || !courseKeys.includes(attemptCourse)) continue;
    }

    const total = Number(attempt.total);
    const score = Number(attempt.score);
    if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(score)) continue;
    percents.push(Math.min(100, Math.max(0, (score / total) * 100)));

    const at = parseTimestampMs(attempt.createdAt ?? attempt.created_at);
    if (at !== null && (lastQuizAt === null || at > lastQuizAt)) lastQuizAt = at;
  }
  return { percents, lastQuizAt };
}

export function assessDropoutRisk(
  enrollment: DropoutRiskEnrollment,
  quizAttempts: DropoutRiskQuizAttempt[] = [],
  nowMs: number = Date.now(),
): DropoutRiskResult {
  const progress = knownProgress(enrollment);
  const status = String(enrollment.status || '').trim().toLowerCase();
  const { percents, lastQuizAt } = matchedAttempts(enrollment, quizAttempts);
  const quizCount = percents.length;
  const quizAvg = quizCount > 0
    ? Math.round(percents.reduce((sum, p) => sum + p, 0) / quizCount)
    : null;

  const enrolledAt = parseTimestampMs(
    enrollment.enrolled_at ?? enrollment.enrolledAt ?? enrollment.created_at,
  );
  const activityCandidates = [
    parseTimestampMs(enrollment.progress_updated_at),
    parseTimestampMs(enrollment.updated_at),
    lastQuizAt,
  ].filter((t): t is number => t !== null);
  const lastActiveAt = activityCandidates.length > 0 ? Math.max(...activityCandidates) : enrolledAt;

  const daysSinceEnrolled = enrolledAt !== null ? daysBetween(enrolledAt, nowMs) : null;
  const daysInactive = lastActiveAt !== null ? daysBetween(lastActiveAt, nowMs) : null;

  const base = { lastActiveAt, daysInactive, daysSinceEnrolled, quizAvg, quizCount, progress };

  const isCompleted = enrollment.completed === true || status === 'completed' || status === 'complete'
    || (progress !== null && progress >= 100);
  if (isCompleted) {
    return {
      ...base, level: 'low', excluded: true,
      reasons: ['Course completed'],
      suggestedAction: 'No action needed — course completed.',
    };
  }
  if (status === 'cancelled' || status === 'canceled') {
    return {
      ...base, level: 'low', excluded: true,
      reasons: ['Enrollment cancelled'],
      suggestedAction: 'No action needed — enrollment cancelled.',
    };
  }

  const reasons: string[] = [];
  let severity = 0; // 0 low, 1 medium, 2 high
  const flag = (level: 1 | 2, reason: string) => {
    severity = Math.max(severity, level);
    reasons.push(reason);
  };

  // Grace period: a brand-new enrollment is never flagged for inactivity.
  const inGrace = daysSinceEnrolled !== null && daysSinceEnrolled < 3;
  const neverStarted = progress === 0 && quizCount === 0;

  if (!inGrace && neverStarted && daysSinceEnrolled !== null && daysSinceEnrolled >= 7) {
    flag(2, `Never started: enrolled ${daysSinceEnrolled} days ago, still 0% progress`);
  }
  if (!inGrace && daysInactive !== null && daysInactive >= 14) {
    flag(2, `Inactive for ${daysInactive} days${progress !== null ? ` at ${Math.round(progress)}% progress` : ''}`);
  } else if (!inGrace && daysInactive !== null && daysInactive >= 7) {
    flag(1, `Inactive for ${daysInactive} days`);
  }

  // Pace is days since enrollment vs progress only — no deadline is stored.
  if (progress !== null && daysSinceEnrolled !== null) {
    if (daysSinceEnrolled >= 30 && progress < 25) {
      flag(1, `Slow pace: ${daysSinceEnrolled} days since enrollment, ${Math.round(progress)}% progress (no course deadline set)`);
    } else if (daysSinceEnrolled >= 14 && progress < 10) {
      flag(1, `Slow pace: ${daysSinceEnrolled} days since enrollment, ${Math.round(progress)}% progress (no course deadline set)`);
    }
  }

  // Quiz signal needs at least 2 matched attempts to count.
  if (quizAvg !== null && quizCount >= 2) {
    if (quizAvg < 40 && daysInactive !== null && daysInactive >= 7 && !inGrace) {
      flag(2, `Low quiz average ${quizAvg}% over ${quizCount} attempts and inactive ${daysInactive} days`);
    } else if (quizAvg >= 40 && quizAvg < 60) {
      flag(1, `Quiz average ${quizAvg}% over ${quizCount} attempts`);
    } else if (quizAvg < 40) {
      flag(1, `Low quiz average ${quizAvg}% over ${quizCount} attempts`);
    }
  }

  if (severity === 0) {
    const hasUsableData = enrolledAt !== null || lastActiveAt !== null || quizCount >= 2;
    if (!hasUsableData) {
      return {
        ...base, level: 'insufficient', excluded: false,
        reasons: ['Not enough activity data to judge risk'],
        suggestedAction: 'Verify the enrollment record before judging risk.',
      };
    }
    return {
      ...base, level: 'low', excluded: false,
      reasons: [inGrace
        ? 'Recently enrolled (grace period)'
        : daysInactive !== null
          ? `Active within the last ${Math.max(daysInactive, 0)} day${daysInactive === 1 ? '' : 's'}`
          : 'No risk signals in available data'],
      suggestedAction: 'No action needed — keep monitoring.',
    };
  }

  const level: DropoutRiskLevel = severity === 2 ? 'high' : 'medium';
  let suggestedAction = 'Send a check-in message and agree a small next goal.';
  if (level === 'high') {
    suggestedAction = neverStarted && daysSinceEnrolled !== null && daysSinceEnrolled >= 7
      ? 'Contact the student today — help them start the first lesson.'
      : quizAvg !== null && quizCount >= 2 && quizAvg < 40
        ? 'Contact the student today — offer mentor support or a revision session.'
        : 'Contact the student today — check blockers and agree a restart date.';
  }
  return { ...base, level, excluded: false, reasons, suggestedAction };
}

export default assessDropoutRisk;
