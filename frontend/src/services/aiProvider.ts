import { apiClient } from '@/services/apiClient';
import { askAiTutor } from '@/services/aiTutorService';

/** Real RAG tutor call. Question always leads; lesson is only context. */
async function askRealTutor(question: string, opts: { lessonTitle?: string; lessonContent?: string; courseTitle?: string; languageStyle?: string; mode?: string; history?: AIChatMessage[] } = {}): Promise<string> {
  try {
    const { answer, sources } = await askAiTutor({
      question,
      lesson_title: opts.lessonTitle || '',
      lesson_content: (opts.lessonContent || '').slice(0, 6000),
      mode: opts.mode || 'tutor',
      language_style: opts.languageStyle === 'te' || opts.languageStyle === 'simple_telugu_mix' ? 'simple_telugu_mix' : 'english',
      history: (opts.history || []).slice(-8).map((m) => ({ role: m.sender === 'user' ? 'user' as const : 'assistant' as const, text: m.text.slice(0, 1500) })),
      use_rag: true,
      trainer: true,
    });
    const src = sources?.length ? `\n\n📚 Sources: ${sources.map((s) => `[${s.index}] ${s.courseTitle} › ${s.lessonTitle}`).join(' · ')}` : '';
    return answer + src;
  } catch {
    return '⚠️ AI Tutor ki connect avvaledu (backend waking up ayyundochu). Konchem aagi malli adugu.';
  }
}

export interface AIChatMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  timestamp: string;
}

export interface LessonSummary {
  keyConcepts: string[];
  importantPoints: string[];
  commonMistakes: string[];
  revisionNotes: string[];
  learningObjectives: string[];
  formulaSheet?: string[];
}

export interface PracticeQuestion {
  id: string;
  type: 'mcq' | 'tf' | 'fib' | 'coding' | 'scenario';
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  question: string;
  options?: string[]; // for mcq & tf
  answer: string;
  explanation: string;
}

export interface InterviewPrepQuestion {
  id: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  question: string;
  sampleAnswer: string;
}

export interface SmartRecommendations {
  reviewLessons: Array<{ id: string; title: string }>;
  nextLessons: Array<{ id: string; title: string }>;
  relatedTopics: string[];
  practiceSuggestions: string[];
}

export interface AIFlashcard {
  id: string;
  term: string;
  definition: string;
}

export interface WeakTopicItem {
  topic: string;
  score: number;
  timeSpentMins: number;
  struggleReason: string;
  remedyAction: string;
}

export interface AIProvider {
  sendMessage(
    message: string,
    history: AIChatMessage[],
    context: {
      courseId: string;
      courseTitle: string;
      moduleId?: string;
      moduleTitle?: string;
      topicId?: string;
      topicTitle?: string;
      lessonId?: string;
      lessonTitle?: string;
      lessonType?: string;
      lessonContent?: string;
    }
  ): Promise<string>;

  generateSummary(lessonId: string, lessonTitle: string, content: string): Promise<LessonSummary>;
  generatePracticeQuestions(lessonId: string, lessonTitle: string, content: string): Promise<PracticeQuestion[]>;
  generateInterviewPrep(lessonId: string, lessonTitle: string, content: string): Promise<InterviewPrepQuestion[]>;
  generateRecommendations(
    lessonId: string,
    lessonTitle: string,
    completedUnitIds: string[]
  ): Promise<SmartRecommendations>;
  
  // Newly Added Capabilities
  generateTeluguExplanation(lessonTitle: string, content: string): Promise<string>;
  generateEnglishExplanation(lessonTitle: string, content: string): Promise<string>;
  generateBeginnerExplanation(lessonTitle: string, content: string): Promise<string>;
  generateAdvancedExplanation(lessonTitle: string, content: string): Promise<string>;
  generateExamplesExplanation(lessonTitle: string, content: string): Promise<string>;
  generateFlashcards(lessonId: string, lessonTitle: string, content?: string): Promise<AIFlashcard[]>;
  generateQuizByType(lessonId: string, lessonTitle: string, type: 'mcq' | 'tf' | 'fib' | 'coding', content?: string): Promise<PracticeQuestion[]>;
  getWeakTopicAnalysis(userId: string): Promise<WeakTopicItem[]>;
}


