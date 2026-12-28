/**
 * Assessment / quiz question generation from real lesson content.
 *
 * Every course lesson must show a meaningful topic assessment. Bundled
 * course JSON historically had questions only on the first lesson of a
 * module (practice/quiz lessons had none) and some template questions
 * ("core part of ...", "{course}" placeholders). This module cleans those
 * out and generates content-based questions from the lesson's own core
 * concepts (### Term + definition, **Term** — definition, section
 * headings), using other concepts from the same module as distractors.
 * Deterministic: same lesson always yields the same questions/order.
 */

import { normalizeDifficulty, type QuizLevel } from './adaptiveQuiz';

export interface AssessmentQuestion {
  id: string;
  question: string;
  questionText: string;
  options: string[];
  correctAnswer: number;
  correctAnswerIndex: number;
  marks: number;
  explanation: string;
  /** Adaptive-quiz difficulty; missing/invalid values are treated as medium. */
  difficulty?: QuizLevel;
}

interface Concept { term: string; definition: string; }

const GENERIC_PATTERNS = [
  /core part of/i,
  /memorising syntax alone/i,
  /needs no separate understanding/i,
  /not used in real projects or interviews/i,
  /only decorative/i,
  /only for printing output/i,
  /\{course\}/i,
  /errors should be ignored/i,
  /has no real-world use/i,
];

const SKIP_HEADINGS = /^(overview|introduction|learning objectives?|core concepts?|real-world example|real-world connection|how professionals think|common mistakes?|key takeaways?|summary|practice|exercises?|quiz|assessment|references?|conclusion|next steps?|why this lesson matters|what you will learn|prerequisites?|your task|step-by-step guide|interview.*|practice task|lab.*|checklist|assignment.*|project work|hands-on.*|try it.*|activity|what to do|instructions?|deliverables?|rubric|resources?)$/i;

function clean(text: string): string {
  return String(text || '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[`*_>#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function hashCode(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Extract term/definition concepts from lesson markdown content. */
export function extractConcepts(content: string): Concept[] {
  const text = String(content || '');
  const concepts: Concept[] = [];
  const seen = new Set<string>();
  const add = (termRaw: string, defRaw: string) => {
    const term = clean(termRaw).replace(/^\d+(\.\d+)*\.?\s*/, '').replace(/[:\-–—]+$/, '').trim();
    let definition = clean(defRaw);
    // Keep the first full sentence (or two short ones) as the definition.
    const sentences = definition.match(/[^.!?]+[.!?]+/g);
    if (sentences && definition.length > 220) definition = sentences.slice(0, 2).join(' ').trim();
    if (term.length < 2 || term.length > 70) return;
    if (definition.length < 12 || definition.length > 320) return;
    if (/^\d+[.)]\s/.test(definition) || /^(be ready|re-read|list |write |create |build |complete |submit |describe this practice)/i.test(definition)) return;
    if (SKIP_HEADINGS.test(term)) return;
    const key = term.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    concepts.push({ term, definition });
  };

  // ### Term \n definition paragraph
  const headingRe = /^#{2,4}\s+(.+)$/gm;
  const headings: { title: string; start: number; end: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = headingRe.exec(text)) !== null) {
    headings.push({ title: m[1], start: m.index, end: m.index + m[0].length });
  }
  headings.forEach((h, i) => {
    const bodyEnd = i + 1 < headings.length ? headings[i + 1].start : text.length;
    const body = text.slice(h.end, bodyEnd);
    const firstPara = body.split(/\n\s*\n/).map((p) => p.trim()).find((p) => p && !p.startsWith('-') && !p.startsWith('!['));
    if (firstPara) add(h.title, firstPara);
  });

  // - **Term** — definition  (Key Takeaways style)
  const boldRe = /\*\*([^*]{2,70})\*\*\s*[—\-–:]\s*([^\n]{12,320})/g;
  while ((m = boldRe.exec(text)) !== null) add(m[1], m[2]);

  return concepts;
}

