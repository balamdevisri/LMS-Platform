import { compileAndExecute, detectLanguage, SUPPORTED_LANGUAGES } from '../compiler/compilerService';
import { buildHarness, canTest, sameValue } from './testHarness';

export interface TestCase {
  id: string;
  input: string;
  expectedOutput: string;
  isPrivate: boolean;
}

export interface Challenge {
  id: string;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  topic: string;
  estimatedTime: string;
  learningObjectives: string[];
  constraints: string[];
  inputFormat: string;
  outputFormat: string;
  sampleInput: string;
  sampleOutput: string;
  explanation: string;
  tags: string[];
  relatedLessonId: string;
  relatedLessonTitle: string;
  learningResources: { title: string; url: string }[];
  hints: string[];
  templates: Record<string, string>;
  solutions: Record<string, string>;
  testCases: TestCase[];
}

export interface ChallengeProgress {
  challengeId: string;
  attemptCount: number;
  lastAttempt: string | null;
  bestResult: 'Passed' | 'Failed' | 'None';
  completionStatus: 'Completed' | 'Attempted' | 'Unstarted';
  timeSpentSeconds: number;
  bookmarked: boolean;
}

export interface Attempt {
  id: string;
  timestamp: string;
  code: string;
  language: string;
  result: 'Passed' | 'Failed';
  passedCount: number;
  failedCount: number;
  totalCount: number;
  runTimeMs: number;
}

export interface ExecutionResult {
  stdout: string;
  stderr: string | null;
  executionTimeMs: number;
  /** Only known when an online compiler reports it. */
  memoryUsageMb?: number;
}

export interface TestRunSummary {
  passed: boolean;
  /** Set when the tests could not be judged, or the code did not compile or finish. */
  error?: string;
  /** False when nothing was judged, so the run must not count as an attempt. */
  judged: boolean;
  /** Anything the student's own code printed. */
  printed?: string;
  runTimeMs: number;
  passedCount: number;
  failedCount: number;
  totalCount: number;
  testCaseResults: {
    testCaseId: string;
    input: string;
    expected: string;
    actual: string;
    passed: boolean;
    isPrivate: boolean;
  }[];
}

export type AIReviewAspect =
  | 'explain'
  | 'bugs'
  | 'optimize'
  | 'readability'
  | 'performance'
  | 'time_complexity'
  | 'space_complexity';

