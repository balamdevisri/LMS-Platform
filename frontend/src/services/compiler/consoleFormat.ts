/** Formats values the way Node's console.log does, for the common cases. */
const MAX_WIDTH = 72;

const isIdentifier = (key: string) => /^[A-Za-z_$][\w$]*$/.test(key);

const quote = (text: string) => {
  if (!text.includes("'")) return `'${text.replace(/\n/g, '\\n')}'`;
  return JSON.stringify(text);
};

function wrap(open: string, items: string[], close: string, depth: number): string {
  if (items.length === 0) return `${open}${close}`;
  const oneLine = `${open} ${items.join(', ')} ${close}`;
  if (oneLine.length <= MAX_WIDTH && !oneLine.includes('\n')) return oneLine;
  const pad = '  '.repeat(depth + 1);
  return `${open}\n${items.map((i) => pad + i).join(',\n')}\n${'  '.repeat(depth)}${close}`;
}

export function inspectValue(value: unknown, depth = 0, seen: unknown[] = []): string {
  if (typeof value === 'string') return quote(value);
  if (typeof value === 'bigint') return `${value}n`;
  if (Object.is(value, -0)) return '-0';
  if (typeof value === 'function') {
    return value.name ? `[Function: ${value.name}]` : '[Function (anonymous)]';
  }
  if (typeof value !== 'object' || value === null) return String(value);
  if (seen.includes(value)) return '[Circular]';
  if (value instanceof Error) return value.stack ? `${value.name}: ${value.message}` : String(value);
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? 'Invalid Date' : value.toISOString();
  if (value instanceof RegExp) return String(value);
  if (value instanceof Promise) return 'Promise { <pending> }';

  const next = [...seen, value];
  const show = (v: unknown) => inspectValue(v, depth + 1, next);
  if (depth > 2) return Array.isArray(value) ? '[Array]' : '[Object]';

  if (Array.isArray(value)) {
    const items = value.slice(0, 100).map(show);
    if (value.length > 100) items.push(`... ${value.length - 100} more items`);
    return wrap('[', items, ']', depth);
  }
  if (value instanceof Map) {
    return wrap(`Map(${value.size}) {`, [...value].map(([k, v]) => `${show(k)} => ${show(v)}`), '}', depth);
  }
  if (value instanceof Set) {
    return wrap(`Set(${value.size}) {`, [...value].map(show), '}', depth);
  }
  const name = Object.getPrototypeOf(value)?.constructor?.name;
  const prefix = name && name !== 'Object' ? `${name} {` : '{';
  const items = Object.entries(value).map(
    ([k, v]) => `${isIdentifier(k) ? k : quote(k)}: ${show(v)}`
  );
  return wrap(prefix, items, '}', depth);
}

export function formatConsoleArgs(args: unknown[]): string {
  const rest = [...args];
  let head = '';
  if (typeof rest[0] === 'string' && /%[sdifjoO%]/.test(rest[0]) && rest.length > 1) {
    head = (rest.shift() as string).replace(/%([sdifjoO%])/g, (token, kind) => {
      if (kind === '%') return '%';
      if (rest.length === 0) return token;
      const arg = rest.shift();
      if (kind === 'd') return String(Number(arg));
      if (kind === 'i') return String(parseInt(String(arg), 10));
      if (kind === 'f') return String(parseFloat(String(arg)));
      if (kind === 'j') return JSON.stringify(arg);
      return typeof arg === 'string' ? arg : inspectValue(arg);
    });
  }
  const tail = rest.map((a) => (typeof a === 'string' ? a : inspectValue(a))).join(' ');
  return head && tail ? `${head} ${tail}` : head || tail;
}
