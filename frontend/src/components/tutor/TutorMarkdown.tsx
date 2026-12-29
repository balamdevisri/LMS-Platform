import React, { memo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { Check, Copy } from 'lucide-react';
import { copyText } from './copyText';
import '@/styles/markdown.css';

const textOf = (node: any): string => {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  return node?.props?.children ? textOf(node.props.children) : '';
};

const CodeBlock: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const [copied, setCopied] = useState(false);
  const code: any = React.Children.toArray(children)[0];
  const language = String(code?.props?.className || '').match(/language-([\w+-]+)/)?.[1] || 'code';
  return (
    <div className="my-4 overflow-hidden rounded-xl border border-zinc-800 bg-[#0d1117]">
      <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-1.5 text-xs text-zinc-400">
        <span>{language}</span>
        <button
          type="button"
          onClick={async () => {
            if (!(await copyText(textOf(code).replace(/\n$/, '')))) return;
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
          }}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 hover:bg-white/10 hover:text-white"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-[13px] leading-relaxed text-zinc-100">{children}</pre>
    </div>
  );
};

const components: any = {
  p: (p: any) => <p className="my-3 first:mt-0 last:mb-0">{p.children}</p>,
  h1: (p: any) => <h3 className="mb-2 mt-5 text-lg font-semibold first:mt-0">{p.children}</h3>,
  h2: (p: any) => <h3 className="mb-2 mt-5 text-lg font-semibold first:mt-0">{p.children}</h3>,
  h3: (p: any) => <h4 className="mb-1.5 mt-4 font-semibold first:mt-0">{p.children}</h4>,
  ul: (p: any) => <ul className="my-3 list-disc space-y-1.5 pl-5 marker:text-zinc-400">{p.children}</ul>,
  ol: (p: any) => <ol start={p.start} className="my-3 list-decimal space-y-1.5 pl-5 marker:text-zinc-400">{p.children}</ol>,
  a: (p: any) => (
    <a href={p.href} target="_blank" rel="noopener noreferrer" className="text-indigo-600 underline underline-offset-2 dark:text-indigo-400">
      {p.children}
    </a>
  ),
  blockquote: (p: any) => (
    <blockquote className="my-3 border-l-2 border-zinc-300 pl-4 text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">{p.children}</blockquote>
  ),
  table: (p: any) => (
    <div className="my-4 overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">{p.children}</table>
    </div>
  ),
  th: (p: any) => <th className="border-b border-zinc-300 px-2.5 py-2 font-semibold dark:border-zinc-700">{p.children}</th>,
  td: (p: any) => <td className="border-b border-zinc-200 px-2.5 py-2 align-top dark:border-zinc-800">{p.children}</td>,
  pre: CodeBlock,
  code: ({ className, children }: any) =>
    className ? (
      <code className={className}>{children}</code>
    ) : (
      <code className="rounded bg-zinc-200/70 px-1.5 py-0.5 font-mono text-[0.88em] dark:bg-zinc-800 [pre_&]:bg-transparent [pre_&]:p-0">{children}</code>
    ),
};

const remarkPlugins = [remarkGfm];
const rehypePlugins: any = [[rehypeHighlight, { ignoreMissing: true }]];

/** Tutor answers. Memoised so typing in the composer never re-renders old answers. */
export const TutorMarkdown = memo(({ text }: { text: string }) => (
  <div className="break-words text-[15px] leading-7 text-zinc-800 dark:text-zinc-100">
    <ReactMarkdown remarkPlugins={remarkPlugins} rehypePlugins={rehypePlugins} components={components}>
      {text}
    </ReactMarkdown>
  </div>
));
TutorMarkdown.displayName = 'TutorMarkdown';