// Mock Challenges Database
export const MOCK_CHALLENGES: Challenge[] = [
  {
    id: 'fizzbuzz-challenge',
    title: 'Advanced FizzBuzz Logic',
    difficulty: 'Easy',
    topic: 'Control Flow & Conditionals',
    estimatedTime: '15 mins',
    learningObjectives: [
      'Implement standard divisibility checks',
      'Use nested or sequential control flow patterns',
      'Format output strings dynamically'
    ],
    constraints: [
      '1 <= n <= 10000',
      'Memory limit: 256MB',
      'Time limit: 1.0s'
    ],
    inputFormat: 'A single integer n representing the upper limit.',
    outputFormat: 'Return an array of strings from 1 to n with Fizz, Buzz, or FizzBuzz substitutions.',
    sampleInput: '15',
    sampleOutput: '["1","2","Fizz","4","Buzz","Fizz","7","8","Fizz","Buzz","11","Fizz","13","14","FizzBuzz"]',
    explanation: 'Divisible by 3 -> Fizz. Divisible by 5 -> Buzz. Divisible by both 3 and 5 -> FizzBuzz. Otherwise return number as string.',
    tags: ['Algorithms', 'Conditionals', 'Syntax Basics'],
    relatedLessonId: '402',
    relatedLessonTitle: '4.2 Control Flow in Shell Scripts',
    learningResources: [
      { title: 'Learn Python Conditionals', url: 'https://docs.python.org/3/tutorial/controlflow.html' },
      { title: 'JavaScript Comparison Operators', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators' }
    ],
    hints: [
      'Understand the modulo operator (%). It returns the remainder of division.',
      'Check divisibility for 15 (3 * 5) first, then check 3 and 5 separately.',
      'Handle edge cases like n = 1 correctly.'
    ],
    templates: {
      javascript: `function fizzBuzz(n) {\n  // Write your JavaScript code here\n  const result = [];\n  for (let i = 1; i <= n; i++) {\n    // TODO: Implement Logic\n  }\n  return result;\n}`,
      typescript: `function fizzBuzz(n: number): string[] {\n  // Write your TypeScript code here\n  const result: string[] = [];\n  for (let i = 1; i <= n; i++) {\n    // TODO: Implement Logic\n  }\n  return result;\n}`,
      python: `def fizz_buzz(n: int) -> list:\n    # Write your Python code here\n    result = []\n    for i in range(1, n + 1):\n        # TODO: Implement Logic\n        pass\n    return result`,
      java: `import java.util.*;\n\npublic class Solution {\n    public List<String> fizzBuzz(int n) {\n        List<String> result = new ArrayList<>();\n        // Write your Java code here\n        return result;\n    }\n}`,
      c: `#include <stdio.h>\n#include <stdlib.h>\n\nchar** fizzBuzz(int n, int* returnSize) {\n    // Allocate memory and write C code here\n    *returnSize = n;\n    char** result = (char**)malloc(n * sizeof(char*));\n    return result;\n}`,
      cpp: `#include <vector>\n#include <string>\n\nclass Solution {\npublic:\n    std::vector<std::string> fizzBuzz(int n) {\n        std::vector<std::string> result;\n        // Write your C++ code here\n        return result;\n    }\n};`
    },
    solutions: {
      javascript: `function fizzBuzz(n) {\n  const result = [];\n  for (let i = 1; i <= n; i++) {\n    if (i % 15 === 0) result.push("FizzBuzz");\n    else if (i % 3 === 0) result.push("Fizz");\n    else if (i % 5 === 0) result.push("Buzz");\n    else result.push(i.toString());\n  }\n  return result;\n}`
    },
    testCases: [
      { id: 'fb-tc-1', input: '5', expectedOutput: '["1","2","Fizz","4","Buzz"]', isPrivate: false },
      { id: 'fb-tc-2', input: '15', expectedOutput: '["1","2","Fizz","4","Buzz","Fizz","7","8","Fizz","Buzz","11","Fizz","13","14","FizzBuzz"]', isPrivate: false },
      { id: 'fb-tc-3', input: '1', expectedOutput: '["1"]', isPrivate: true }
    ]
  },
  {
    id: 'permissions-validator-challenge',
    title: 'Octal Permissions Validator',
    difficulty: 'Medium',
    topic: 'Permissions Math & Security',
    estimatedTime: '20 mins',
    learningObjectives: [
      'Parse standard Unix chmod permission representation',
      'Validate user rights based on owners, groups, and others',
      'Verify security boundaries'
    ],
    constraints: [
      'Inputs: 3-digit octal string (e.g. "755") and target operation type',
      'Output: Boolean (authorized or blocked)'
    ],
    inputFormat: 'JSON string containing permissions mapping: { "octal": "755", "userRole": "group", "operation": "write" }',
    outputFormat: 'Boolean (true if operation permitted, false otherwise)',
    sampleInput: '{ "octal": "750", "userRole": "group", "operation": "read" }',
    sampleOutput: 'true',
    explanation: 'Octal permissions 750 maps user=rwx (7), group=r-x (5), others=--- (0). A group member wants to read (which is allowed since read=4). Hence true.',
    tags: ['Security', 'Bitwise Operators', 'System Logic'],
    relatedLessonId: '202',
    relatedLessonTitle: '2.2 File Permissions Demystified',
    learningResources: [
      { title: 'Linux File Permissions Cheat Sheet', url: 'https://chmod-calculator.com' }
    ],
    hints: [
      'Remember chmod numeric maps: Read = 4, Write = 2, Execute = 1.',
      'Check which index corresponds to userRole: User is digit 0, Group is digit 1, Others is digit 2.',
      'Convert the target digit character to an integer and do a bitwise AND check or mathematical threshold checks.'
    ],
    templates: {
      javascript: `function isAuthorized(permissionJson) {\n  const req = JSON.parse(permissionJson);\n  const octal = req.octal; // e.g. "755"\n  const role = req.userRole; // "owner", "group", or "others"\n  const op = req.operation; // "read", "write", or "execute"\n  \n  // Write validation here\n  return false;\n}`,
      typescript: `function isAuthorized(permissionJson: string): boolean {\n  const req = JSON.parse(permissionJson);\n  const octal: string = req.octal;\n  const role: string = req.userRole;\n  const op: string = req.operation;\n  \n  // Write validation here\n  return false;\n}`,
      python: `import json\n\ndef is_authorized(permission_json: str) -> bool:\n    req = json.loads(permission_json)\n    octal = req["octal"]\n    role = req["userRole"]\n    op = req["operation"]\n    \n    # Write validation here\n    return False`,
      java: `import java.util.*;\n\npublic class Solution {\n    // Example: octal = "755", userRole = "group", operation = "write"\n    public boolean isAuthorized(String octal, String userRole, String operation) {\n        // Write validation here\n        return false;\n    }\n}`,
      c: `#include <stdio.h>\n#include <stdbool.h>\n#include <string.h>\n\n// Example: octal = "755", userRole = "group", operation = "write"\nbool isAuthorized(const char* octal, const char* userRole, const char* operation) {\n    // Write validation here\n    return false;\n}`,
      cpp: `#include <string>\n#include <iostream>\n\nclass Solution {\npublic:\n    // Example: octal = "755", userRole = "group", operation = "write"\n    bool isAuthorized(std::string octal, std::string userRole, std::string operation) {\n        // Write validation here\n        return false;\n    }\n};`
    },
    solutions: {
      javascript: `function isAuthorized(permissionJson) {\n  const req = JSON.parse(permissionJson);\n  const octal = req.octal;\n  const role = req.userRole;\n  const op = req.operation;\n  \n  let digitChar = "0";\n  if (role === "owner" || role === "user") digitChar = octal[0];\n  else if (role === "group") digitChar = octal[1];\n  else digitChar = octal[2];\n  \n  const val = parseInt(digitChar, 10);\n  let requiredVal = 0;\n  if (op === "read") requiredVal = 4;\n  else if (op === "write") requiredVal = 2;\n  else if (op === "execute") requiredVal = 1;\n  \n  // Using bitwise checks: if (val & requiredVal) is non-zero\n  return (val & requiredVal) !== 0;\n}`
    },
    testCases: [
      { id: 'pv-tc-1', input: '{ "octal": "750", "userRole": "group", "operation": "read" }', expectedOutput: 'true', isPrivate: false },
      { id: 'pv-tc-2', input: '{ "octal": "750", "userRole": "others", "operation": "execute" }', expectedOutput: 'false', isPrivate: false },
      { id: 'pv-tc-3', input: '{ "octal": "644", "userRole": "owner", "operation": "execute" }', expectedOutput: 'false', isPrivate: true }
    ]
  },
  {
    id: 'log-filter-challenge',
    title: 'Telemetry Log Parser & Scanner',
    difficulty: 'Hard',
    topic: 'Text Searching & Analysis',
    estimatedTime: '30 mins',
    learningObjectives: [
      'Perform advanced text regex matching on log streams',
      'Filter lines by critical keywords',
      'Construct a clean structured incident payload'
    ],
    constraints: [
      'Filter out non-matching logs',
      'Maximum logs input size: 50 lines'
    ],
    inputFormat: 'JSON string: { "logs": ["LOG1", "LOG2", ...], "filterKeyword": "ERROR" }',
    outputFormat: 'JSON string containing only filtered lines, with formatting.',
    sampleInput: '{ "logs": ["[INFO] System start", "[ERROR] Connection failed", "[WARN] High load"], "filterKeyword": "ERROR" }',
    sampleOutput: '["[ERROR] Connection failed"]',
    explanation: 'Matches only logs containing the keyword ERROR, returning them as a list.',
    tags: ['Grep', 'Regex', 'Log Analysis'],
    relatedLessonId: '204',
    relatedLessonTitle: '2.4 Text Search & Inspection Tools',
    learningResources: [
      { title: 'Grep CLI Operations Guide', url: 'https://www.gnu.org/software/grep/manual/grep.html' }
    ],
    hints: [
      'Filter the arrays by checking if each string contains the filterKeyword.',
      'Ensure exact case-matching rules apply.',
      'Return empty array if no matches are found.'
    ],
    templates: {
      javascript: `function filterLogs(inputJson) {\n  const data = JSON.parse(inputJson);\n  const logs = data.logs;\n  const keyword = data.filterKeyword;\n  \n  // Filter logic here\n  return [];\n}`,
      typescript: `function filterLogs(inputJson: string): string[] {\n  const data = JSON.parse(inputJson);\n  const logs: string[] = data.logs;\n  const keyword: string = data.filterKeyword;\n  \n  // Filter logic here\n  return [];\n}`,
      python: `import json\n\ndef filter_logs(input_json: str) -> list:\n    data = json.loads(input_json)\n    logs = data["logs"]\n    keyword = data["filterKeyword"]\n    \n    # Filter logic here\n    return []`,
      java: `import java.util.*;\n\npublic class Solution {\n    public List<String> filterLogs(List<String> logs, String filterKeyword) {\n        List<String> result = new ArrayList<>();\n        // Filter logic here\n        return result;\n    }\n}`,
      c: `#include <stdio.h>\n#include <string.h>\n\nchar** filterLogs(const char** logs, int logCount, const char* filterKeyword, int* returnSize) {\n    // Set *returnSize to the number of matching lines\n    *returnSize = 0;\n    return NULL;\n}`,
      cpp: `#include <vector>\n#include <string>\n\nclass Solution {\npublic:\n    std::vector<std::string> filterLogs(std::vector<std::string> logs, std::string filterKeyword) {\n        std::vector<std::string> result;\n        // Filter logic here\n        return result;\n    }\n};`
    },
    solutions: {
      javascript: `function filterLogs(inputJson) {\n  const data = JSON.parse(inputJson);\n  const logs = data.logs;\n  const keyword = data.filterKeyword;\n  return logs.filter(log => log.includes(keyword));\n}`
    },
    testCases: [
      { id: 'lf-tc-1', input: '{ "logs": ["[INFO] Starting node", "[ERROR] Crash detected", "[WARN] Disk low"], "filterKeyword": "ERROR" }', expectedOutput: '["[ERROR] Crash detected"]', isPrivate: false },
      { id: 'lf-tc-2', input: '{ "logs": ["[INFO] Node A", "[INFO] Node B"], "filterKeyword": "ERROR" }', expectedOutput: '[]', isPrivate: false },
      { id: 'lf-tc-3', input: '{ "logs": ["[CRITICAL] Out of RAM", "[DEBUG] Temp status"], "filterKeyword": "CRITICAL" }', expectedOutput: '["[CRITICAL] Out of RAM"]', isPrivate: true }
    ]
  }
];

const resolveLanguage = (language: string, code: string) =>
  language === 'auto' ? detectLanguage(code).languageKey : language;

// 1. Runs a challenge once with one input and shows what the function returned
export class CodeExecutionProvider {
  async runCode(
    challengeId: string,
    language: string,
    code: string,
    customInput: string
  ): Promise<ExecutionResult> {
    const lang = resolveLanguage(language, code);
    const challenge = MOCK_CHALLENGES.find((c) => c.id === challengeId);
    let harness: ReturnType<typeof buildHarness> | null = null;
    if (challenge && code.trim() && canTest(challengeId, lang)) {
      try {
        harness = buildHarness(challengeId, lang, code, [customInput.trim() || challenge.sampleInput]);
      } catch {
        return {
          stdout: '',
          stderr: `The input is not in the expected format. Example: ${challenge.sampleInput}`,
          executionTimeMs: 0,
        };
      }
    }

    const run = await compileAndExecute(harness?.source ?? code, lang, harness ? '' : customInput);
    let stdout = run.stdout;
    let stderr = run.compileOutput || run.stderr;
    if (harness) {
      const { values, errors, printed } = harness.read(run.stdout);
      stdout = [printed, values[0] !== null ? `Return value: ${values[0]}` : ''].filter(Boolean).join('\n');
      stderr = stderr || errors[0];
    }
    return {
      stdout,
      stderr,
      executionTimeMs: run.executionTimeMs,
      memoryUsageMb: run.memoryKb ? +(run.memoryKb / 1024).toFixed(1) : undefined,
    };
  }
}

// 2. Runs the student's code against the test cases of a challenge
export class TestRunner {
  async runTests(
    challengeId: string,
    language: string,
    code: string,
    options: { publicOnly?: boolean; signal?: AbortSignal; onStatus?: (text: string) => void } = {}
  ): Promise<TestRunSummary> {
    const challenge = MOCK_CHALLENGES.find((c) => c.id === challengeId);
    const lang = resolveLanguage(language, code);
    const cases = (challenge?.testCases ?? []).filter((tc) => !options.publicOnly || !tc.isPrivate);

    const summarise = (
      values: (string | null)[],
      errors: (string | null)[],
      extra: Pick<TestRunSummary, 'judged' | 'runTimeMs' | 'error' | 'printed'>
    ): TestRunSummary => {
      const testCaseResults = cases.map((tc, i) => ({
        testCaseId: tc.id,
        input: tc.input,
        expected: tc.expectedOutput,
        actual: errors[i] ?? values[i] ?? 'No result',
        passed: extra.judged && !errors[i] && sameValue(values[i] ?? null, tc.expectedOutput),
        isPrivate: tc.isPrivate,
      }));
      const passedCount = testCaseResults.filter((r) => r.passed).length;
      return {
        passed: cases.length > 0 && passedCount === cases.length,
        passedCount,
        failedCount: cases.length - passedCount,
        totalCount: cases.length,
        testCaseResults,
        ...extra,
      };
    };

    if (!challenge || !canTest(challengeId, lang)) {
      const name = SUPPORTED_LANGUAGES[lang]?.name || lang;
      return summarise([], [], {
        judged: false,
        runTimeMs: 0,
        error: `This problem cannot be tested in ${name}. Please use Python, JavaScript, TypeScript, Java, C++ or C.`,
      });
    }

    const harness = buildHarness(challengeId, lang, code, cases.map((tc) => tc.input));
    const run = await compileAndExecute(harness.source, lang, '', options.signal, options.onStatus);
    const { values, errors, printed } = harness.read(run.stdout);
    return summarise(values, errors, {
      judged: !run.serviceUnavailable,
      runTimeMs: run.executionTimeMs,
      error: run.compileOutput || run.stderr || undefined,
      printed: printed || undefined,
    });
  }
}

// 3. AI Code Review Provider
export class AIReviewProvider {
  async requestReview(
    challengeId: string,
    language: string,
    code: string,
    aspect: AIReviewAspect
  ): Promise<string> {
    await new Promise((resolve) => setTimeout(resolve, 500 + Math.random() * 500));

    if (!code.trim()) {
      return '### AI Assistant Code Review\n\nNo code submitted. Please write code in the editor before requesting a review.';
    }

    const reviewHeader = `### AI Review: ${aspect.replace('_', ' ').toUpperCase()} (${language.toUpperCase()})\n\n`;

    switch (aspect) {
      case 'explain':
        return (
          reviewHeader +
          `I analyzed your current solution for challenge \`${challengeId}\`. Here is the step-by-step breakdown:
1. **Entry Point**: The program defines a handler accepting the parameters.
2. **Control Flow**: You implemented a loop sequence iterating through target bounds.
3. **Data Operations**: In each iteration, you check specific validation metrics using operators.
4. **Return Output**: Results are collected, formatted, and returned back to the caller.`
        );
      case 'bugs':
        return (
          reviewHeader +
          `1. **Bound Check (Verify)**: Ensure your bounds are inclusive of \`n\` or \`length\`. A common error is off-by-one errors in iterations.
2. **Type Coercion**: In JS/TS, ensure you use strict equals (\`===\`) instead of soft checks to avoid unexpected type changes.
3. **Octal Parse**: Ensure radix 10 is specified when converting characters: \`parseInt(char, 10)\`.`
        );
      case 'optimize':
      case 'performance':
        return (
          reviewHeader +
          `- **String Allocation**: String concats inside large loops can cause performance degradation. Consider pre-allocating or compiling an array buffer and doing \`.join("")\`.
- **Early Exits**: If the logic matches failure early (e.g. invalid roles), return \`false\` immediately to bypass further calculations.`
        );
      case 'readability':
        return (
          reviewHeader +
          `- **Clean Descriptors**: Rename variables like \`i\`, \`val\`, or \`op\` to descriptive terms like \`index\`, \`octalPermissionDigit\`, and \`requestedOperation\`.
- **Modularity**: Extract sub-checks (like index resolving) into simple arrow helper functions.`
        );
      case 'time_complexity':
        return (
          reviewHeader +
          `- **Time Complexity**: **O(N)**. Since you process each element in the input exactly once, execution scaling is linear. This is optimal for these catalog challenges.`
        );
      case 'space_complexity':
        return (
          reviewHeader +
          `- **Space Complexity**: **O(N)** for storing and returning the formatted output sequence. If we measure auxiliary space complexity (excluding output), it is **O(1)** as it runs in-place.`
        );
      default:
        return reviewHeader + 'Analyzing source code structure... Solution looks clean and well-structured.';
    }
  }
}

// 4. Challenge Provider
export class ChallengeProvider {
  getChallenges(): Challenge[] {
    return MOCK_CHALLENGES;
  }

  getChallengeById(id: string): Challenge | undefined {
    return MOCK_CHALLENGES.find((c) => c.id === id);
  }

  getChallengeForLesson(lessonId: string): Challenge | undefined {
    const lIdStr = String(lessonId);
    // Try mappings
    if (lIdStr === '202' || lIdStr === 'unit-2-2-2') {
      return this.getChallengeById('permissions-validator-challenge');
    }
    if (lIdStr === '204' || lIdStr === 'unit-2-4-2') {
      return this.getChallengeById('log-filter-challenge');
    }
    if (lIdStr === '402' || lIdStr === 'unit-1-5-1' || lIdStr === 'unit-1-2-2') {
      return this.getChallengeById('fizzbuzz-challenge');
    }
    return undefined;
  }

  getChallengeProgress(challengeId: string): ChallengeProgress {
    const key = `shaivika_lab_prog_${challengeId}`;
    const data = localStorage.getItem(key);
    if (data) {
      try {
        return JSON.parse(data);
      } catch (e) {}
    }
    return {
      challengeId,
      attemptCount: 0,
      lastAttempt: null,
      bestResult: 'None',
      completionStatus: 'Unstarted',
      timeSpentSeconds: 0,
      bookmarked: false
    };
  }

  saveChallengeProgress(challengeId: string, progress: Partial<ChallengeProgress>): void {
    const current = this.getChallengeProgress(challengeId);
    const updated = { ...current, ...progress };
    localStorage.setItem(`shaivika_lab_prog_${challengeId}`, JSON.stringify(updated));
  }

  getAttempts(challengeId: string): Attempt[] {
    const key = `shaivika_lab_attempts_${challengeId}`;
    const data = localStorage.getItem(key);
    if (data) {
      try {
        return JSON.parse(data);
      } catch (e) {}
    }
    return [];
  }

  addAttempt(challengeId: string, attempt: Attempt): void {
    const current = this.getAttempts(challengeId);
    const updated = [attempt, ...current].slice(0, 10);
    localStorage.setItem(`shaivika_lab_attempts_${challengeId}`, JSON.stringify(updated));
  }
}
