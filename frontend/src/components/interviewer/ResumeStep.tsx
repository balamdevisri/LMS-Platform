import React, { useRef, useState } from 'react';
import { ChevronDown, FileText, Loader2, UploadCloud, X } from 'lucide-react';

export interface ResumeField {
  key: string;
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}

interface ResumeStepProps {
  fileName: string;
  reading: boolean;
  error: string;
  text: string;
  skills: string[];
  projectCount: number;
  fields: ResumeField[];
  inputClass: string;
  onFile: (file: File) => void;
  onText: (text: string) => void;
  onRemove: () => void;
}

const link = 'min-h-11 text-sm font-semibold text-indigo-700 hover:underline dark:text-indigo-300';

/** Resume upload, by click, drop or paste, with what we read from it. */
export const ResumeStep: React.FC<ResumeStepProps> = ({
  fileName, reading, error, text, skills, projectCount, fields, inputClass, onFile, onText, onRemove,
}) => {
  const input = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [paste, setPaste] = useState(false);
  const ready = text.trim().length >= 40;
  const pasteOpen = paste || !!error;

  return (
    <div className="space-y-3">
      <input ref={input} type="file" accept=".pdf,.txt,.md" className="hidden" aria-label="Upload resume"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ''; // so the same file can be chosen again
          if (file) onFile(file);
        }} />
      {ready && !reading ? (
        <div className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-3 dark:bg-emerald-500/10">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white"><FileText size={20} /></span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold text-slate-900 dark:text-white">{fileName || 'Pasted resume'}</span>
            <span className="block text-sm text-emerald-800 dark:text-emerald-300">
              {skills.length} {skills.length === 1 ? 'skill' : 'skills'} and {projectCount} {projectCount === 1 ? 'project' : 'projects'} found
            </span>
          </span>
          <button type="button" className={`${link} px-1`} onClick={() => input.current?.click()}>Replace</button>
          <button type="button" aria-label="Remove resume" onClick={() => { setPaste(false); onRemove(); }}
            className="flex h-11 w-9 items-center justify-center rounded-xl text-slate-600 hover:bg-emerald-100 dark:text-slate-300 dark:hover:bg-emerald-500/20"><X size={18} /></button>
        </div>
      ) : (
        <button type="button" disabled={reading} onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); const file = e.dataTransfer.files?.[0]; if (file) onFile(file); }}
          className={`flex w-full flex-col items-center gap-1 rounded-2xl border-2 border-dashed px-4 py-6 text-center transition-colors ${dragging
            ? 'border-indigo-600 bg-indigo-100 dark:border-indigo-400 dark:bg-indigo-500/25'
            : 'border-indigo-300 bg-indigo-50/70 hover:bg-indigo-100 dark:border-indigo-500/50 dark:bg-indigo-500/10 dark:hover:bg-indigo-500/20'}`}>
          {reading
            ? <Loader2 className="h-7 w-7 animate-spin text-indigo-600 dark:text-indigo-300" />
            : <UploadCloud className="h-7 w-7 text-indigo-600 dark:text-indigo-300" />}
          <span className="font-semibold text-slate-900 dark:text-white">
            {reading ? `Reading ${fileName}` : 'Choose your resume or drop it here'}
          </span>
          <span className="text-sm text-slate-600 dark:text-slate-400">PDF or text file, up to 5 MB</span>
        </button>
      )}
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-400">{error}</p>}
      {!ready && !pasteOpen && !reading && (
        <button type="button" className={link} onClick={() => setPaste(true)}>Paste the text instead</button>
      )}
      {pasteOpen && (
        <textarea value={text} onChange={(e) => onText(e.target.value)} rows={5} aria-label="Resume text"
          placeholder="Paste your resume here: skills, projects, experience" className={inputClass} />
      )}
      {ready && !reading && (
        <>
          {skills.length > 0 && (
            <ul className="flex flex-wrap gap-1.5" aria-label="Skills found">
              {skills.slice(0, 10).map((s) => (
                <li key={s} className="rounded-lg bg-slate-100 px-2.5 py-1 text-sm font-medium text-slate-800 dark:bg-slate-800 dark:text-slate-200">{s}</li>
              ))}
              {skills.length > 10 && <li className="px-1 py-1 text-sm text-slate-600 dark:text-slate-400">+{skills.length - 10} more</li>}
            </ul>
          )}
          <details className="group">
            <summary className={`${link} flex cursor-pointer list-none items-center gap-1`}>
              Check and correct what we read <ChevronDown size={16} className="transition-transform group-open:rotate-180" />
            </summary>
            <div className="grid gap-3 pt-1 sm:grid-cols-2">
              {fields.map((f) => (
                <label key={f.key} className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  {f.label}
                  <input value={f.value} onChange={(e) => f.onChange(e.target.value)} placeholder={f.placeholder} className={inputClass} />
                </label>
              ))}
            </div>
          </details>
        </>
      )}
    </div>
  );
};
