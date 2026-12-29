import { courseService, clampProgressPercent } from '@/services/courseService';

export interface CourseResume {
  /** 0-100 */
  progress: number;
  moduleNumber: number;
  lastTopic: string;
  /** Milliseconds, 0 when the course has not been opened on this device. */
  lastOpened: number;
}

/**
 * Where a learner stopped in a course. The highest trustworthy progress wins:
 * a 0% checkpoint must not hide 50% saved on the server, and stale unit ids
 * must not push the bar past 100%.
 */
export function getCourseResume(course: any, userId: string): CourseResume {
  const checkpoint = courseService.getCourseCheckpoint(course.id, userId);
  let progress = Math.max(
    clampProgressPercent(checkpoint?.progressPercent),
    clampProgressPercent(course.progress)
  );

  try {
    const saved =
      localStorage.getItem(`shaivika_completed_${userId}_${course.id}`) ||
      localStorage.getItem(`shaivika_completed_${course.id}`);
    if (saved) {
      const unitIds = new Set<string>();
      (course.modules || []).forEach((m: any) => {
        (m.lessons || []).forEach((l: any) => unitIds.add(String(l.id)));
        (m.topics || []).forEach((t: any) => {
          (t.learningUnits || t.units || t.lessons || []).forEach((u: any) => unitIds.add(String(u.id)));
        });
      });
      const done = [...new Set((JSON.parse(saved) as unknown[]).map(String))].filter((id) => unitIds.has(id));
      if (unitIds.size > 0) {
        progress = Math.max(progress, clampProgressPercent((done.length / unitIds.size) * 100));
      }
    }
  } catch {
    // Unreadable local progress: keep the server or checkpoint value.
  }

  return {
    progress,
    moduleNumber: checkpoint ? checkpoint.lastModuleIdx + 1 : 1,
    lastTopic: checkpoint?.lastSubtopicTitle || 'Module overview',
    lastOpened: Date.parse(checkpoint?.lastUpdated || '') || 0,
  };
}
