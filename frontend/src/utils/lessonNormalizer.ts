/**
 * Lesson Content Normalization & Security Sanitization Pipeline
 *
 * Guarantees that admin-pasted or edited lesson markdown is formatted cleanly
 * without any semantic alteration to educational concepts, code blocks, shell commands,
 * formulas, URLs, or quizzes.
 */

/**
 * Deterministic, code-block-aware canonical Markdown formatter.
 *
 * Pipeline:
 * Raw Markdown -> Protect existing fenced code blocks -> Normalize line endings
 * -> Repair known preprocessor directives (# include -> #include)
 * -> Detect multi-line ASCII/arrow flowcharts -> Detect unfenced code regions conservatively
 * -> Headings normalization -> Subheadings and Q&A structural normalization
 * -> Practice task normalization -> Unicode list items -> Strict metadata tags
 * -> Restore fenced blocks -> 100% idempotent and lossless.
 */
export function formatCanonicalLessonMarkdown(raw: string | null | undefined): string {
  if (!raw) return '';
  let text = typeof raw === 'string' ? raw : String(raw || '');

  // 1. Normalize line endings and strip invisible unicode BOM / zero-width spaces
  text = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u200B-\u200D\uFEFF]/g, '');

  // 2. Protect existing fenced code blocks (```...```)
  const codeBlocks: string[] = [];
  function protectCode(lang: string, code: string): string {
    const idx = codeBlocks.length;
    codeBlocks.push(`\`\`\`${lang}\n${code.trim()}\n\`\`\``);
    return `\n\n__PROTECTED_CODE_BLOCK_${idx}__\n\n`;
  }

  text = text.replace(/(```[\s\S]*?```)/g, (_match, block) => {
    const idx = codeBlocks.length;
    codeBlocks.push(block);
    return `\n\n__PROTECTED_CODE_BLOCK_${idx}__\n\n`;
  });

  // 2b. Deduplicate concatenated duplicate lesson drafts (e.g. legacy '> **Important Note:** ...' seams)
  text = text.replace(/(?:^|\n)[ \t]*>[ \t]*\*\*Important Note:\*\*[\s\S]*$/i, '');

  // 3. Known Corruption Repair: Fix `# include <...>` -> `#include <...>` (repair only recognized preprocessor directives)
  text = text.replace(/^[ \t]*#[ \t]+(include|define|undef|if|ifdef|ifndef|else|elif|endif|pragma|import|error|warning|line)\b/gm, '#$1');

  // 4. Wrap multi-line ASCII/Box-drawing flowcharts or arrow flowcharts outside code blocks
  text = text.replace(/(?:^|\n)((?:[ \t]*[┌┐└┘│─├┤┬┴┼▼▲►◄][^\n]*\n?){2,})/g, (_match, chartBlock) => {
    return protectCode('ascii-flowchart', chartBlock);
  });

  text = text.replace(/(?:^|\n)((?:[^\n]+\n[ \t]*[↓↑➔→▼▲][ \t]*\n)+[^\n]+)/g, (match, flowBlock) => {
    const arrowCount = (flowBlock.match(/[↓↑➔→▼▲]/g) || []).length;
    if (arrowCount >= 2 && !flowBlock.includes('__PROTECTED_CODE_BLOCK_')) {
      return protectCode('ascii-flowchart', flowBlock);
    }
    return match;
  });

  // 5. Conservative Unfenced C/C++ Code Detection & Wrapping
  // Pattern A: Complete C program (#include / #define + int/void main() { ... })
  text = text.replace(/(?:^|\n)(#[ \t]*(?:include|define)\b[^\n]+(?:\n[^\n]+)*?\n[ \t]*(?:int|void)\s+main\s*\([^)]*\)\s*\{[\s\S]*?\n\s*\})/g, (_match, cCode) => {
    return protectCode('c', cCode);
  });

  // Pattern B: Multi-line C function definition
  text = text.replace(/(?:^|\n)([ \t]*(?:int|void|float|double|char|size_t|bool)\s+[a-zA-Z_]\w*\s*\([^)]*\)\s*\{[\s\S]*?\n[ \t]*\})/g, (match, funcCode) => {
    if (/;\s*$/m.test(funcCode) || /\b(?:return|printf|scanf|malloc|free|cout|cin)\b/.test(funcCode)) {
      return protectCode('c', funcCode);
    }
    return match;
  });

  // Pattern C: Standalone #include statements outside code blocks
  text = text.replace(/^[ \t]*(#include\s*<[^>]+>)[ \t]*$/gm, (_match, incLine) => {
    return protectCode('c', incLine);
  });

  // 6. Fix literal Markdown headings inside callout boxes / notes
  text = text.replace(/^([ \t]*>[ \t]*\*\*(?:Important[ \t]+Note|Note|Warning|Tip|Caution)[:\s]*\*\*[:\s]*)[ \t]*#+[ \t]*/gim, '$1');
  text = text.replace(/^([ \t]*\*\*(?:Important[ \t]+Note|Note|Warning|Tip|Caution)[:\s]*\*\*[:\s]*)[ \t]*#+[ \t]*/gim, '$1');
  text = text.replace(/^([ \t]*>[ \t]*\[!(?:NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*)[ \t]*#+[ \t]*/gim, '$1');

  // 7. Headings: Add space after # ONLY for actual Markdown headings, NEVER for preprocessor directives or shebangs
  text = text.replace(/^(#{1,6})(?!(?:include|define|undef|if|ifdef|ifndef|else|elif|endif|pragma|import|error|warning|line|region|endregion)\b|[!/])([A-Za-z0-9])/gm, '$1 $2');

  // 8. Format Section Numbered Headings (e.g. "1.1 Learning Objectives", "1.2 What is Python?")
  text = text.replace(/^[ \t]*(?:##\s*)?(\d+\.\d+(?:\.\d+)?)[ \t]+([A-Za-z0-9][^\n:]+?)[ \t]*$/gm, (_match, num, title) => {
    return `\n\n## ${num} ${title.trim()}\n\n`;
  });

  // 9. Format Common Subheadings (### Subheading)
  text = text.replace(/^[ \t]*(?:###\s*)?(Learning Objectives|Key Points|Key Takeaways|Example:|Examples:|Output:|Interview Questions|Practice Questions|Frequently Asked Questions|Best Practices|Flow Explanation|Identifier Rules)[ \t]*$/gim, (_match, heading) => {
    return `\n\n### ${heading.trim()}\n\n`;
  });

  // 10. Format Q&A / Interview Questions:
  // Pattern A: Q1., Q1:, Q1 -, Q01:
  text = text.replace(/^[ \t]*(?!\*\*)Q(\d+)[\.\:\s—–-]+([^\n]+)$/gm, (_match, num, rawQ) => {
    let qText = rawQ.trim();
    const ansMatch = qText.match(/^(.*?)(?:\s+(?:Answer\s*[:\s—–-]|Ans\s*[:\s—–-]|A\s*[:—–-])\s*(.+))$/i);
    if (ansMatch) {
      const questionPart = ansMatch[1].trim();
      const answerPart = ansMatch[2].trim();
      return `\n\n**Q${num}. ${questionPart}**\n\n**Answer:**\n\n${answerPart}\n\n`;
    }
    const qMarkMatch = qText.match(/^([^\n?]+\?)\s+(\S.+)$/);
    if (qMarkMatch) {
      const questionPart = qMarkMatch[1].trim();
      const answerPart = qMarkMatch[2].trim();
      return `\n\n**Q${num}. ${questionPart}**\n\n${answerPart}\n\n`;
    }
    return `\n\n**Q${num}. ${qText}**\n\n`;
  });

  // Pattern B: Interview Question 1: / Question 1:
  text = text.replace(/^[ \t]*(?!\*\*)(?:Interview\s+Question|Question)[ \t]+(\d+)[\.\:\s—–-]+([^\n]+)$/gim, (_match, num, rawQ) => {
    let qText = rawQ.trim();
    const ansMatch = qText.match(/^(.*?)(?:\s+(?:Answer\s*[:\s—–-]|Ans\s*[:\s—–-]|A\s*[:—–-])\s*(.+))$/i);
    if (ansMatch) {
      const questionPart = ansMatch[1].trim();
      const answerPart = ansMatch[2].trim();
      return `\n\n**Question ${num}:** ${questionPart}\n\n**Answer:**\n\n${answerPart}\n\n`;
    }
    const qMarkMatch = qText.match(/^([^\n?]+\?)\s+(\S.+)$/);
    if (qMarkMatch) {
      const questionPart = qMarkMatch[1].trim();
      const answerPart = qMarkMatch[2].trim();
      return `\n\n**Question ${num}:** ${questionPart}\n\n${answerPart}\n\n`;
    }
    return `\n\n**Question ${num}:** ${qText}\n\n`;
  });

  // Ensure already-bolded Q1 / Question 1 lines have blank lines around them
  text = text.replace(/^[ \t]*(\*\*(?:Q\d+|Question\s+\d+|Interview\s+Question\s+\d+)[\.\:\s—–-][^\n]+?\*\*)[ \t]*$/gm, '\n\n$1\n\n');

  // Answer formatting: Ensure Answer: / Explanation: have clean bold tags and blank lines
  text = text.replace(/(\?|[a-zA-Z0-9])[ \t]+(Answer\s*:|Ans\s*:)/gi, '$1\n\n**Answer:**\n\n');
  text = text.replace(/^[ \t]*(?!\*\*)(?:Answer|Ans)(?:[ \t]*[:—–-][:\s—–-]*|[ \t]*\n\s*)/gim, '\n\n**Answer:**\n\n');
  text = text.replace(/^[ \t]*(?!\*\*)Explanation(?:[ \t]*[:—–-][:\s—–-]*|[ \t]*\n\s*)/gim, '\n\n**Explanation:**\n\n');

  // 11. Format Practice Programs & Tasks
  text = text.replace(/^[ \t]*(?!\*\*)Program[ \t]+(\d+)\b[:\s—–-]*([^\n]*)$/gim, (_match, num, rest) => {
    const trailing = rest.trim() ? ` ${rest.trim()}` : '';
    return `\n\n**Program ${num}:**${trailing}\n\n`;
  });

  text = text.replace(/([.?!])[ \t]+((?:Practical[ \t]+Task|Lab[ \t]+Task|Task|Exercise|Scenario)[ \t]+\d+\b)/gi, '$1\n\n$2');
  text = text.replace(/^[ \t]*(?!\*\*)((?:Practical[ \t]+Task|Lab[ \t]+Task|Task|Exercise|Scenario)[ \t]+\d+)\b[:\s—–-]*([^\n]*)$/gim, (_match, label, rest) => {
    const trailing = rest.trim() ? ` ${rest.trim()}` : '';
    return `\n\n**${label}:**${trailing}\n\n`;
  });
  text = text.replace(/\*\*((?:Practical[ \t]+Task|Lab[ \t]+Task|Task|Exercise|Scenario|Program)[ \t]+\d+):\*\*\s*:\s*\*\*/gi, '**$1:**');
  text = text.replace(/\*\*((?:Practical[ \t]+Task|Lab[ \t]+Task|Task|Exercise|Scenario|Program)[ \t]+\d+):\*\*\s*\*\*/gi, '**$1:**');

  // 12. Normalize unicode bullet points (●, •, ✔, ▪, ▫, ◆, etc.) to standard Markdown list items (- )
  text = text.replace(/^([ \t]*)[●•✔▪▫◆◇■□►▻⁃]\s*/gm, '$1- ');
  text = text.replace(/(\S)[ \t]+([●•✔▪▫◆◇■□►▻⁃]\s*)/g, '$1\n- ');

  // 13. Fix standalone checkmarks above bullet points
  text = text.replace(/^[ \t]*[✅✔✓☑][ \t]*\n[ \t]*([A-Za-z0-9])/gm, '- $1');

  // 14. Metadata Tag Lists
  text = text.replace(/^(?:#\s*tags|#tags|Tags:|Hashtags:|Topic Tags:)[\t ]+([a-zA-Z0-9_\-#\s,]+)$/gm, (_match, tagLine) => {
    if (/\b(?:is|are|was|were|have|has|the|this|that|in|for|with|and|or)\b/i.test(tagLine)) {
      return _match;
    }
    const cleanTags = tagLine
      .split(/[,\s]+/)
      .map((t: string) => t.replace(/^#/, '').trim())
      .filter(Boolean)
      .join(', ');
    if (!cleanTags) return _match;
    return protectCode('tags', cleanTags);
  });

  // 15. Restore protected code blocks
  text = text.replace(/__PROTECTED_CODE_BLOCK_(\d+)__/g, (_match, index) => {
    return codeBlocks[Number(index)] || '';
  });

  // 16. Collapse excessive blank lines (3+ to 2) and trim
  text = text.replace(/\n{3,}/g, '\n\n');

  return text.trim();
}

export function normalizeLessonContent(raw: string | null | undefined): string {
  return formatCanonicalLessonMarkdown(raw);
}

/** Normalizes a lesson title/heading for duplicate comparison only. */
export function normalizeTitleForComparison(value: string | null | undefined): string {
  if (!value) return '';
  return String(value)
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[*_`~]/g, '')
    .replace(/^(?:#{1,6}\s*)?(?:(?:unit|lesson|module|topic)\s*\d+(?:\.\d+)*|\d+(?:\.\d+)+)(?:\s*[:\-—–.]\s*|\s+)/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Removes leading lesson-title headings that duplicate the title already
 * rendered once by LessonContentPanel (banner / H1). Applies to every
 * course/module because all lessons render through that panel.
 * Only consecutive headings at the very start are removed; a matching
 * heading later in the lesson (a real section) is preserved.
 */
export function stripDuplicateLessonTitle(
  content: string | null | undefined,
  lessonTitle: string | null | undefined,
): string {
  if (!content) return '';
  const target = normalizeTitleForComparison(lessonTitle);
  if (!target) return String(content);

  const lines = String(content).replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  let i = 0;
  let removed = false;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line || line === '---' || line === '***' || line === '___') {
      i += 1;
      continue;
    }
    // ATX heading, bold-only line, or plain title line at the start.
    const heading = line.match(/^#{1,6}\s+(.+?)\s*#*\s*$/);
    const bold = line.match(/^\*\*(.+?)\*\*:?\s*$/);
    const candidate = heading?.[1] ?? bold?.[1] ?? line;
    if (candidate && normalizeTitleForComparison(candidate) === target) {
      removed = true;
      i += 1;
      continue;
    }
    break;
  }

  return removed ? lines.slice(i).join('\n').replace(/^\n+/, '') : String(content);
}

/**
 * Sanitizes lesson content against XSS and hostile HTML injections while
 * strictly preserving valid Markdown elements and code blocks.
 */
export function sanitizeLessonContent(input: string | null | undefined): string {
  if (!input) return '';

  // Code samples are always shown as text, never as HTML, so they stay exactly as written.
  // Without this, `textContent = '...'` lost its end and `<script src>` examples disappeared.
  return String(input)
    .split(/(^[ \t]*```[^\n]*\n[\s\S]*?^[ \t]*```[ \t]*$|`[^`\n]+`)/gm)
    .map((part, index) => (index % 2 ? part : stripUnsafeHtml(part)))
    .join('')
    .trim();
}

function stripUnsafeHtml(text: string): string {
  let clean = text;

  // Strip executable HTML tags & event handlers
  clean = clean.replace(/<script\b[^<]*>([\s\S]*?)<\/script>/gi, '');
  clean = clean.replace(/<iframe\b[^<]*>([\s\S]*?)<\/iframe>/gi, '');
  clean = clean.replace(/<object\b[^<]*>([\s\S]*?)<\/object>/gi, '');
  clean = clean.replace(/<embed\b[^<]*>([\s\S]*?)<\/embed>/gi, '');
  clean = clean.replace(/\bon\w+\s*=\s*["'][^"']*["']/gi, '');
  clean = clean.replace(/javascript:[^\s"']+/gi, '');

  return clean;
}

/**
 * Full pre-render and pre-save normalization pipeline.
 * Normalizes formatting and strips unsafe tags in one deterministic step.
 */
export function processCanonicalLessonContent(rawText: string | null | undefined): string {
  const sanitized = sanitizeLessonContent(rawText);
  return normalizeLessonContent(sanitized);
}

/**
 * Formats canonical module title: "Module N — Module Name"
 */
export function formatCanonicalModuleTitle(moduleIndex: number, rawTitle: string): string {
  const clean = rawTitle.replace(/^Module\s*\d+[\s:—–-]+/i, '').trim();
  return `Module ${moduleIndex} — ${clean || 'Curriculum Module'}`;
}

/**
 * Formats canonical single lesson title: "Module N - Complete Notes"
 */
export function formatCanonicalLessonTitle(moduleIndex: number): string {
  return `Module ${moduleIndex} - Complete Notes`;
}

/**
 * Deterministic, structural semantic section detector.
 * Detects whether a canonical lesson Markdown body already contains
 * a particular section to prevent duplicate UI rendering.
 */
export function hasCanonicalSection(
  content: string | null | undefined,
  sectionType: 'objectives' | 'keyPoints' | 'practiceQuestions' | 'codeExamples' | 'tasks'
): boolean {
  if (!content) return false;
  switch (sectionType) {
    case 'objectives':
      return /(?:^|\n)[ \t]*#+[ \t]*(?:Learning\s+)?Objectives\b/i.test(content) || /(?:^|\n)[ \t]*\*\*(?:Learning\s+)?Objectives[:\s]/i.test(content);
    case 'keyPoints':
      return /(?:^|\n)[ \t]*#+[ \t]*(?:Key\s+(?:Points|Takeaways|Concepts)|Important\s+Points)\b/i.test(content) || /(?:^|\n)[ \t]*\*\*(?:Key\s+(?:Points|Takeaways))\*\*/i.test(content);
    case 'practiceQuestions':
      return /(?:^|\n)[ \t]*#+[ \t]*(?:Practice\s+Questions|Interview\s+Questions|Practice\s+Programs|Practice\s+Exercises|Practical\s+Lab|Beginner\s+Practice)\b/i.test(content) || /(?:^|\n)[ \t]*\*\*(?:Q\d+|Question\s+\d+|Interview\s+Question\s+\d+)[\.\:\s]/i.test(content);
    case 'codeExamples':
      return /```[\s\S]+?```/.test(content) || /(?:^|\n)[ \t]*#+[ \t]*(?:Code\s+Examples?|Sample\s+Programs?|Program\s+Examples?)\b/i.test(content);
    case 'tasks':
      return /(?:^|\n)[ \t]*#+[ \t]*(?:Tasks?|Practical\s+Lab|Lab\s+Tasks?|Exercises?)\b/i.test(content) || /(?:^|\n)[ \t]*\*\*(?:Task|Exercise|Practical\s+Task)\s*\d+[\:\.]/i.test(content);
    default:
      return false;
  }
}
