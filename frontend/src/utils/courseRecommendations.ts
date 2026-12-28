// Pattern-based course recommendations (in-house ML, zero cost).
//
// How it works:
// 1. Every course becomes a TF-IDF vector over its real metadata
//    (title, category, tags, skills, short description).
// 2. The student's profile vector is the weighted average of the courses
//    they enrolled in / completed (completed and in-progress courses
//    count more, because they show real interest).
// 3. Candidate courses are ranked by cosine similarity to that profile.
//    Enrolled/completed courses and duplicates are excluded.
// 4. Each recommendation carries a human reason, e.g.
//    "Because you learned Python Basics · shares Python, OOP".
// 5. With no enrolled courses (guest / new student) it falls back to
//    featured + popular + beginner-friendly courses from the same data.
// No mock data, no external API, no cost.

export interface RecommendableCourse {
  id?: string | number;
  slug?: string;
  title?: string;
  category?: string;
  level?: string;
  difficulty?: string;
  tags?: string[];
  skills?: string[];
  shortDescription?: string;
  description?: string;
  featured?: boolean;
  enrollmentCount?: number;
  rating?: number;
  progress?: number;
  status?: string;
  visibility?: string;
}

export interface CourseRecommendation<T extends RecommendableCourse = RecommendableCourse> {
  course: T;
  score: number;
  reason: string;
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'your', 'you', 'learn', 'learning',
  'course', 'courses', 'complete', 'master', 'guide', 'introduction',
  'fundamentals', 'basics', 'basic', 'advanced', 'using', 'use', 'build',
  'building', 'real', 'world', 'online', 'training', 'program', 'bootcamp',
]);

