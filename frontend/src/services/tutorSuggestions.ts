/**
 * What the AI tutor should offer on each page. Pure functions, so the launcher,
 * the chat and the tests all share one source.
 */
export type TutorMode = 'tutor' | 'explain_simple' | 'debug' | 'quiz' | 'interview';

export interface TutorSuggestion {
  label: string;
  prompt: string;
  mode?: TutorMode;
}

export interface TutorPageContext {
  /** Same key = same kind of page; used to show the hint only once per kind. */
  key: string;
  /** Short name of what the tutor is looking at. */
  label: string;
  suggestions: TutorSuggestion[];
}

const ask = (label: string, prompt = label, mode?: TutorMode): TutorSuggestion => ({ label, prompt, mode });

const SLUG_WORDS: Record<string, string> = {
  ai: 'AI', ml: 'ML', aws: 'AWS', sql: 'SQL', ui: 'UI', ux: 'UX', iot: 'IoT', sap: 'SAP', vlsi: 'VLSI',
  ccna: 'CCNA', ar: 'AR', vr: 'VR', github: 'GitHub', javascript: 'JavaScript', typescript: 'TypeScript',
  nodejs: 'Node.js', nextjs: 'Next.js', oops: 'OOPs', devops: 'DevOps', and: 'and', through: 'through', to: 'to',
};