function isUsableExisting(q: any): boolean {
  const text = String(q?.questionText || q?.question || '');
  const options = Array.isArray(q?.options) ? q.options.map(String) : [];
  if (!text || options.length < 3) return false;
  const blob = `${text} ${options.join(' ')}`;
  if (GENERIC_PATTERNS.some((re) => re.test(blob))) return false;
  const idx = typeof q.correctAnswerIndex === 'number' ? q.correctAnswerIndex
    : typeof q.correctAnswer === 'number' ? q.correctAnswer : -1;
  return idx >= 0 && idx < options.length;
}

function makeQuestion(
  id: string, question: string, correct: string, distractors: string[], explanation: string,
  difficulty: QuizLevel = 'medium',
): AssessmentQuestion | null {
  const opts = [correct, ...distractors.filter((d) => d && d !== correct)];
  const unique = [...new Set(opts.map((o) => o.trim()))].filter(Boolean);
  if (unique.length < 3) return null;
  const options = unique.slice(0, 4);
  // Deterministic placement of the correct answer.
  const pos = hashCode(id + question) % options.length;
  const rest = options.slice(1);
  const arranged = [...rest.slice(0, pos), options[0], ...rest.slice(pos)];
  return {
    id,
    question,
    questionText: question,
    options: arranged,
    correctAnswer: pos,
    correctAnswerIndex: pos,
    marks: 5,
    explanation,
    difficulty,
  };
}

/**
 * Guarantee at least `min` meaningful questions for a lesson: keep usable
 * authored questions, drop generic/template ones, generate the rest from
 * the lesson + module concept pool.
 */