function tokenize(text: unknown): string[] {
  if (typeof text !== 'string') return [];
  return text
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .map((t) => t.replace(/^\.+|\.+$/g, ''))
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

// Weighted tokens: skills/tags/category describe a course best, the long
// description the least.
function courseTokens(course: RecommendableCourse): Map<string, number> {
  const counts = new Map<string, number>();
  const add = (text: string | undefined, weight: number) => {
    if (!text) return;
    for (const token of tokenize(text)) {
      counts.set(token, (counts.get(token) || 0) + weight);
    }
  };
  add(course.title, 3);
  add(course.category, 3);
  for (const tag of stringLabels(course.tags)) add(tag, 4);
  for (const skill of stringLabels(course.skills)) add(skill, 4);
  add(course.shortDescription, 1);
  return counts;
}

function courseKey(course: RecommendableCourse): string {
  return String(course.slug || course.id || course.title || '').trim().toLowerCase();
}

function titleKey(course: RecommendableCourse): string {
  return String(course.title || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

// Real catalog rows can carry non-string tags/skills (objects, numbers,
// nulls from imports). Keep only string labels so ranking never crashes
// the dashboard render.
function stringLabels(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
}

function isPublic(course: RecommendableCourse): boolean {
  // CourseContext normalizes status to 'Published'/'Draft' (capitalised),
  // while raw DB rows use 'published'/'draft'. Compare case-insensitively
  // or every real catalog course is filtered out and no recommendation
  // section ever renders.
  if (course.status && String(course.status).toLowerCase() !== 'published') return false;
  if (course.visibility && String(course.visibility).toLowerCase() !== 'public') return false;
  return Boolean(course.title);
}

function levelOf(course: RecommendableCourse): string {
  return String(course.level || course.difficulty || '').toLowerCase();
}

export function recommendCourses<T extends RecommendableCourse>(
  allCourses: T[],
  enrolledCourses: T[],
  limit = 3,
): CourseRecommendation<T>[] {
  const catalog = (allCourses || []).filter(isPublic);
  if (catalog.length === 0 || limit <= 0) return [];

  const enrolledKeys = new Set<string>();
  const enrolledTitles = new Set<string>();
  for (const course of enrolledCourses || []) {
    enrolledKeys.add(courseKey(course));
    if (course.id !== undefined) enrolledKeys.add(String(course.id).toLowerCase());
    enrolledTitles.add(titleKey(course));
  }

  // Dedupe the catalog itself (same slug/id or same title twice).
  const seen = new Set<string>();
  const candidates = catalog.filter((course) => {
    const key = courseKey(course);
    const title = titleKey(course);
    if (enrolledKeys.has(key) || enrolledTitles.has(title)) return false;
    if (course.id !== undefined && enrolledKeys.has(String(course.id).toLowerCase())) return false;
    if (seen.has(key) || seen.has(`title:${title}`)) return false;
    seen.add(key);
    seen.add(`title:${title}`);
    return true;
  });
  if (candidates.length === 0) return [];

  // IDF over the whole catalog so rare skills (e.g. "kubernetes") weigh
  // more than common words (e.g. "development").
  const tokenMaps = new Map<T, Map<string, number>>();
  const docFreq = new Map<string, number>();
  for (const course of catalog) {
    const tokens = courseTokens(course);
    tokenMaps.set(course, tokens);
    for (const token of tokens.keys()) {
      docFreq.set(token, (docFreq.get(token) || 0) + 1);
    }
  }
  const idf = (token: string) =>
    Math.log(1 + catalog.length / (1 + (docFreq.get(token) || 0)));

  const vectorOf = (course: RecommendableCourse): Map<string, number> => {
    const tokens = tokenMaps.get(course as T) || courseTokens(course);
    const vector = new Map<string, number>();
    for (const [token, count] of tokens) {
      vector.set(token, (1 + Math.log(count)) * idf(token));
    }
    return vector;
  };

  const norm = (vector: Map<string, number>) =>
    Math.sqrt([...vector.values()].reduce((sum, v) => sum + v * v, 0)) || 1;

  const cosine = (a: Map<string, number>, b: Map<string, number>) => {
    let dot = 0;
    const [small, big] = a.size <= b.size ? [a, b] : [b, a];
    for (const [token, value] of small) {
      const other = big.get(token);
      if (other) dot += value * other;
    }
    return dot / (norm(a) * norm(b));
  };

  const enrolled = (enrolledCourses || []).filter((c) => c && c.title);

  // Guest / new student fallback: featured, popular, beginner-friendly.
  if (enrolled.length === 0) {
    const scored = candidates.map((course) => {
      let score = 0;
      if (course.featured) score += 2;
      score += Math.min(2, Math.log1p(course.enrollmentCount || 0) / 3);
      score += Math.min(1, (course.rating || 0) / 5);
      if (levelOf(course).includes('beginner') || levelOf(course).includes('all')) score += 1;
      if (levelOf(course).trim() === 'advanced') score -= 2;
      if (levelOf(course).trim() === 'intermediate') score -= 0.5;
      return { course, score, reason: 'Popular starter course for new students' };
    });
    return scored
      .sort((a, b) => b.score - a.score || String(a.course.title).localeCompare(String(b.course.title)))
      .slice(0, limit);
  }

  // Student profile: completed courses show the strongest interest.
  const profile = new Map<string, number>();
  const enrolledVectors = enrolled.map((course) => {
    const progress = Math.max(0, Math.min(100, Number(course.progress) || 0));
    const weight = progress >= 100 ? 1.5 : 1 + progress / 200;
    const vector = vectorOf(course);
    for (const [token, value] of vector) {
      profile.set(token, (profile.get(token) || 0) + value * weight);
    }
    return { course, vector };
  });

  const completedBeginner = enrolled.some(
    (c) => (Number(c.progress) || 0) >= 100 && levelOf(c).includes('beginner'),
  );

  const sharedLabels = (candidate: T, source: RecommendableCourse): string[] => {
    const sourceLabels = new Map<string, string>();
    for (const label of [...stringLabels(source.tags), ...stringLabels(source.skills)]) {
      sourceLabels.set(label.toLowerCase(), label);
    }
    const shared: string[] = [];
    for (const label of [...stringLabels(candidate.skills), ...stringLabels(candidate.tags)]) {
      const match = sourceLabels.get(label.toLowerCase());
      if (match && !shared.includes(match)) shared.push(match);
      if (shared.length >= 2) break;
    }
    return shared;
  };

  // Correctness audit (28 Dec 2026, real 83-course catalog): pure TF-IDF
  // recommended sideways duplicates first (Python OOPs -> Java OOPs,
  // Java OOPs -> Python OOPs) and random high-overlap courses for GenAI.
  // Ranking now also weighs track continuity, level progression and
  // skill overlap, and penalises sideways/unrelated jumps.
  const CATEGORY_GROUPS: string[][] = [
    ['Programming', 'Tech & Data', 'Frontend Development', 'Backend Development',
     'Full Stack Development', 'Computer Science', 'Databases', 'Programming Fundamentals'],
    ['AI & Emerging Tech', 'Tech & Data', 'Computer Science', 'Programming'],
    ['Cloud & DevOps', 'DevOps & Systems', 'DevOps & Cloud', 'DevOps',
     'Cloud Computing', 'Security & Networking'],
  ];
  const enrolledCategories = new Set(enrolled.map((c) => c.category).filter(Boolean));
  const relatedCategories = new Set<string>([...enrolledCategories] as string[]);
  for (const group of CATEGORY_GROUPS) {
    if (group.some((g) => enrolledCategories.has(g))) {
      for (const g of group) relatedCategories.add(g);
    }
  }
  const GENERIC_TITLE = new Set([
    'through', 'oops', 'complete', 'mastery', 'fundamentals', 'introduction',
    'advanced', 'beginner', 'development', 'engineering', 'applications',
  ]);
  const trackWords = new Set<string>();
  for (const c of enrolled) {
    for (const w of tokenize(c.title || '')) {
      if (!GENERIC_TITLE.has(w)) trackWords.add(w);
    }
    for (const skill of stringLabels(c.skills)) {
      if (!skill.includes(' ') && skill.length >= 3) trackWords.add(skill.toLowerCase());
    }
  }
  const enrolledSkillLabels = new Set(
    enrolled.flatMap((c) => stringLabels(c.skills).map((x) => x.toLowerCase())),
  );
  const enrolledSkillTokens = new Set(
    enrolled.flatMap((c) => stringLabels(c.skills).flatMap((x) => tokenize(x))),
  );
  const maxProgress = Math.max(...enrolled.map((c) => Number(c.progress) || 0));

  const scored = candidates.map((course) => {
    const vector = vectorOf(course);
    let score = cosine(profile, vector);
    const level = levelOf(course).trim();
    // Track / category continuity.
    if (course.category && enrolledCategories.has(course.category)) score += 0.03;
    for (const group of CATEGORY_GROUPS) {
      if (course.category && group.includes(course.category)
        && group.some((g) => enrolledCategories.has(g))) score += 0.02;
    }
    if (course.category && !relatedCategories.has(course.category)) score -= 0.25;
    const titleWords = new Set(tokenize(course.title || ''));
    const sameTrack = [...trackWords].some((w) => titleWords.has(w));
    if (sameTrack) score += 0.22;
    // Exact skill overlap.
    const sharedSkills = stringLabels(course.skills)
      .filter((x) => enrolledSkillLabels.has(x.toLowerCase())).length;
    score += 0.03 * sharedSkills;
    const candidateSkillTokens = new Set(
      stringLabels(course.skills).flatMap((x) => tokenize(x)),
    );
    if (![...candidateSkillTokens].some((w) => enrolledSkillTokens.has(w))) {
      score -= 0.10;
    }
    // Level progression: beginner -> intermediate next, not advanced,
    // and not backwards to beginner while a course is in progress.
    if (completedBeginner && level === 'intermediate') score += 0.09;
    if (completedBeginner && level === 'advanced') score -= 0.12;
    if (maxProgress < 100 && level === 'advanced') score -= 0.22;
    if (maxProgress < 100 && level === 'beginner') score -= 0.30;
    if (maxProgress < 100 && level === 'intermediate') score += 0.05;
    // Sideways duplicate: finished a beginner course, candidate is another
    // beginner course with near-identical skills but a different track
    // (Python OOPs -> Java OOPs). A next step beats a sideways repeat.
    if (completedBeginner && level === 'beginner' && sharedSkills >= 3 && !sameTrack) {
      score -= 0.75;
    }
    if (course.featured) score += 0.01;

    // Reason: the enrolled course this one is most similar to.
    let bestSource = enrolledVectors[0];
    let bestSimilarity = -1;
    for (const entry of enrolledVectors) {
      const similarity = cosine(entry.vector, vector);
      if (similarity > bestSimilarity) {
        bestSimilarity = similarity;
        bestSource = entry;
      }
    }
    const shared = sharedLabels(course, bestSource.course);
    const reason = shared.length > 0
      ? `Because you learned ${bestSource.course.title} · shares ${shared.join(', ')}`
      : `Because you learned ${bestSource.course.title}`;
    return { course, score, reason };
  });

  return scored
    .sort((a, b) => b.score - a.score || String(a.course.title).localeCompare(String(b.course.title)))
    .slice(0, limit);
}
