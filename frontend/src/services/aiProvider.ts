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
      language_style: opts.languageStyle || 'en',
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
  generateFlashcards(lessonId: string, lessonTitle: string): Promise<AIFlashcard[]>;
  generateQuizByType(lessonId: string, lessonTitle: string, type: 'mcq' | 'tf' | 'fib' | 'coding'): Promise<PracticeQuestion[]>;
  getWeakTopicAnalysis(userId: string): Promise<WeakTopicItem[]>;
}

class MockAIProvider implements AIProvider {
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

  async generateSummary(_lessonId: string, lessonTitle: string, _content: string): Promise<LessonSummary> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    
    return {
      keyConcepts: [
        `Core architectures of ${lessonTitle}.`,
        'Safe parameter values and system directory hierarchies.',
        'Analyzing standard outputs and diagnosing error exceptions.'
      ],
      importantPoints: [
        'Always check permissions using ls -la before executing local shell scripts.',
        'Redirect stderr streams using 2> to log error files separately.',
        'Staging and committing files helps maintain clean version histories.'
      ],
      commonMistakes: [
        'Bypassing system call interfaces unnecessarily.',
        'Executing shell scripts with elevated sudo permissions unless required.'
      ],
      revisionNotes: [
        'Run man <command> (e.g. man chmod) to look up options and parameters.',
        'Inspect trace logs with strace to audit system requests.'
      ],
      learningObjectives: [
        `Identify system calls and layer boundaries in ${lessonTitle}.`,
        'Verify configurations using local virtual terminal sandboxes.',
        'Troubleshoot network parameters and script loops.'
      ],
      formulaSheet: [
        'DAC Permissions Octal Model: Read (4) + Write (2) + Execute (1)',
        'Redirections: > (Overwrite), >> (Append), 2> (Error redirect), &> (All outputs)',
        'Git Cycle: git add (Index) -> git commit (Local DB) -> git push (Remote server)'
      ]
    };
  }

  async generatePracticeQuestions(_lessonId: string, lessonTitle: string, _content: string): Promise<PracticeQuestion[]> {
    await new Promise((resolve) => setTimeout(resolve, 600));

    return [
      {
        id: 'pq_1',
        type: 'mcq',
        difficulty: 'Beginner',
        question: `What is the primary utility of ${lessonTitle}?`,
        options: ['Automating workflows', 'Understanding key architectures', 'Consuming network data', 'Structuring file metadata'],
        answer: 'Understanding key architectures',
        explanation: 'Acquiring an architectural understanding is the first step towards configuring safe system environments.'
      },
      {
        id: 'pq_2',
        type: 'tf',
        difficulty: 'Beginner',
        question: `True or False: System commands run in Ring 0 supervisor mode at all times.`,
        options: ['True', 'False'],
        answer: 'False',
        explanation: 'User space utilities run in Ring 3 (restricted mode). Only the core kernel runs in Ring 0 supervisor mode.'
      },
      {
        id: 'pq_3',
        type: 'fib',
        difficulty: 'Intermediate',
        question: `The command used to alter file and directory permissions in Linux is ______.`,
        answer: 'chmod',
        explanation: 'The `chmod` command (change mode) modifies permission access rights for owners, groups, and others.'
      },
      {
        id: 'pq_4',
        type: 'coding',
        difficulty: 'Advanced',
        question: `Write a bash command that prints the time complexity of compiling an app.`,
        answer: 'time make build',
        explanation: 'Prepending `time` to any command measures real, user, and sys CPU elapsed execution times.'
      }
    ];
  }

  async generateQuizByType(_lessonId: string, _lessonTitle: string, type: 'mcq' | 'tf' | 'fib' | 'coding'): Promise<PracticeQuestion[]> {
    await new Promise((resolve) => setTimeout(resolve, 600));
    
    if (type === 'mcq') {
      return [
        {
          id: `mcq_1_${Date.now()}`,
          type: 'mcq',
          difficulty: 'Intermediate',
          question: `Which permission octal code represents read and write access for the owner, and read-only for others?`,
          options: ['chmod 644', 'chmod 755', 'chmod 600', 'chmod 444'],
          answer: 'chmod 644',
          explanation: '6 (read+write) for owner, 4 (read) for group, and 4 (read) for others.'
        },
        {
          id: `mcq_2_${Date.now()}`,
          type: 'mcq',
          difficulty: 'Beginner',
          question: `What does the -m flag in 'git commit -m' represent?`,
          options: ['Metadata', 'Module selector', 'Message description', 'Master branch'],
          answer: 'Message description',
          explanation: 'The -m option allows you to supply a description text directly on the command line.'
        }
      ];
    } else if (type === 'tf') {
      return [
        {
          id: `tf_1_${Date.now()}`,
          type: 'tf',
          difficulty: 'Beginner',
          question: `True or False: The '.git' directory can be deleted without losing local commit history.`,
          options: ['True', 'False'],
          answer: 'False',
          explanation: 'The hidden .git folder contains the entire database of commit records. Deleting it completely destroys local history.'
        }
      ];
    } else if (type === 'fib') {
      return [
        {
          id: `fib_1_${Date.now()}`,
          type: 'fib',
          difficulty: 'Intermediate',
          question: `In a Unix pipeline, the output of one command is redirected to the input of another using the ______ character.`,
          answer: '|',
          explanation: 'The pipe character (|) channels standard output of the left command to the standard input of the right command.'
        }
      ];
    } else {
      return [
        {
          id: `code_1_${Date.now()}`,
          type: 'coding',
          difficulty: 'Advanced',
          question: `Write a simple command to stage all modified and deleted files in Git.`,
          answer: 'git add -A',
          explanation: 'The -A or --all flag stages all changes, including untracked, modified, and deleted files.'
        }
      ];
    }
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

  async generateFlashcards(_lessonId: string, _lessonTitle: string): Promise<AIFlashcard[]> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return [
      { id: 'fc_1', term: 'Kernel space', definition: 'The protected high-privilege Ring 0 memory area where the core operating system executes.' },
      { id: 'fc_2', term: 'User space', definition: 'The restricted Ring 3 execution workspace allocated for standard customer applications.' },
      { id: 'fc_3', term: 'System Call', definition: 'The controlled API CPU entry point that lets user programs request hardware actions.' },
      { id: 'fc_4', term: 'SELinux', definition: 'Mandatory Access Control security engine that restricts operations even for root users.' },
      { id: 'fc_5', term: 'strace', definition: 'A utility that monitors and logs system call triggers executed by a process.' },
    ];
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

export const mockAIProvider = new MockAIProvider();