export function ensureLessonQuizQuestions(opts: {
  existing?: any[];
  content?: string;
  moduleTitle?: string;
  lessonTitle?: string;
  lessonId?: string;
  poolConcepts?: Concept[];
  min?: number;
}): AssessmentQuestion[] {
  const min = opts.min ?? 5;
  const moduleTitle = clean(opts.moduleTitle || '').replace(/^Module\s+\d+\s*[:\-–]\s*/i, '') || 'this topic';
  const kept: AssessmentQuestion[] = (opts.existing || [])
    .filter(isUsableExisting)
    .map((q: any, i: number) => {
      const text = String(q.questionText || q.question);
      const idx = typeof q.correctAnswerIndex === 'number' ? q.correctAnswerIndex : q.correctAnswer;
      return {
        id: String(q.id || `q-${i + 1}`),
        question: text,
        questionText: text,
        options: q.options.map(String),
        correctAnswer: idx,
        correctAnswerIndex: idx,
        marks: typeof q.marks === 'number' ? q.marks : 5,
        explanation: q.explanation || '',
        difficulty: normalizeDifficulty(q.difficulty),
      };
    });

  const seenQ = new Set(kept.map((q) => q.question.toLowerCase()));
  const own = extractConcepts(opts.content || '');
  const poolMap = new Map<string, Concept>();
  [...own, ...(opts.poolConcepts || [])].forEach((c) => {
    if (!poolMap.has(c.term.toLowerCase())) poolMap.set(c.term.toLowerCase(), c);
  });
  const pool = [...poolMap.values()];
  const source = own.length >= 3 ? own : pool;

  const generated: AssessmentQuestion[] = [];
  const seed = String(opts.lessonId || opts.lessonTitle || moduleTitle);
  source.forEach((concept, i) => {
    if (kept.length + generated.length >= Math.max(min, 5) && generated.length >= 2) return;
    const ownTerms = new Set(own.map((c) => c.term.toLowerCase()));
    const others = pool
      .filter((c) => c.term.toLowerCase() !== concept.term.toLowerCase())
      .sort((a, b) => Number(ownTerms.has(b.term.toLowerCase())) - Number(ownTerms.has(a.term.toLowerCase())));
    if (others.length < 2) return;
    const rot = hashCode(seed + concept.term) % others.length;
    const picks = [0, 1, 2].map((k) => others[(rot + k) % others.length]);
    const type = (i + hashCode(seed) % 4) % 4;
    let q: AssessmentQuestion | null = null;
    const id = `gen-${hashCode(seed + concept.term).toString(36)}-${type}`;
    if (type === 0) {
      q = makeQuestion(id,
        `In ${moduleTitle}, which statement best explains ${concept.term}?`,
        concept.definition, picks.map((p) => p.definition),
        `${concept.term}: ${concept.definition}`, 'easy');
    } else if (type === 1) {
      q = makeQuestion(id,
        `Which term in ${moduleTitle} means: "${concept.definition}"?`,
        concept.term, picks.map((p) => p.term),
        `${concept.term}: ${concept.definition}`, 'medium');
    } else if (type === 2) {
      q = makeQuestion(id,
        `A student is revising ${moduleTitle}. Which pairing is correct?`,
        `${concept.term} — ${concept.definition}`,
        picks.map((p) => `${concept.term} — ${p.definition}`),
        `${concept.term}: ${concept.definition}`, 'hard');
    } else {
      q = makeQuestion(id,
        `In ${moduleTitle}, ______ is best described as: ${concept.definition}`,
        concept.term, picks.map((p) => p.term),
        `${concept.term}: ${concept.definition}`, 'medium');
    }
    if (q && !seenQ.has(q.question.toLowerCase())) {
      seenQ.add(q.question.toLowerCase());
      generated.push(q);
    }
  });

  const all = [...kept, ...generated];
  // Last-resort specific questions if content had almost no concepts.
  if (all.length < min) {
    const title = clean(opts.lessonTitle || moduleTitle);
    const fallbacks: [string, string, string[]][] = [
      [`What is the main focus of "${title}"?`, `Understanding and applying ${moduleTitle} concepts correctly`,
        ['Memorising unrelated definitions', 'Skipping practice and examples', 'Avoiding real-world application']],
      [`After completing "${title}", what should you be able to do?`, `Explain the key ideas of ${moduleTitle} in your own words and use them in practice`,
        ['Only copy code without understanding', 'Ignore errors and feedback', 'Avoid checking your work']],
      [`Which approach helps you master ${moduleTitle}?`, 'Practise with small examples, check results, then apply in a project',
        ['Read once and never practise', 'Skip the basics and copy advanced steps', 'Ignore documentation and feedback']],
      [`When you get stuck in ${moduleTitle}, what is the best first step?`, 'Re-read the concept, try a smaller example, and check where the result differs',
        ['Give up immediately', 'Copy a solution without reading it', 'Skip checking the output']],
      [`How do you verify you understood ${moduleTitle}?`, 'Explain it in your own words and solve a small practice task without copying',
        ['Only recognise the headings', 'Memorise answers without practice', 'Avoid asking questions']],
    ];
    fallbacks.forEach(([question, correct, wrong], i) => {
      if (all.length >= min) return;
      const q = makeQuestion(`gen-fallback-${hashCode(seed).toString(36)}-${i}`, question, correct, wrong,
        `This lesson covers ${moduleTitle}; practise the concepts with small examples and verify your results.`, 'easy');
      if (q && !seenQ.has(q.question.toLowerCase())) all.push(q);
    });
  }
  return all.slice(0, Math.max(min, kept.length));
}

/** Module/course assessment: round-robin unique questions across lessons. */
export function buildModuleAssessment(lessons: any[], max = 10): AssessmentQuestion[] {
  const queues = (lessons || []).map((l) => [...(l?.quizQuestions || [])]);
  const out: AssessmentQuestion[] = [];
  const seen = new Set<string>();
  let progressed = true;
  while (out.length < max && progressed) {
    progressed = false;
    for (const queue of queues) {
      if (out.length >= max) break;
      const q = queue.shift();
      if (!q) continue;
      progressed = true;
      const key = String(q.questionText || q.question || '').toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(q);
    }
  }
  return out;
}
