/**
 * Builds one program that contains the student's function plus a small driver.
 * The driver calls the function once per test case and prints each return value
 * as JSON behind a marker, so a pass always comes from code that really ran.
 */
export type HarnessLanguage = 'python' | 'javascript' | 'typescript' | 'java' | 'cpp' | 'c';

type Kind = 'int-to-strings' | 'permissions' | 'log-filter';

interface Signature {
  kind: Kind;
  camel: string;
  snake: string;
}

const SIGNATURES: Record<string, Signature> = {
  'fizzbuzz-challenge': { kind: 'int-to-strings', camel: 'fizzBuzz', snake: 'fizz_buzz' },
  'permissions-validator-challenge': { kind: 'permissions', camel: 'isAuthorized', snake: 'is_authorized' },
  'log-filter-challenge': { kind: 'log-filter', camel: 'filterLogs', snake: 'filter_logs' },
};

export const HARNESS_LANGUAGES: HarnessLanguage[] = ['python', 'javascript', 'typescript', 'java', 'cpp', 'c'];

export const canTest = (challengeId: string, language: string): language is HarnessLanguage =>
  challengeId in SIGNATURES && (HARNESS_LANGUAGES as string[]).includes(language);

/** JSON string syntax is also a valid string literal in all six languages here. */
const literal = (text: string) => JSON.stringify(text);

/** Typed arguments for the languages that have no JSON parser built in. */
function typedArgs(kind: Kind, input: string, language: 'java' | 'cpp' | 'c'): string {
  if (kind === 'int-to-strings') return String(parseInt(input, 10));
  const data = JSON.parse(input);
  if (kind === 'permissions') {
    return [data.octal, data.userRole, data.operation].map((v) => literal(String(v))).join(', ');
  }
  const logs = (data.logs as string[]).map(literal);
  const keyword = literal(String(data.filterKeyword));
  if (language === 'java') return `java.util.Arrays.<String>asList(${logs.join(', ')}), ${keyword}`;
  if (language === 'cpp') return `std::vector<std::string>{${logs.join(', ')}}, ${keyword}`;
  return `(const char*[]){${logs.join(', ')}}, ${logs.length}, ${keyword}`;
}

export interface Harness {
  source: string;
  /** Splits the program output into one JSON value per case, plus normal prints. */
  read: (stdout: string) => { values: (string | null)[]; errors: (string | null)[]; printed: string };
}

const JAVA_JSON = `
    static String kqQuote(String s) {
        StringBuilder b = new StringBuilder("\\"");
        for (char c : s.toCharArray()) {
            if (c == '"' || c == '\\\\') b.append('\\\\').append(c);
            else if (c < 32) b.append(String.format("\\\\u%04x", (int) c));
            else b.append(c);
        }
        return b.append('"').toString();
    }
    static String kqJson(Object v) {
        if (v == null) return "null";
        if (v instanceof String) return kqQuote((String) v);
        if (v instanceof Object[]) v = java.util.Arrays.asList((Object[]) v);
        if (v instanceof Iterable) {
            java.util.StringJoiner j = new java.util.StringJoiner(",", "[", "]");
            for (Object o : (Iterable<?>) v) j.add(kqJson(o));
            return j.toString();
        }
        return String.valueOf(v);
    }`;

const CPP_JSON = `
#include <iostream>
#include <string>
#include <vector>
static std::string kqJson(const std::string& s) {
    std::string out = "\\"";
    for (char c : s) { if (c == '"' || c == '\\\\') out += '\\\\'; out += c; }
    return out + "\\"";
}
static std::string kqJson(bool v) { return v ? "true" : "false"; }
static std::string kqJson(const std::vector<std::string>& v) {
    std::string out = "[";
    for (std::size_t i = 0; i < v.size(); i++) { if (i) out += ","; out += kqJson(v[i]); }
    return out + "]";
}`;

const C_JSON = `
#include <stdio.h>
static void kqList(char** v, int n) {
    if (!v && n > 0) { printf("null"); return; }
    printf("[");
    for (int i = 0; i < n; i++) {
        if (i) printf(",");
        if (!v[i]) { printf("null"); continue; }
        printf("\\"");
        for (const char* p = v[i]; *p; p++) { if (*p == '"' || *p == '\\\\') printf("\\\\"); printf("%c", *p); }
        printf("\\"");
    }
    printf("]");
}`;