/* ---- Real study tools: RAG tutor JSON first, deterministic lesson-content fallback ---- */
const cleanText=(c='')=>c.replace(/!\[[^\]]*\]\([^)]*\)/g,' ').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/[#>*_`|]/g,' ').replace(/\s+/g,' ').trim();
const sentencesOf=(c='')=>cleanText(c).split(/(?<=[.!?])\s+/).map(x=>x.trim()).filter(x=>x.length>35&&x.length<320);
const headingsOf=(c='')=>[...c.matchAll(/^#{1,4}\s+(.+)$/gm)].map(m=>cleanText(m[1])).filter(x=>x.length>2&&x.length<90);
const termsOf=(c='',title='')=>{const t=[...c.matchAll(/\*\*([^*]{2,60})\*\*/g)].map(m=>cleanText(m[1]));const h=headingsOf(c);return [...new Set([...t,...h,title].filter(Boolean))].slice(0,12);};
const codeLinesOf=(c='')=>[...c.matchAll(/```[\w-]*\n([\s\S]*?)```/g)].flatMap(m=>m[1].split('\n')).map(x=>x.trim()).filter(x=>x.length>3&&x.length<140).slice(0,8);
const uniq=(a:string[],n:number)=>[...new Set(a.map(x=>x.trim()).filter(Boolean))].slice(0,n);
async function askStudyJson<T>(task:string,lessonTitle:string,content:string):Promise<T>{
  const {answer}=await askAiTutor({question:`${task}\nLesson: "${lessonTitle}". Use ONLY the lesson content provided and retrieved KaizenQ context. Return ONLY valid JSON, no markdown fences, no extra text.`,lesson_title:lessonTitle,lesson_content:(content||'').slice(0,6000),mode:'tutor',use_rag:true,trainer:false});
  const raw=answer.replace(/```(?:json)?/gi,'').trim();const a=raw.indexOf('{'),b=raw.lastIndexOf('}');
  if(a<0||b<=a)throw new Error('no-json');return JSON.parse(raw.slice(a,b+1)) as T;
}
function fallbackSummary(title:string,content:string):LessonSummary{
  const s=sentencesOf(content),h=headingsOf(content),code=codeLinesOf(content);
  if(!s.length&&!h.length)throw new Error('No lesson content available to summarise yet.');
  const mistakes=s.filter(x=>/avoid|mistake|error|never|do not|don't|careful/i.test(x));
  return{learningObjectives:uniq((h.length?h:[title]).map(x=>`Understand ${x}`),5),
    keyConcepts:uniq([...h,...termsOf(content,title)],6),
    importantPoints:uniq(s.slice(0,6),6),
    commonMistakes:uniq(mistakes.length?mistakes:[`Re-read the ${title} examples before applying them; check each step against the lesson.`],4),
    revisionNotes:uniq(s.slice(6,11).length?s.slice(6,11):s.slice(0,4),5),
    formulaSheet:code};
}
function fallbackFlashcards(title:string,content:string):AIFlashcard[]{
  const s=sentencesOf(content),terms=termsOf(content,title);
  const cards=terms.map((term,i)=>{const sent=s.find(x=>x.toLowerCase().includes(term.toLowerCase().split(' ')[0]))||s[i%s.length];return sent?{id:`fc_${i+1}`,term,definition:sent}:null;}).filter(Boolean) as AIFlashcard[];
  if(cards.length)return cards.slice(0,8);
  if(s.length)return s.slice(0,6).map((x,i)=>({id:`fc_${i+1}`,term:`${title} — key point ${i+1}`,definition:x}));
  throw new Error('No lesson content available for flashcards yet.');
}
function fallbackQuiz(title:string,content:string,type:'mcq'|'tf'|'fib'|'coding'):PracticeQuestion[]{
  const s=sentencesOf(content),terms=termsOf(content,title),code=codeLinesOf(content);
  if(!s.length&&!code.length)throw new Error('No lesson content available for a quiz yet.');
  const diff=['Beginner','Intermediate','Advanced'] as const;
  if(type==='coding'){
    const lines=code.length?code:[`// Write a small example demonstrating ${title}`];
    return lines.slice(0,3).map((line,i)=>({id:`code_${i+1}`,type,difficulty:diff[Math.min(i,2)],question:code.length?`From this lesson, write the code line that does this step (${i+1}): explain it in a comment too.`:`Write a small working example demonstrating ${title}.`,answer:line,explanation:`Lesson code: ${line}`}));
  }
  if(type==='tf')return s.slice(0,4).map((x,i)=>({id:`tf_${i+1}`,type,difficulty:diff[i%3],question:`True or False: ${x}`,options:['True','False'],answer:'True',explanation:'This statement is taken directly from the lesson content.'}));
  const usable=terms.filter(t=>s.some(x=>x.toLowerCase().includes(t.toLowerCase())));
  const base=(usable.length?usable:terms).slice(0,4);
  if(!base.length)throw new Error('Not enough key terms in this lesson for a quiz yet.');
  return base.map((term,i)=>{
    const sent=s.find(x=>x.toLowerCase().includes(term.toLowerCase()))||s[i%s.length];
    const blanked=sent.replace(new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i'),'______');
    if(type==='fib')return{id:`fib_${i+1}`,type,difficulty:diff[i%3],question:blanked,answer:term,explanation:sent};
    const distract=uniq([...terms.filter(t=>t!==term),title,'None of these'],3);
    const options=uniq([...distract.slice(0,3),term,'None of these'],4).sort((a,b)=>(a.length+b.length)%3-1);
    return{id:`mcq_${i+1}`,type:'mcq' as const,difficulty:diff[i%3],question:`Which term completes this lesson statement? ${blanked}`,options,answer:term,explanation:sent};
  });
}
const strArr=(v:unknown,n:number)=>Array.isArray(v)?uniq(v.filter(x=>typeof x==='string') as string[],n):[];

class RealAIProvider implements AIProvider {
  async sendMessage(
    message: string,
    history: AIChatMessage[],
    context: {
      courseId: string;
      courseTitle: string;
      moduleId?: string;
      moduleTitle?: string;
      topicId?: string;
      topicTitle?: string;
      lessonId?: string;
      lessonTitle?: string;
      lessonType?: string;
      lessonContent?: string;
    }
  ): Promise<string> {
    return askRealTutor(message, {
      lessonTitle: context.lessonTitle,
      lessonContent: context.lessonContent,
      courseTitle: context.courseTitle,
      history,
    });
  }

  async generateTeluguExplanation(lessonTitle: string, content: string): Promise<string> {
    return askRealTutor(`Explain "${lessonTitle}" in simple Telugu mixed with English, step by step with a real-world example.`, { lessonTitle, lessonContent: content, languageStyle: 'te' });
  }

  async generateEnglishExplanation(lessonTitle: string, content: string): Promise<string> {
    return askRealTutor(`Explain "${lessonTitle}" clearly in simple English, step by step.`, { lessonTitle, lessonContent: content });
  }

  async generateBeginnerExplanation(lessonTitle: string, content: string): Promise<string> {
    return askRealTutor(`Explain "${lessonTitle}" for a complete beginner with a simple analogy and example.`, { lessonTitle, lessonContent: content, mode: 'explain_simple' });
  }

  async generateAdvancedExplanation(lessonTitle: string, content: string): Promise<string> {
    return askRealTutor(`Explain "${lessonTitle}" in advanced depth: architecture, internals, trade-offs.`, { lessonTitle, lessonContent: content });
  }

  async generateExamplesExplanation(lessonTitle: string, content: string): Promise<string> {
    return askRealTutor(`Give practical real-world examples of "${lessonTitle}" with short code where helpful.`, { lessonTitle, lessonContent: content, mode: 'explain_simple' });
  }

  async generateSummary(_lessonId: string, lessonTitle: string, content: string): Promise<LessonSummary> {
    try {
      const r = await askStudyJson<any>('Create study notes JSON with keys learningObjectives,keyConcepts,importantPoints,commonMistakes,revisionNotes,formulaSheet; each an array of 3-6 short strings (formulaSheet: commands/formulas from lesson, [] if none).', lessonTitle, content);
      const out: LessonSummary = { learningObjectives: strArr(r.learningObjectives,6), keyConcepts: strArr(r.keyConcepts,6), importantPoints: strArr(r.importantPoints,6), commonMistakes: strArr(r.commonMistakes,4), revisionNotes: strArr(r.revisionNotes,5), formulaSheet: strArr(r.formulaSheet,8) };
      if (out.keyConcepts.length && out.importantPoints.length) return out;
      throw new Error('incomplete');
    } catch { return fallbackSummary(lessonTitle, content); }
  }

  async generatePracticeQuestions(lessonId: string, lessonTitle: string, content: string): Promise<PracticeQuestion[]> {
    return this.generateQuizByType(lessonId, lessonTitle, 'mcq', content);
  }

  async generateQuizByType(_lessonId: string, lessonTitle: string, type: 'mcq' | 'tf' | 'fib' | 'coding', content = ''): Promise<PracticeQuestion[]> {
    try {
      const spec = type==='mcq' ? '4 MCQ, each options array of exactly 4, answer exactly one option'
        : type==='tf' ? '4 true/false, options ["True","False"], answer "True" or "False"'
        : type==='fib' ? '4 fill-in-the-blank with ______ in question, short answer'
        : '3 coding tasks, answer is sample code';
      const r = await askStudyJson<any>(`Create quiz JSON {"questions":[{question,options,answer,explanation,difficulty}]} with ${spec}. difficulty Beginner|Intermediate|Advanced.`, lessonTitle, content);
      const qs = (Array.isArray(r.questions)?r.questions:[]).map((q:any,i:number)=>({
        id:`${type}_${i+1}`, type, difficulty:['Beginner','Intermediate','Advanced'].includes(q.difficulty)?q.difficulty:'Beginner',
        question:String(q.question||''), options:Array.isArray(q.options)?q.options.map(String):(type==='tf'?['True','False']:undefined),
        answer:String(q.answer||''), explanation:String(q.explanation||'See the lesson content.'),
      })).filter((q:PracticeQuestion)=>q.question&&q.answer&&(type!=='mcq'||(q.options?.length===4&&q.options.includes(q.answer))));
      if (qs.length>=2) return qs.slice(0,5);
      throw new Error('incomplete');
    } catch { return fallbackQuiz(lessonTitle, content, type); }
  }

  async generateInterviewPrep(_lessonId: string, lessonTitle: string, _content: string): Promise<InterviewPrepQuestion[]> {
    await new Promise((resolve) => setTimeout(resolve, 500));

    return [
      {
        id: 'int_1',
        difficulty: 'Beginner',
        question: `What is the significance of the ${lessonTitle} topic?`,
        sampleAnswer: `It establishes the fundamental architectures that prevent misconfigurations in production systems and allows software developers to debug execution processes.`
      },
      {
        id: 'int_2',
        difficulty: 'Intermediate',
        question: `Explain how you would troubleshoot a pipeline error related to ${lessonTitle}.`,
        sampleAnswer: 'Isolate each command block, run standard checks on variables, verify permissions, and redirect stderr to a file to examine crash stacks.'
      }
    ];
  }

  async generateRecommendations(
    _lessonId: string,
    lessonTitle: string,
    completedUnitIds: string[]
  ): Promise<SmartRecommendations> {
    try {
      const res = await apiClient.post('/ai/recommendations', {
        careerGoal: 'DevOps & Full Stack Cloud Engineer',
        completedCourseIds: completedUnitIds,
        interests: [lessonTitle, 'DevOps', 'Cloud', 'Java', 'Linux'],
      });
      if (res.data?.success && res.data?.data?.recommendations) {
        const recs = res.data.data.recommendations;
        const nextSteps = res.data.data.nextSteps || [];
        return {
          reviewLessons: recs.slice(0, 2).map((r: any) => ({ id: r.courseId, title: r.title })),
          nextLessons: recs.slice(2, 4).map((r: any) => ({ id: r.courseId, title: r.title })),
          relatedTopics: ['Cloud Architecture', 'Linux Internals', 'CI/CD Automation'],
          practiceSuggestions: nextSteps.length > 0 ? nextSteps : [
            'Inspect system call traces and verify memory limits',
            'Publish project to GitHub and update Portfolio'
          ]
        };
      }
    } catch {
      // Fallback
    }

    await new Promise((resolve) => setTimeout(resolve, 500));

    return {
      reviewLessons: [
        { id: 'linux-intro', title: '1.1 UNIX Shell Foundations' },
        { id: 'file-rights', title: '1.2 File Rights and Access Octals' }
      ],
      nextLessons: [
        { id: 'automation-cron', title: '2.1 Process Automation with Cron & Systemd' },
        { id: 'bash-loops', title: '2.2 Writing Bash Control Loops' }
      ],
      relatedTopics: ['File System Standards', 'Virtual Address Spaces', 'Process Signal Handling'],
      practiceSuggestions: [
        'Inspect file parameters using ls -la /etc.',
        'Run strace on basic operations to inspect system call counts.'
      ]
    };
  }

  async generateFlashcards(_lessonId: string, lessonTitle: string, content = ''): Promise<AIFlashcard[]> {
    try {
      const r = await askStudyJson<any>('Create flashcards JSON {"cards":[{term,definition}]} with 6-8 cards from key concepts in this lesson. Definitions one clear sentence.', lessonTitle, content);
      const cards=(Array.isArray(r.cards)?r.cards:[]).map((c:any,i:number)=>({id:`fc_${i+1}`,term:String(c.term||''),definition:String(c.definition||'')})).filter((c:AIFlashcard)=>c.term&&c.definition);
      if(cards.length>=3)return cards.slice(0,8);
      throw new Error('incomplete');
    } catch { return fallbackFlashcards(lessonTitle, content); }
  }

  async getWeakTopicAnalysis(_userId: string): Promise<WeakTopicItem[]> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return [
      {
        topic: 'Linux POSIX ACLs',
        score: 65,
        timeSpentMins: 45,
        struggleReason: 'Struggled with calculating correct permissions for nested directories.',
        remedyAction: 'Study Concentric Security Rings module and practice octal calculations.'
      },
      {
        topic: 'Git Conflict Resolution',
        score: 70,
        timeSpentMins: 38,
        struggleReason: 'Got confused during fast-forward rebases and marker edits.',
        remedyAction: 'Review Git & GitHub Mastery Module 3 and launch simulated conflict sandbox.'
      },
      {
        topic: 'SQL Nested Joins',
        score: 55,
        timeSpentMins: 60,
        struggleReason: 'Subqueries with multiple aggregation steps timed out during database execution.',
        remedyAction: 'Review Advanced SQL Module 4 and run query traces to analyze execution plans.'
      }
    ];
  }
}

export const aiProvider = new RealAIProvider();
/** @deprecated name kept for existing imports; this is the real RAG-backed provider. */
export const mockAIProvider = aiProvider;
