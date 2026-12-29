/** Courses to lead with, in order. Everything else keeps its catalogue order. */
const POPULAR_SLUGS = [
  'python-through-oops',
  'generative-ai-agentic-ai',
  'java-full-stack-development',
  'react-js-complete-course',
  'data-structures-and-algorithms',
  'data-science',
  'web-development',
  'machine-learning',
  'aws',
  'database-management-system',
  'java-through-oops',
  'cyber-security',
];

const rank = (slug?: string) => {
  const index = POPULAR_SLUGS.indexOf(slug || '');
  return index === -1 ? POPULAR_SLUGS.length : index;
};

export function sortByPopularity<T extends { slug?: string }>(courses: T[]): T[] {
  return [...courses].sort((a, b) => rank(a.slug) - rank(b.slug));
}
