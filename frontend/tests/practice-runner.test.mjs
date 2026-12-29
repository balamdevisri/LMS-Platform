import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildHarness, canTest, sameValue } from '../src/services/practice/testHarness.ts';
import { formatConsoleArgs } from '../src/services/compiler/consoleFormat.ts';
import { prepareForWandbox } from '../src/services/compiler/cloudRunner.ts';

const FIZZ = 'fizzbuzz-challenge';
const PERM = 'permissions-validator-challenge';
const LOGS = 'log-filter-challenge';
const permInputs = [
  '{ "octal": "750", "userRole": "group", "operation": "read" }',
  '{ "octal": "750", "userRole": "others", "operation": "execute" }',
];
const logInputs = [
  '{ "logs": ["[INFO] a", "[ERROR] say \\"hi\\""], "filterKeyword": "ERROR" }',
  '{ "logs": ["[INFO] a"], "filterKeyword": "ERROR" }',
];
const logExpected = ['["[ERROR] say \\"hi\\""]', '[]'];

const dir = mkdtempSync(join(tmpdir(), 'kq-harness-'));
const commands = {
  python: (file) => ['python', [file]],
  javascript: (file) => [process.execPath, [file]],
  java: (file) => ['java', [file]],
};
const files = { python: 'main.py', javascript: 'main.cjs', java: 'Main.java' };
const installed = (lang) =>
  lang === 'javascript' || spawnSync(lang, ['--version']).status === 0;

function run(challenge, lang, code, inputs) {
  const harness = buildHarness(challenge, lang, code, inputs);
  const source = lang === 'java' ? harness.source.replace(/^class Main/m, 'class Main') : harness.source;
  const file = join(dir, files[lang]);
  writeFileSync(file, source);
  const [cmd, args] = commands[lang](file);
  const out = spawnSync(cmd, args, { encoding: 'utf8' });
  return { ...harness.read(out.stdout), stderr: out.stderr };
}

test('python: a correct FizzBuzz passes and prints are kept apart', { skip: !installed('python') }, () => {
  const code = `def fizz_buzz(n):
    print("working")
    return ["FizzBuzz" if i % 15 == 0 else "Fizz" if i % 3 == 0 else "Buzz" if i % 5 == 0 else str(i) for i in range(1, n + 1)]`;
  const { values, printed } = run(FIZZ, 'python', code, ['5', '1']);
  assert.ok(sameValue(values[0], '["1","2","Fizz","4","Buzz"]'));
  assert.ok(sameValue(values[1], '["1"]'));
  assert.match(printed, /working/);
});

test('python: code that only mentions the right words no longer passes', { skip: !installed('python') }, () => {
  const { values } = run(FIZZ, 'python', 'def fizz_buzz(n):\n    # fizz buzz %\n    return []', ['5']);
  assert.equal(sameValue(values[0], '["1","2","Fizz","4","Buzz"]'), false);
});

test('python: a crash in one case is reported and the next case still runs', { skip: !installed('python') }, () => {
  const code = 'def fizz_buzz(n):\n    if n == 5: raise ValueError("oops")\n    return ["1"]';
  const { values, errors } = run(FIZZ, 'python', code, ['5', '1']);
  assert.equal(errors[0], 'ValueError: oops');
  assert.equal(values[1], '["1"]');
});

test('javascript: JSON string inputs reach the function as strings', () => {
  const code = `function isAuthorized(json) {
    const r = JSON.parse(json);
    const digit = Number(r.octal[{ owner: 0, group: 1, others: 2 }[r.userRole]]);
    return (digit & { read: 4, write: 2, execute: 1 }[r.operation]) !== 0;
  }`;
  assert.deepEqual(run(PERM, 'javascript', code, permInputs).values, ['true', 'false']);
});

test('java: typed arguments, lists and quotes survive the round trip', { skip: !installed('java') }, () => {
  const code = `import java.util.*;
public class Solution {
    public List<String> filterLogs(List<String> logs, String filterKeyword) {
        List<String> result = new ArrayList<>();
        for (String l : logs) if (l.contains(filterKeyword)) result.add(l);
        return result;
    }
}`;
  // "java File.java" launches the first class, so put the driver class first.
  const harness = buildHarness(LOGS, 'java', code, logInputs);
  const cut = harness.source.indexOf('\nclass Main {');
  const [imports, body] = [code.split('\n')[0], harness.source.slice(code.split('\n')[0].length, cut)];
  const file = join(dir, 'Main.java');
  writeFileSync(file, `${imports}\n${harness.source.slice(cut)}\n${body}`);
  const out = spawnSync('java', [file], { encoding: 'utf8' });
  const { values } = harness.read(out.stdout);
  assert.equal(out.stderr, '');
  values.forEach((v, i) => assert.ok(sameValue(v, logExpected[i]), `${v} vs ${logExpected[i]}`));
});

test('only languages with a driver can be judged', () => {
  assert.equal(canTest(FIZZ, 'python'), true);
  assert.equal(canTest(FIZZ, 'ruby'), false);
  assert.equal(canTest('unknown', 'python'), false);
});

test('console output looks like Node', () => {
  assert.equal(formatConsoleArgs(['a', 1, [1, 'x'], { ok: true }]), "a 1 [ 1, 'x' ] { ok: true }");
  assert.equal(formatConsoleArgs(['%s is %d', 'n', 4]), 'n is 4');
  const loop = {};
  loop.self = loop;
  assert.equal(formatConsoleArgs([loop]), '{ self: [Circular] }');
});

test('public Java classes are made compilable for Wandbox', () => {
  assert.equal(prepareForWandbox('public class Main {}', 'java'), 'class Main {}');
  assert.equal(prepareForWandbox('public class Main {}', 'csharp'), 'public class Main {}');
});
