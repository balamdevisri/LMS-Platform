/**
 * How course content is packed for Cloud Firestore.
 *
 * Firestore allows at most 1 MiB in one document and some courses are larger.
 * - Text that a lesson repeats in several fields is written once.
 * - A course that is still too large is split: the main document keeps the
 *   outline, and `courses/<id>__part1`, `__part2`, … keep the full lessons.
 *
 * Nothing here talks to Firebase, so it can be tested on its own.
 */

/** Below the 1,048,576 byte limit, with room for the course fields and Firestore's own overhead. */
export const MAX_MODULE_BYTES = 850_000;

const REPEATED_FIELDS = ['readingContent', 'notes', 'conceptTheory'] as const;

const byteSize = (value: unknown): number => new TextEncoder().encode(JSON.stringify(value) ?? '').length;
const lessonsOf = (mod: any): any[] => (Array.isArray(mod?.lessons) ? mod.lessons : []);

/** Write repeated lesson text once. JSON round trip also drops `undefined`, which Firestore refuses. */
export function packModules(modules: any[]): any[] {
  return JSON.parse(JSON.stringify(modules ?? [])).map((mod: any) => {
    if (!Array.isArray(mod?.lessons)) return mod;
    return {
      ...mod,
      lessons: mod.lessons.map((lesson: any) => {
        const text = lesson?.content;
        if (typeof text !== 'string' || !text) return lesson;
        const repeated = REPEATED_FIELDS.filter((field) => lesson[field] === text);
        if (!repeated.length) return lesson;
        const packed = { ...lesson, same_as_content: repeated };
        for (const field of repeated) delete packed[field];
        return packed;
      }),
    };
  });
}

/** Undo `packModules`. Modules that were never packed come back unchanged. */
export function unpackModules(modules: any[]): any[] {
  return (modules ?? []).map((mod: any) => {
    if (!Array.isArray(mod?.lessons)) return mod;
    return {
      ...mod,
      lessons: mod.lessons.map((lesson: any) => {
        if (!Array.isArray(lesson?.same_as_content)) return lesson;
        const { same_as_content: repeated, ...rest } = lesson;
        for (const field of repeated) rest[field] = rest.content;
        return rest;
      }),
    };
  });
}

/** Group modules, in order, into parts that each fit in one document. */
export function splitModules(modules: any[], maxBytes = MAX_MODULE_BYTES): any[][] {
  const parts: any[][] = [];
  let current: any[] = [];
  let size = 0;
  for (const mod of modules) {
    const bytes = byteSize(mod);
    if (bytes > maxBytes) throw new Error(`Module "${mod?.title ?? ''}" is too large to store (${bytes} bytes).`);
    if (current.length && size + bytes > maxBytes) {
      parts.push(current);
      current = [];
      size = 0;
    }
    current.push(mod);
    size += bytes;
  }
  if (current.length || !parts.length) parts.push(current);
  return parts;
}

const smallFields = (item: any): any =>
  Object.fromEntries(Object.entries(item ?? {}).filter(([, value]) => byteSize(value) <= 600));

/** Module and lesson titles, ids and other small fields, without lesson text, topics or quizzes. */
export function outlineModules(modules: any[]): any[] {
  return modules.map(({ lessons, ...mod }: any) => ({
    ...smallFields(mod),
    lessons: (Array.isArray(lessons) ? lessons : []).map(smallFields),
  }));
}

export const partDocId = (courseId: string, index: number): string => `${courseId}__part${index + 1}`;

/** More modules, lessons and lesson text score higher; an empty course scores 0. */
export function courseRichness(course: any): number {
  const modules = Array.isArray(course?.modules) ? course.modules : [];
  let score = modules.length * 1000;
  for (const mod of modules) {
    for (const lesson of lessonsOf(mod)) {
      score += 10000 + String(lesson?.content || lesson?.readingContent || '').length;
    }
  }
  return score;
}

const contentVersion = (course: any): number => Number(course?.contentVersion ?? course?.content_version) || 0;

/**
 * Positive when `a` holds the better content.
 *
 * A higher content version wins, so a rewritten lesson is not hidden by an
 * older copy that only happens to be longer. A course without lesson text
 * never wins. Within one version the fuller copy wins, as before.
 */
export function compareCourseContent(a: any, b: any): number {
  const richA = courseRichness(a);
  const richB = courseRichness(b);
  if (!richA || !richB) return richA - richB;
  if (a?.content_incomplete !== b?.content_incomplete) return a?.content_incomplete ? -1 : 1;
  return contentVersion(a) - contentVersion(b) || richA - richB;
}