/** "java-through-oops" -> "Java through OOPs" */
export function titleFromSlug(slug: string): string {
  let clean = slug;
  try { clean = decodeURIComponent(slug); } catch { /* keep the raw slug */ }
  return clean
    .split('-')
    .filter(Boolean)
    .map((w) => SLUG_WORDS[w.toLowerCase()] || w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/** Pages where the floating tutor would get in the way or duplicate another assistant. */
export function isTutorHidden(pathname: string): boolean {
  const p = pathname.toLowerCase();
  return (
    /^\/(admin|auth|login|signup|register|unauthorized|portfolio)(\/|$)/.test(p) ||
    p.includes('ai-interviewer') ||
    p.startsWith('/dashboard/practice-lab') ||
    p.startsWith('/quantum-lab/ai-assistant') ||
    p.startsWith('/quantum-lab/3d')
  );
}

export function getPageTutorContext(pathname: string): TutorPageContext {
  const p = pathname.toLowerCase().replace(/\/+$/, '') || '/';

  const course = p.match(/^\/(?:dashboard\/)?courses?\/([^/]+)$/);
  if (course) {
    const title = titleFromSlug(course[1]);
    return {
      key: `course:${course[1]}`,
      label: title,
      suggestions: [
        ask(`What will I learn in ${title}?`),
        ask('What should I know before I start?', `What should I know before I start ${title}?`),
        ask('Explain the first topic simply', `Explain the first topic of ${title} in simple words.`, 'explain_simple'),
        ask('Common interview questions', `Common interview questions on ${title}`, 'interview'),
      ],
    };
  }
  if (p === '/courses' || p === '/dashboard/courses') {
    return {
      key: 'courses',
      label: 'Courses',
      suggestions: [
        ask('Which course is best for a beginner?', 'I am a beginner in programming. Which course should I start with?'),
        ask('Python or Java first?', 'Should I learn Python or Java first?'),
        ask('Path to a web developer job', 'What should I learn, in order, to become a web developer?'),
        ask('Path to cloud and DevOps', 'What should I learn, in order, for a cloud and DevOps job?'),
      ],
    };
  }
  if (/^\/(careers?|internships?)(\/|$)/.test(p)) {
    return {
      key: 'careers',
      label: 'Internships',
      suggestions: [
        ask('Prepare me for an interview', 'Ask me common internship interview questions.', 'interview'),
        ask('What projects should I build?', 'What projects should I build before applying for a developer internship?'),
        ask('Practise Python questions', 'Quiz me on Python basics for an internship interview.', 'quiz'),
        ask('Practise SQL questions', 'Quiz me on SQL basics for an internship interview.', 'quiz'),
      ],
    };
  }
  if (p.startsWith('/quantum-lab/electronics')) {
    return {
      key: 'electronics',
      label: 'Electronics lab',
      suggestions: [
        ask("Explain Ohm's law", "Explain Ohm's law with a small example.", 'explain_simple'),
        ask('How do logic gates work?', 'How do logic gates work?'),
        ask('What is a PCB?', 'What is a PCB and how is it made?'),
        ask('Quiz me on circuits', 'Quiz me on basic electronic circuits.', 'quiz'),
      ],
    };
  }
  if (p.startsWith('/quantum-lab')) {
    return {
      key: 'quantum',
      label: 'Quantum lab',
      suggestions: [
        ask('What is a qubit?', 'What is a qubit?', 'explain_simple'),
        ask('Explain superposition', 'Explain superposition with a simple example.', 'explain_simple'),
        ask('What does a Hadamard gate do?'),
        ask('Quiz me on quantum basics', 'Quiz me on quantum computing basics.', 'quiz'),
      ],
    };
  }
  if (p.startsWith('/dashboard')) {
    return {
      key: 'dashboard',
      label: 'Your dashboard',
      suggestions: [
        ask('Make me a 7-day study plan', 'Make me a simple 7-day study plan for my course.'),
        ask('Quiz me on what I learned', 'Quiz me with 3 questions on my current course.', 'quiz'),
        ask('Help me revise a weak topic', 'Help me revise a topic I am weak in. Ask me which one first.'),
        ask('Suggest a project to build', 'Suggest a small project I can build to practise.'),
      ],
    };
  }
  return {
    key: 'home',
    label: 'KaizenQ',
    suggestions: [
      ask('Which course should I start with?', 'I am a beginner in programming. Which course should I start with?'),
      ask('Explain what an API is', 'What is an API? Explain with a simple example.', 'explain_simple'),
      ask('What is generative AI?', 'What is generative AI?', 'explain_simple'),
      ask('Quiz me on Python', 'Quiz me on Python basics.', 'quiz'),
    ],
  };
}

const GENERIC_HEADING =
  /^(overview|introduction|summary|conclusion|learning objectives?|objectives|examples?|practice.*|exercises?|quiz.*|key (points|takeaways)|resources|references|complete notes|notes|tags|common mistakes.*|interview.*|next steps?|mini project.*|module \d+.*)$/i;

/** Real topic headings of a lesson, in order, without code, numbering or generic section names. */
export function lessonTopics(content: string, max = 2): string[] {
  const seen = new Set<string>();
  for (const line of content.replace(/```[\s\S]*?(```|$)/g, '').split('\n')) {
    const match = line.match(/^#{2,3}\s+(.+)$/);
    if (!match) continue;
    const text = match[1]
      .replace(/[*_`#]/g, '')
      .replace(/^[^A-Za-z0-9]+/, '')
      .replace(/^\d+(\.\d+)*[.)]?\s*/, '')
      .replace(/^(example|topic|step \d+)\s*:\s*/i, '')
      .trim();
    if (text.length < 3 || text.length > 48 || GENERIC_HEADING.test(text)) continue;
    seen.add(text);
    if (seen.size >= max) break;
  }
  return [...seen];
}

export function getLessonTutorContext(lesson: {
  lessonTitle: string;
  courseTitle: string;
  content?: string;
  isCompleted?: boolean;
}): TutorPageContext {
  const content = lesson.content || '';
  const topic = `"${lesson.lessonTitle}" in ${lesson.courseTitle}`;
  const topics = lessonTopics(content);
  const quiz = ask('Quiz me on this lesson', `Quiz me with 3 questions on ${topic}.`, 'quiz');
  const suggestions = lesson.isCompleted
    ? [quiz, ask('Interview questions on this', `Interview questions on ${topic}`, 'interview')]
    : [ask('Summarise this lesson', `Summarise the key ideas of ${topic}.`)];
  for (const t of topics) {
    // Headings that are already questions read better as they are.
    suggestions.push(t.endsWith('?') ? ask(t, t, 'explain_simple') : ask(`Explain ${t}`, `Explain ${t} with a simple example.`, 'explain_simple'));
  }
  if (/```(?!mermaid|text|tags)/.test(content)) {
    suggestions.push(ask('Walk me through the code', `Walk me through the code in ${topic}, line by line.`, 'debug'));
  }
  if (!lesson.isCompleted) suggestions.push(quiz);
  return { key: `lesson:${lesson.lessonTitle}`, label: lesson.lessonTitle, suggestions: suggestions.slice(0, 5) };
}