export function buildHarness(
  challengeId: string,
  language: HarnessLanguage,
  code: string,
  inputs: string[],
  marker = `@@kq${Math.random().toString(36).slice(2, 10)}`
): Harness {
  const { kind, camel, snake } = SIGNATURES[challengeId];
  const source = {
    python: () => {
      const args = inputs.map((i) => (kind === 'int-to-strings' ? String(parseInt(i, 10)) : literal(i)));
      return `${code}

import json as _kq_json
for _kq_i, _kq_arg in enumerate([${args.join(', ')}]):
    try:
        _kq_line = "=" + _kq_json.dumps(${snake}(_kq_arg))
    except Exception as _kq_e:
        _kq_line = "!" + _kq_json.dumps(type(_kq_e).__name__ + ": " + str(_kq_e))
    print("\\n${marker}:" + str(_kq_i) + _kq_line)
`;
    },
    javascript: () => {
      const args = inputs.map((i) => (kind === 'int-to-strings' ? String(parseInt(i, 10)) : literal(i)));
      return `${code}
;[${args.join(', ')}].forEach((kqArg, kqI) => {
  let kqLine;
  try { kqLine = "=" + (JSON.stringify(${camel}(kqArg)) ?? "null"); }
  catch (e) { kqLine = "!" + JSON.stringify(String(e)); }
  console.log("\\n${marker}:" + kqI + kqLine);
});
`;
    },
    typescript: () => source.javascript(),
    java: () => {
      const calls = inputs
        .map(
          (input, i) => `        try { System.out.println("\\n${marker}:${i}=" + kqJson(new Solution().${camel}(${typedArgs(kind, input, 'java')}))); }
        catch (Throwable e) { System.out.println("\\n${marker}:${i}!" + kqQuote(e.toString())); }`
        )
        .join('\n');
      return `${code.replace(/public\s+((?:final\s+)?class\s+Solution\b)/, '$1')}

class Main {${JAVA_JSON}
    public static void main(String[] args) {
${calls}
    }
}
`;
    },
    cpp: () => {
      const calls = inputs
        .map(
          (input, i) => `    try { auto kqV = Solution().${camel}(${typedArgs(kind, input, 'cpp')}); std::cout << "\\n${marker}:${i}=" << kqJson(kqV) << std::endl; }
    catch (const std::exception& e) { std::cout << "\\n${marker}:${i}!" << kqJson(std::string(e.what())) << std::endl; }`
        )
        .join('\n');
      return `${code}
${CPP_JSON}
#include <exception>
int main() {
${calls}
    return 0;
}
`;
    },
    c: () => {
      const calls = inputs
        .map((input, i) => {
          const args = typedArgs(kind, input, 'c');
          if (kind === 'permissions') {
            return `    { int kqV = ${camel}(${args}); printf("\\n${marker}:${i}=%s\\n", kqV ? "true" : "false"); fflush(stdout); }`;
          }
          return `    { int kqN = 0; char** kqV = ${camel}(${args}, &kqN); printf("\\n${marker}:${i}="); kqList(kqV, kqN); printf("\\n"); fflush(stdout); }`;
        })
        .join('\n');
      return `${code}
${C_JSON}
int main(void) {
${calls}
    return 0;
}
`;
    },
  };

  return {
    source: source[language](),
    read: (stdout) => {
      const values: (string | null)[] = inputs.map(() => null);
      const errors: (string | null)[] = inputs.map(() => null);
      const printed: string[] = [];
      for (const line of stdout.replace(/\r\n/g, '\n').split('\n')) {
        const match = line.startsWith(`${marker}:`)
          ? /^(\d+)([=!])(.*)$/.exec(line.slice(marker.length + 1))
          : null;
        if (!match) {
          printed.push(line);
        } else if (match[2] === '=') {
          values[Number(match[1])] = match[3];
        } else {
          errors[Number(match[1])] = JSON.parse(match[3]);
        }
      }
      return { values, errors, printed: printed.join('\n').trim() };
    },
  };
}

/** Compares as JSON values, so spacing and quoting style never matter. */
export function sameValue(actual: string | null, expected: string): boolean {
  if (actual === null) return false;
  try {
    return JSON.stringify(JSON.parse(actual)) === JSON.stringify(JSON.parse(expected));
  } catch {
    return actual.trim() === expected.trim();
  }
}
