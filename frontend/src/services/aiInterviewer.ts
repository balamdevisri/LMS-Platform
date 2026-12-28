// KaizenQ AI Interviewer engine — honest, zero-cost, browser-only.
// Resume text never leaves the browser. Questions come from a curated
// simple-English bank (role core + resume-skill + project). Scoring is a
// transparent rubric: key-point coverage with synonyms + typo tolerance,
// partial credit, and no credit for empty / off-topic answers.

export type InterviewRole =
  | 'ai-engineer' | 'frontend' | 'backend' | 'full-stack'
  | 'data-science' | 'java' | 'python';
export type InterviewLevel = 'beginner' | 'intermediate' | 'advanced';

export interface KeyPoint { label: string; keywords: string[] }
export interface InterviewQuestion {
  id: string;
  topic: string;
  source: 'role' | 'skill' | 'project';
  question: string;      // short, simple English, one concept
  explain: string;       // simpler rephrase, no answer given
  hint: string;          // example-style hint, no answer given
  keyPoints: KeyPoint[]; // rubric
}
export interface AnswerScore {
  score: number; // 0-10
  matched: string[];
  missing: string[];
  feedback: string;
  offTopic: boolean;
}
export interface ResumeProfile { skills: string[]; projects: string[] }

export const ROLES: { id: InterviewRole; label: string }[] = [
  { id: 'ai-engineer', label: 'AI Engineer' },
  { id: 'frontend', label: 'Frontend Developer' },
  { id: 'backend', label: 'Backend Developer' },
  { id: 'full-stack', label: 'Full Stack Developer' },
  { id: 'data-science', label: 'Data Science' },
  { id: 'java', label: 'Java Developer' },
  { id: 'python', label: 'Python Developer' },
];

// ── Skill vocabulary for resume extraction ──────────────────────────────────
const SKILL_ALIASES: Record<string, string[]> = {
  Python: ['python'], Java: ['java'], JavaScript: ['javascript', 'js'],
  TypeScript: ['typescript'], React: ['react', 'reactjs', 'react.js'],
  'Node.js': ['node.js', 'nodejs', 'node'], SQL: ['sql', 'mysql', 'postgresql', 'postgres'],
  MongoDB: ['mongodb', 'mongo'], Firebase: ['firebase'], Git: ['git', 'github'],
  HTML: ['html'], CSS: ['css', 'tailwind'], 'REST API': ['rest api', 'restful', 'api'],
  'Machine Learning': ['machine learning', 'ml'], 'Deep Learning': ['deep learning'],
  'Generative AI': ['generative ai', 'genai', 'gen ai'], LLM: ['llm', 'large language model'],
  RAG: ['rag', 'retrieval augmented'], Pandas: ['pandas'], NumPy: ['numpy'],
  'Spring Boot': ['spring boot', 'spring'], Docker: ['docker'], AWS: ['aws', 'amazon web services'],
  'Data Structures': ['data structures', 'dsa'], OOP: ['oops', 'oop', 'object oriented'],
  DBMS: ['dbms', 'database management'], Excel: ['excel'], 'Power BI': ['power bi'],
  TensorFlow: ['tensorflow'], PyTorch: ['pytorch'], 'scikit-learn': ['scikit-learn', 'sklearn'],
  Express: ['express'], Angular: ['angular'], Vue: ['vue'], Flutter: ['flutter'],
  Django: ['django'], Flask: ['flask'], FastAPI: ['fastapi'],
};

export function extractResumeProfile(text: string): ResumeProfile {
  const lower = ` ${text.toLowerCase()} `;
  const skills = Object.entries(SKILL_ALIASES)
    .filter(([, aliases]) => aliases.some((a) => {
      const esc = a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`(^|[^a-z0-9])${esc}([^a-z0-9]|$)`).test(lower);
    }))
    .map(([skill]) => skill);

  // Projects: lines after a "Projects" heading, or lines that look like
  // "Project Name – description". Keep short clean names only.
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const projects: string[] = [];
  let inProjects = false;
  for (const line of lines) {
    if (/^projects?\b/i.test(line) && line.length < 30) { inProjects = true; continue; }
    if (inProjects && /^(skills|education|experience|certifications|summary|achievements)\b/i.test(line)) break;
    if (inProjects && line.length >= 3 && line.length <= 80) {
      const name = line.replace(/^[-•*·\d.)\s]+/, '').split(/\s[-–—]\s|[|:]|\s-\s/)[0].trim();
      if (name.length >= 3 && name.split(' ').length <= 6 && !projects.includes(name)) projects.push(name);
      if (projects.length >= 4) break;
    }
  }
  return { skills, projects };
}

// ── Question bank: simple English, one concept, explain + hint, rubric ─────
type Q = [topic: string, question: string, explain: string, hint: string, points: [string, string[]][]];
const q = (source: InterviewQuestion['source'], i: number, [topic, question, explain, hint, points]: Q): InterviewQuestion => ({
  id: `${source}-${topic.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${i}`,
  topic, source, question, explain, hint,
  keyPoints: points.map(([label, keywords]) => ({ label, keywords })),
});

const ROLE_QUESTIONS: Record<InterviewRole, Q[]> = {
  'ai-engineer': [
    ['Generative AI', 'What is Generative AI? Give one example.', 'In simple words: what does Generative AI do? Then give one real example.', 'Think of a tool that creates text or images.', [
      ['Creates new content', ['create', 'generate', 'new content', 'produce']],
      ['Learns patterns from data', ['pattern', 'learn', 'data', 'train']],
      ['Valid example', ['chatgpt', 'gemini', 'image', 'text', 'code', 'chatbot']],
    ]],
    ['RAG', 'What is RAG? Why do we use it?', 'RAG helps an AI answer from our own documents. Explain how, and why it is useful.', 'Think: search first, then answer.', [
      ['Retrieval / search documents first', ['retriev', 'search', 'document', 'fetch']],
      ['Answer generated using found context', ['context', 'generate', 'answer', 'llm']],
      ['Reduces wrong answers / hallucination', ['hallucin', 'wrong', 'accurate', 'correct', 'source']],
    ]],
    ['LLM', 'What is an LLM? How does it give an answer?', 'LLM means Large Language Model. Explain in simple words how it replies.', 'Think: it guesses the next word again and again.', [
      ['Trained on large text data', ['train', 'large', 'text', 'data']],
      ['Predicts next token / word', ['predict', 'next word', 'token', 'probability']],
      ['Uses context of the prompt', ['context', 'prompt', 'input']],
    ]],
    ['Embeddings', 'What is an embedding? Where is it used?', 'An embedding turns words into numbers. Why do we do that?', 'Similar meaning should get similar numbers.', [
      ['Text converted to numbers / vector', ['vector', 'number', 'convert']],
      ['Similar meaning = close vectors', ['similar', 'close', 'meaning', 'distance']],
      ['Used in search / RAG', ['search', 'rag', 'recommend', 'similarity']],
    ]],
  ],
  frontend: [
    ['React', 'What is React? Why do we use it?', 'Explain React in simple words. Why do companies use it?', 'Think: small reusable pieces of a page.', [
      ['Library for building UI', ['library', 'ui', 'user interface', 'frontend']],
      ['Reusable components', ['component', 'reusable', 'reuse']],
      ['Fast updates / virtual DOM / state', ['virtual dom', 'state', 'fast', 'update']],
    ]],
    ['State', 'What is state in React? Give one example.', 'State is data that can change on the page. Give one example.', 'Think of a counter button: 0, 1, 2…', [
      ['Data that changes over time', ['change', 'data', 'value']],
      ['UI updates when state changes', ['re-render', 'rerender', 'update', 'screen']],
      ['Valid example (counter/form)', ['counter', 'form', 'input', 'button', 'count']],
    ]],
    ['HTML CSS JS', 'What is the difference between HTML, CSS and JavaScript?', 'Three tools, three jobs. Explain each job in one line.', 'Think of a house: structure, paint, electricity.', [
      ['HTML = structure / content', ['structure', 'content', 'skeleton']],
      ['CSS = style / design', ['style', 'design', 'color', 'layout']],
      ['JavaScript = action / logic', ['logic', 'action', 'interactive', 'behaviour', 'behavior']],
    ]],
    ['API Call', 'How do you get data from an API in a web page?', 'The page needs data from a server. How do you ask for it?', 'Think of fetch or axios.', [
      ['Use fetch / axios request', ['fetch', 'axios', 'request']],
      ['Handle JSON response', ['json', 'response', 'data']],
      ['Handle loading / error', ['loading', 'error', 'catch', 'try']],
    ]],
  ],
  backend: [
    ['REST API', 'What is a REST API? Give one example.', 'An API lets two software talk. What makes it REST?', 'Think: GET to read, POST to create.', [
      ['Client-server communication over HTTP', ['http', 'client', 'server', 'request']],
      ['Methods GET POST PUT DELETE', ['get', 'post', 'put', 'delete', 'method']],
      ['Valid example endpoint', ['/users', 'endpoint', 'example', 'url']],
    ]],
    ['Database', 'Why do we use a database? Name one you know.', 'Why not store data in a normal file? Explain simply.', 'Think: many users, search fast, data safe.', [
      ['Store data permanently', ['store', 'save', 'permanent', 'persist']],
      ['Fast search / query', ['query', 'search', 'fast', 'index']],
      ['Names a database', ['mysql', 'postgres', 'mongodb', 'firebase', 'sql']],
    ]],
    ['Authentication', 'What is authentication? How does login work?', 'Authentication checks: who are you? Explain login steps.', 'Think: password check, then a token.', [
      ['Verifies user identity', ['identity', 'verify', 'who', 'login']],
      ['Password stored hashed, not plain', ['hash', 'encrypt', 'secure', 'bcrypt']],
      ['Token / session after login', ['token', 'jwt', 'session', 'cookie']],
    ]],
    ['Error Handling', 'What do you do when your API gets wrong input?', 'A user sends bad data. What should your code do?', 'Think: check first, reply clearly.', [
      ['Validate input', ['validat', 'check', 'input']],
      ['Return clear error status/message', ['400', 'error', 'message', 'status']],
      ['Do not crash the server', ['crash', 'try', 'catch', 'handle']],
    ]],
  ],
  'full-stack': [
    ['Full Stack Flow', 'A user clicks Login. What happens step by step?', 'Follow the click: page, server, database, reply. Explain each step.', 'Start from the button, end at the dashboard.', [
      ['Frontend sends request', ['frontend', 'request', 'api', 'send']],
      ['Backend checks database', ['backend', 'database', 'check', 'verify']],
      ['Response shown to user', ['response', 'dashboard', 'token', 'success']],
    ]],
    ['Frontend vs Backend', 'What is the difference between frontend and backend?', 'One part user sees. One part works behind. Explain both.', 'Think of a restaurant: dining hall and kitchen.', [
      ['Frontend = what user sees', ['see', 'ui', 'browser', 'screen']],
      ['Backend = server logic', ['server', 'logic', 'database', 'api']],
      ['They talk through APIs', ['api', 'request', 'json', 'http']],
    ]],
    ['Deployment', 'How do you put your project live on the internet?', 'Your project works on your laptop. How do others open it?', 'Think: Vercel for frontend, Render for backend.', [
      ['Build / push code to GitHub', ['github', 'build', 'push', 'git']],
      ['Deploy on a platform', ['vercel', 'render', 'deploy', 'host', 'netlify']],
      ['Environment variables for secrets', ['env', 'environment', 'secret', 'key']],
    ]],
    ['Database Choice', 'SQL or NoSQL — how do you choose for a project?', 'Two types of database. When do you pick each one?', 'Think: fixed tables vs flexible documents.', [
      ['SQL = tables, fixed structure', ['table', 'fixed', 'relation', 'schema']],
      ['NoSQL = flexible documents', ['flexible', 'document', 'json', 'schema']],
      ['Choice depends on data/project', ['depend', 'project', 'data', 'need']],
    ]],
  ],
  'data-science': [
    ['Machine Learning', 'What is Machine Learning? Give one example.', 'The computer learns from data. Explain simply with one example.', 'Think: spam email filter learns from old emails.', [
      ['Learns patterns from data', ['pattern', 'learn', 'data']],
      ['Predicts or decides', ['predict', 'decide', 'classify', 'output']],
      ['Valid example', ['spam', 'recommend', 'price', 'image', 'fraud']],
    ]],
    ['Data Cleaning', 'Your data has missing values. What will you do?', 'Some cells are empty. How do you fix the data before use?', 'Think: remove, fill, or check why.', [
      ['Check how much is missing', ['check', 'count', 'how many', 'percent']],
      ['Fill or remove rows', ['fill', 'mean', 'median', 'remove', 'drop', 'impute']],
      ['Depends on column importance', ['depend', 'important', 'column', 'reason']],
    ]],
    ['Overfitting', 'What is overfitting in simple words?', 'The model memorises training data. Why is that bad?', 'Think: student memorises answers, fails new questions.', [
      ['Memorises training data', ['memor', 'training', 'remember']],
      ['Fails on new data', ['new data', 'test', 'fail', 'general']],
      ['Fix: more data / simpler model / validation', ['more data', 'validation', 'regular', 'simple', 'cross']],
    ]],
    ['Train Test Split', 'Why do we split data into train and test?', 'We keep some data aside. Why?', 'Think: exam questions should be new for the student.', [
      ['Train = model learns', ['train', 'learn', 'fit']],
      ['Test = check on unseen data', ['test', 'unseen', 'check', 'evaluate']],
      ['Avoids false good score', ['honest', 'real', 'overfit', 'accuracy']],
    ]],
  ],
  java: [
    ['OOP', 'What are the four pillars of OOP? Explain one.', 'OOP has four main ideas. Name them, explain any one simply.', 'Think: class, object, inheritance…', [
      ['Names pillars', ['encapsulation', 'inheritance', 'polymorphism', 'abstraction']],
      ['Explains one correctly', ['hide', 'reuse', 'parent', 'many forms', 'details']],
      ['Uses class/object idea', ['class', 'object']],
    ]],
    ['JVM', 'What is JVM? Why is Java platform independent?', 'Java code runs on any computer. How?', 'Think: bytecode is the middle language.', [
      ['JVM runs bytecode', ['bytecode', 'runs', 'virtual machine']],
      ['Write once run anywhere', ['anywhere', 'platform', 'windows', 'linux']],
      ['Compiler makes .class file', ['compile', 'class file', 'javac']],
    ]],
    ['Exception', 'What is an exception? How do you handle it?', 'Something goes wrong while running. What does Java do?', 'Think: dividing by zero.', [
      ['Error during runtime', ['runtime', 'error', 'wrong']],
      ['try-catch handling', ['try', 'catch', 'finally']],
      ['Program does not crash', ['crash', 'continue', 'handle']],
    ]],
    ['Collection', 'ArrayList or HashMap — when do you use each?', 'Two ways to store data. When is each one better?', 'Think: list of names vs name → phone number.', [
      ['ArrayList = ordered list', ['list', 'order', 'index']],
      ['HashMap = key-value pairs', ['key', 'value', 'pair', 'map']],
      ['Gives a use case', ['example', 'phone', 'name', 'search']],
    ]],
  ],
  python: [
    ['List vs Tuple', 'What is the difference between list and tuple?', 'Both store many values. One can change, one cannot. Explain.', 'Think: shopping list you edit vs fixed date.', [
      ['List is mutable / can change', ['mutable', 'change', 'edit', 'append']],
      ['Tuple is immutable / fixed', ['immutable', 'fixed', 'cannot change']],
      ['Syntax [] vs ()', ['bracket', '[]', '()', 'square', 'round']],
    ]],
    ['Function', 'What is a function? Why do we use it?', 'A function is a reusable block of code. Explain with example.', 'Think: write once, use many times.', [
      ['Reusable block of code', ['reuse', 'block', 'again']],
      ['Takes input, returns output', ['input', 'return', 'parameter', 'argument']],
      ['Valid example', ['def', 'example', 'add', 'calculate']],
    ]],
    ['Dictionary', 'What is a dictionary in Python? Give one example.', 'It stores key and value pairs. Give a real example.', 'Think: name → age, like a phone book.', [
      ['Key-value pairs', ['key', 'value', 'pair']],
      ['Fast lookup by key', ['lookup', 'fast', 'access', 'search']],
      ['Valid example', ['name', 'age', 'phone', 'example', '{']],
    ]],
    ['OOP Python', 'What is a class and an object in Python?', 'Class is a design. Object is a real thing from that design.', 'Think: house plan vs real house.', [
      ['Class = blueprint / design', ['blueprint', 'design', 'template']],
      ['Object = instance / real copy', ['instance', 'object', 'copy', 'real']],
      ['Example given', ['car', 'student', 'example', 'dog']],
    ]],
  ],
};

const SKILL_QUESTIONS: Record<string, Q> = {
  React: ['React Hooks', 'What is useState? When do you use it?', 'useState remembers a value on the page. Explain simply.', 'Think of a counter that goes up on click.', [
    ['Stores changing value', ['store', 'value', 'state', 'remember']],
    ['Updating re-renders UI', ['re-render', 'update', 'screen', 'ui']],
    ['Example given', ['counter', 'form', 'input', 'toggle']],
  ]],
  Python: ['Python', 'Why is Python easy for beginners?', 'Give two reasons Python is simple to learn.', 'Think: reads like English.', [
    ['Simple readable syntax', ['simple', 'readable', 'english', 'easy']],
    ['Many libraries available', ['librar', 'package', 'module']],
    ['Used in many fields', ['web', 'data', 'ai', 'automation']],
  ]],
  Java: ['Java', 'What is the difference between JDK, JRE and JVM?', 'Three Java tools. Explain each in one line.', 'Think: JVM runs, JRE supports, JDK builds.', [
    ['JVM runs bytecode', ['jvm', 'bytecode', 'runs']],
    ['JRE = JVM + libraries', ['jre', 'librar', 'runtime']],
    ['JDK = JRE + compiler tools', ['jdk', 'compiler', 'develop', 'tools']],
  ]],
  SQL: ['SQL Join', 'What is a JOIN in SQL? Give one example.', 'JOIN connects two tables. Why do we need it?', 'Think: orders table + customers table.', [
    ['Combines rows from tables', ['combine', 'two tables', 'rows', 'connect']],
    ['Uses a common key', ['key', 'id', 'common', 'match']],
    ['Example given', ['order', 'customer', 'example', 'student']],
  ]],
  'Node.js': ['Node.js', 'What is Node.js? Where do you use it?', 'JavaScript normally runs in browser. Node runs it on server.', 'Think: one language for frontend and backend.', [
    ['JavaScript runtime on server', ['runtime', 'server', 'javascript']],
    ['Non-blocking / async handling', ['async', 'non-blocking', 'event', 'fast']],
    ['Use case: APIs / backend', ['api', 'backend', 'real-time', 'chat']],
  ]],
  Firebase: ['Firebase', 'What is Firebase? What did you use it for?', 'Firebase is a Google backend service. Explain your use.', 'Think: login, database, hosting without own server.', [
    ['Backend-as-a-service by Google', ['google', 'backend', 'service']],
    ['Auth / database / hosting', ['auth', 'firestore', 'database', 'hosting', 'login']],
    ['Own project use mentioned', ['project', 'used', 'app', 'website']],
  ]],
  Git: ['Git', 'What is Git? Difference between commit and push?', 'Git saves code history. Commit vs push — explain.', 'Think: commit = save at home, push = send to GitHub.', [
    ['Version control / history', ['version', 'history', 'track', 'changes']],
    ['Commit saves locally', ['commit', 'local', 'save']],
    ['Push sends to remote/GitHub', ['push', 'github', 'remote', 'upload']],
  ]],
  'Machine Learning': ['ML Types', 'Supervised vs unsupervised learning — difference?', 'One learns with answers given. One finds groups alone.', 'Think: labelled photos vs grouping customers.', [
    ['Supervised uses labelled data', ['label', 'supervised', 'answer']],
    ['Unsupervised finds patterns/groups', ['unsupervised', 'cluster', 'group', 'pattern']],
    ['Example given', ['spam', 'customer', 'example', 'price']],
  ]],
  RAG: ['RAG Project', 'In your RAG work, how did search find the right document?', 'Explain your search step in simple words.', 'Think: keywords, vectors, or both?', [
    ['Documents split into chunks', ['chunk', 'split', 'parts']],
    ['Search by keyword/vector similarity', ['keyword', 'vector', 'similar', 'bm25', 'embedding']],
    ['Top results given as context', ['top', 'context', 'result', 'answer']],
  ]],
  LLM: ['LLM Use', 'How did you use an LLM in your project?', 'Explain where the LLM helped in your project.', 'Think: chat, summary, or question answering?', [
    ['Clear use case', ['chat', 'answer', 'summary', 'generate', 'tutor']],
    ['Prompt / input given', ['prompt', 'input', 'question']],
    ['Output checked / handled', ['check', 'output', 'error', 'fallback']],
  ]],
  DBMS: ['Normalisation', 'What is normalisation? Why do we do it?', 'Normalisation organises tables. Why is it needed?', 'Think: same data repeated many times is a problem.', [
    ['Organises tables/columns', ['organis', 'organiz', 'table', 'structure']],
    ['Reduces duplicate data', ['duplicate', 'redundan', 'repeat']],
    ['Avoids update problems', ['update', 'anomal', 'error', 'consistent']],
  ]],
  'Data Structures': ['Stack Queue', 'Stack vs queue — difference with example?', 'One is last-in-first-out. One is first-in-first-out.', 'Think: plates stack vs people in a line.', [
    ['Stack LIFO', ['lifo', 'last in', 'stack']],
    ['Queue FIFO', ['fifo', 'first in', 'queue']],
    ['Real example', ['plate', 'line', 'undo', 'ticket']],
  ]],
  Docker: ['Docker', 'What is Docker? Why do teams use it?', 'Docker packs app with everything it needs. Explain why.', 'Think: works on my machine problem.', [
    ['Container packs app + dependencies', ['container', 'pack', 'dependencies']],
    ['Same environment everywhere', ['same', 'environment', 'anywhere', 'machine']],
    ['Image vs container idea', ['image', 'container', 'run']],
  ]],
  'REST API': ['HTTP Status', 'What do 200, 404 and 500 status codes mean?', 'Server replies with a number code. Explain these three.', 'Think: success, not found, server error.', [
    ['200 = success', ['200', 'success', 'ok']],
    ['404 = not found', ['404', 'not found']],
    ['500 = server error', ['500', 'server error']],
  ]],
  MongoDB: ['MongoDB', 'What is MongoDB? How is it different from SQL?', 'MongoDB stores documents, not tables. Explain.', 'Think: JSON-like records.', [
    ['NoSQL document database', ['nosql', 'document', 'json']],
    ['Flexible schema', ['flexible', 'schema', 'fields']],
    ['Collection vs table idea', ['collection', 'table', 'record']],
  ]],
  TypeScript: ['TypeScript', 'Why use TypeScript instead of JavaScript?', 'TypeScript adds types. Why does that help?', 'Think: catching mistakes before running.', [
    ['Adds static types', ['type', 'static']],
    ['Catches errors early', ['error', 'early', 'compile', 'mistake']],
    ['Better editor help / large code', ['editor', 'autocomplete', 'large', 'maintain']],
  ]],
  CSS: ['CSS Flexbox', 'What is Flexbox? When do you use it?', 'Flexbox arranges items in a row or column. Explain.', 'Think: navbar items side by side.', [
    ['Layout in row/column', ['row', 'column', 'layout', 'arrange']],
    ['Alignment / spacing control', ['align', 'space', 'center', 'justify']],
    ['Example given', ['navbar', 'card', 'button', 'example']],
  ]],
  HTML: ['Semantic HTML', 'What is semantic HTML? Give two tags.', 'Semantic tags tell the meaning of content. Give examples.', 'Think: header, nav, footer.', [
    ['Tags describe meaning', ['meaning', 'semantic', 'describe']],
    ['Two valid tags', ['header', 'nav', 'footer', 'main', 'article', 'section']],
    ['Helps SEO / accessibility', ['seo', 'accessib', 'screen reader', 'google']],
  ]],
  Pandas: ['Pandas', 'What is Pandas? What do you use it for?', 'Pandas works with table data in Python. Explain.', 'Think: Excel-like work in code.', [
    ['Data analysis library', ['data', 'analysis', 'librar']],
    ['DataFrame table structure', ['dataframe', 'table', 'rows', 'columns']],
    ['Clean/filter/group data', ['clean', 'filter', 'group', 'missing']],
  ]],
  'Generative AI': ['GenAI Use', 'Where can Generative AI help in a real company?', 'Give two real company uses of Generative AI.', 'Think: customer support, documents, code help.', [
    ['Customer support / chatbot', ['support', 'chatbot', 'customer']],
    ['Content / document / code help', ['document', 'content', 'code', 'summary']],
    ['Saves time / cost point', ['time', 'cost', 'fast', 'productivity']],
  ]],
};

export function buildInterview(
  role: InterviewRole,
  level: InterviewLevel,
  profile: ResumeProfile,
): InterviewQuestion[] {
  const roleQs = ROLE_QUESTIONS[role].map((item, i) => q('role', i, item));
  const skillQs = profile.skills
    .filter((s) => SKILL_QUESTIONS[s])
    .slice(0, 4)
    .map((s, i) => q('skill', i, SKILL_QUESTIONS[s]));
  const projectQs: InterviewQuestion[] = profile.projects.slice(0, 2).map((name, i) => ({
    id: `project-${i}`,
    topic: `Project: ${name}`,
    source: 'project',
    question: `Tell me about your project "${name}". What problem does it solve?`,
    explain: 'In simple words: who uses this project, and what help does it give them?',
    hint: 'Start with the user problem, then your solution.',
    keyPoints: [
      { label: 'Problem / user need', keywords: ['problem', 'user', 'need', 'help', 'student', 'customer'] },
      { label: 'What you built', keywords: ['built', 'made', 'developed', 'feature', 'app', 'website', 'system'] },
      { label: 'Tech stack used', keywords: ['react', 'python', 'java', 'firebase', 'node', 'sql', 'api', 'javascript'] },
      { label: 'Your role / result', keywords: ['i ', 'my role', 'team', 'live', 'users', 'result', 'learned'] },
    ],
  }));
  const all = [...roleQs, ...skillQs, ...projectQs];
  const count = level === 'beginner' ? 6 : level === 'intermediate' ? 8 : 10;
  // Keep a mix: role first, then skills, then projects — trim to count
  // but always keep at least one project question if available.
  if (all.length <= count) return all;
  const picked = all.slice(0, count);
  if (projectQs.length && !picked.some((p) => p.source === 'project')) {
    picked[count - 1] = projectQs[0];
  }
  return picked;
}

// ── Rubric scoring: synonyms + typo tolerance + partial credit ─────────────
function editDistance(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1, dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
  }
  return dp[a.length][b.length];
}

function keywordHit(answerLower: string, answerTokens: string[], keyword: string): boolean {
  const kw = keyword.toLowerCase();
  if (answerLower.includes(kw)) return true;
  // Typo tolerance for single words of length >= 5 (edit distance 1,
  // or 2 for long words). Short words must match exactly (in includes()).
  if (!kw.includes(' ') && kw.length >= 5) {
    const maxDist = kw.length >= 9 ? 2 : 1;
    return answerTokens.some(
      (t) => Math.abs(t.length - kw.length) <= maxDist && editDistance(t, kw) <= maxDist,
    );
  }
  return false;
}

export function scoreAnswer(question: InterviewQuestion, answer: string): AnswerScore {
  const trimmed = answer.trim();
  const lower = ` ${trimmed.toLowerCase()} `;
  const tokens = lower.split(/[^a-z0-9+#.]+/).filter(Boolean);
  const matched: string[] = [];
  const missing: string[] = [];
  for (const point of question.keyPoints) {
    const hit = point.keywords.some((kw) => keywordHit(lower, tokens, kw));
    (hit ? matched : missing).push(point.label);
  }
  const words = tokens.length;
  const coverage = question.keyPoints.length ? matched.length / question.keyPoints.length : 0;
  const offTopic = matched.length === 0;
  let score = 0;
  if (!offTopic && words >= 3) {
    // Coverage is the score; a small clarity bonus for a developed answer.
    score = coverage * 9 + (words >= 25 ? 1 : words >= 12 ? 0.5 : 0);
    score = Math.min(10, Math.round(score * 10) / 10);
  }
  const feedback = words < 3
    ? 'Answer is too short. Please speak or write 2-3 lines.'
    : offTopic
      ? 'This answer does not match the question. Read the question again and try with the hint.'
      : coverage >= 0.99
        ? 'Very good. You covered all key points.'
        : coverage >= 0.6
          ? 'Good start. Add the missing points below to make it complete.'
          : 'Partly correct. Learn the missing points below and try again.';
  return { score, matched, missing, feedback, offTopic };
}

export interface TopicBreakdown { topic: string; score: number; max: number }
export function summarise(
  questions: InterviewQuestion[],
  scores: AnswerScore[],
): { total: number; max: number; percent: number; breakdown: TopicBreakdown[]; weakTopics: string[] } {
  const breakdown = questions.map((question, i) => ({
    topic: question.topic, score: scores[i]?.score ?? 0, max: 10,
  }));
  const total = Math.round(breakdown.reduce((s, b) => s + b.score, 0) * 10) / 10;
  const max = questions.length * 10;
  const percent = max ? Math.round((total / max) * 100) : 0;
  const weakTopics = breakdown.filter((b) => b.score < 6).map((b) => b.topic);
  return { total, max, percent, breakdown, weakTopics };
}


// ── Client-side PDF text extraction ─────────────────────────────────────────
// Kept in the service (not the page component) and fully guarded: any
// failure returns '' so the page still loads and the paste fallback works.
// NOTE: the text-showing regex must be /\((?:\\.|[^()\\])*\)/ — an extra
// ')' after the quantifier made the whole page chunk a SyntaxError
// ("Invalid regular expression ... Unmatched ')'") on load.
export function extractPdfTextFromRaw(raw: string): string {
  try {
    const chunks: string[] = [];
    const streamRe = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
    let m: RegExpExecArray | null;
    let sawStream = false;
    while ((m = streamRe.exec(raw)) !== null) {
      sawStream = true;
      chunks.push(extractPdfStreamText(m[1]));
    }
    // No stream markers (already-decompressed content): scan whole text.
    if (!sawStream) chunks.push(extractPdfStreamText(raw));
    return chunks.join(' ').replace(/[ \t]+/g, ' ').trim();
  } catch {
    return '';
  }
}

export function extractPdfStreamText(content: string): string {
  const chunks: string[] = [];
  const textRe = /\((?:\\.|[^()\\])*\)\s*(?:Tj|'|")|\[(?:[^\]]*)\]\s*TJ/g;
  let t: RegExpExecArray | null;
  while ((t = textRe.exec(content)) !== null) {
    const parts = t[0].match(/\((?:\\.|[^()\\])*\)/g) || [];
    for (const p of parts) {
      chunks.push(p.slice(1, -1).replace(/\\([()\\])/g, '$1').replace(/\\n/g, ' '));
    }
    chunks.push('\n');
  }
  return chunks.join(' ');
}

export async function extractPdfText(file: File): Promise<string> {
  try {
    const buf = new Uint8Array(await file.arrayBuffer());
    const raw = new TextDecoder('latin1').decode(buf);
    // Try decompressing FlateDecode streams, then scan; fall back to raw.
    const streamRe = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
    const pieces: string[] = [];
    let m: RegExpExecArray | null;
    let sawStream = false;
    while ((m = streamRe.exec(raw)) !== null) {
      sawStream = true;
      let content = m[1];
      try {
        const bytes = Uint8Array.from(content, (c) => c.charCodeAt(0) & 0xff);
        const ds = new (globalThis as any).DecompressionStream('deflate');
        const decompressed = await new Response(
          new Blob([bytes]).stream().pipeThrough(ds),
        ).arrayBuffer();
        content = new TextDecoder('latin1').decode(decompressed);
      } catch { /* uncompressed stream: use as-is */ }
      pieces.push(extractPdfStreamText(content));
    }
    const text = (sawStream ? pieces.join(' ') : extractPdfTextFromRaw(raw))
      .replace(/[ \t]+/g, ' ')
      .trim();
    return text;
  } catch {
    return '';
  }
}

// ── Adaptive engine: lightweight ML + reinforcement learning ────────────────
// Honest scope: ML = TF-IDF/rubric skill extraction & scoring above.
// RL = contextual bandit (Q-learning style), NOT deep RL. State is
// topic+performance band, actions are easier/same/harder next question,
// reward comes from the answer score. Epsilon-greedy exploration with a
// seeded RNG so behaviour is deterministic in tests. Q-values persist in
// localStorage in the browser; nothing is uploaded.
export type DifficultyAction = 'easier' | 'same' | 'harder';
export type QTable = Record<string, Record<DifficultyAction, number>>;

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function questionDifficulty(q: InterviewQuestion): number {
  // 1 easy .. 3 hard, from rubric size + source.
  const base = q.source === 'project' ? 2 : q.source === 'skill' ? 2 : 1;
  return Math.min(3, base + (q.keyPoints.length >= 4 ? 1 : 0));
}

export class AdaptiveEngine {
  qTable: QTable;
  epsilon: number;
  alpha: number;
  private rng: () => number;
  lastAction: DifficultyAction = 'same';
  lastState = '';

  constructor(opts: { seed?: number; epsilon?: number; alpha?: number; qTable?: QTable } = {}) {
    this.rng = mulberry32(opts.seed ?? 42);
    this.epsilon = opts.epsilon ?? 0.15;
    this.alpha = opts.alpha ?? 0.3;
    this.qTable = opts.qTable ?? {};
  }

  stateFor(topic: string, avgScore: number): string {
    const band = avgScore >= 7 ? 'strong' : avgScore >= 4 ? 'mid' : 'weak';
    return `${topic.toLowerCase()}|${band}`;
  }

  private row(state: string): Record<DifficultyAction, number> {
    if (!this.qTable[state]) {
      // Sensible priors: strong -> harder, weak -> easier.
      const band = state.split('|')[1];
      this.qTable[state] = band === 'strong'
        ? { easier: 0, same: 0.2, harder: 0.5 }
        : band === 'weak'
          ? { easier: 0.5, same: 0.2, harder: 0 }
          : { easier: 0.1, same: 0.3, harder: 0.1 };
    }
    return this.qTable[state];
  }

  chooseAction(state: string): DifficultyAction {
    const actions: DifficultyAction[] = ['easier', 'same', 'harder'];
    let action: DifficultyAction;
    if (this.rng() < this.epsilon) {
      action = actions[Math.floor(this.rng() * actions.length)];
    } else {
      const row = this.row(state);
      action = actions.reduce((best, a) => (row[a] > row[best] ? a : best), 'same' as DifficultyAction);
    }
    this.lastAction = action;
    this.lastState = state;
    return action;
  }

  /** Reward from answer score (0-10) + confidence (answer length). */
  rewardFor(score: number, answerLength: number): number {
    const confidence = Math.min(1, answerLength / 240);
    return (score - 5) / 5 + confidence * 0.2;
  }

  update(state: string, action: DifficultyAction, reward: number): number {
    const row = this.row(state);
    row[action] += this.alpha * (reward - row[action]);
    return row[action];
  }

  /** Reorder remaining questions toward the chosen difficulty. */
  orderRemaining(
    remaining: InterviewQuestion[],
    currentDifficulty: number,
    action: DifficultyAction,
  ): InterviewQuestion[] {
    const target = action === 'harder'
      ? Math.min(3, currentDifficulty + 1)
      : action === 'easier'
        ? Math.max(1, currentDifficulty - 1)
        : currentDifficulty;
    return [...remaining].sort(
      (a, b) => Math.abs(questionDifficulty(a) - target)
        - Math.abs(questionDifficulty(b) - target),
    );
  }
}

// ── Weak answer -> exact KaizenQ course + skills to learn ───────────────────
export interface CourseLink { title: string; slug: string; skills: string[] }
const COURSE_MAP: { match: RegExp; course: CourseLink }[] = [
  { match: /rag|retriev|embedding|vector/i, course: { title: 'Generative AI — From Fundamentals to Real-World Applications', slug: 'generative-ai-agentic-ai', skills: ['RAG', 'LLM', 'Embeddings', 'Prompting'] } },
  { match: /generative|genai|llm|prompt|agent/i, course: { title: 'Generative AI — From Fundamentals to Real-World Applications', slug: 'generative-ai-agentic-ai', skills: ['Generative AI', 'LLM', 'Agents'] } },
  { match: /machine learning|supervised|overfit|model/i, course: { title: 'Machine Learning', slug: 'machine-learning', skills: ['Machine Learning', 'Training Data', 'Evaluation'] } },
  { match: /deep learning|neural|tensorflow|pytorch/i, course: { title: 'Artificial Intelligence (AI/ML)', slug: 'artificial-intelligence', skills: ['Deep Learning', 'Neural Networks'] } },
  { match: /data science|pandas|numpy|statistics|excel|power bi/i, course: { title: 'Data Science', slug: 'data-science', skills: ['Python', 'Pandas', 'Statistics', 'Data Cleaning'] } },
  { match: /python/i, course: { title: 'Python through OOPs', slug: 'python-through-oops', skills: ['Python', 'OOP', 'Functions'] } },
  { match: /java|spring/i, course: { title: 'Java through OOPs', slug: 'java-through-oops', skills: ['Java', 'OOP', 'Collections'] } },
  { match: /react|frontend|html|css|ui/i, course: { title: 'React JS Complete Course', slug: 'react-js-complete-course', skills: ['React', 'Hooks', 'JavaScript', 'CSS'] } },
  { match: /javascript|typescript/i, course: { title: 'JavaScript', slug: 'javascript', skills: ['JavaScript', 'DOM', 'Async'] } },
  { match: /node|backend|api|express|server/i, course: { title: 'Node.js', slug: 'nodejs', skills: ['Node.js', 'REST API', 'Backend'] } },
  { match: /sql|database|dbms|mongo|mysql/i, course: { title: 'Database Management System (DBMS)', slug: 'database-management-system', skills: ['SQL', 'Tables', 'Joins', 'Normalisation'] } },
  { match: /data structure|algorithm|dsa|array|linked/i, course: { title: 'Data Structures and Algorithms', slug: 'data-structures-and-algorithms', skills: ['DSA', 'Arrays', 'Complexity'] } },
  { match: /git|github/i, course: { title: 'Git & GitHub Mastery', slug: 'git-github-mastery', skills: ['Git', 'GitHub', 'Branches'] } },
  { match: /docker|kubernetes|devops/i, course: { title: 'Docker', slug: 'docker', skills: ['Docker', 'Containers', 'Deployment'] } },
  { match: /aws|cloud|azure/i, course: { title: 'AWS', slug: 'aws', skills: ['AWS', 'Cloud', 'Deployment'] } },
  { match: /full.?stack|web/i, course: { title: 'Web Development', slug: 'web-development', skills: ['HTML', 'CSS', 'JavaScript', 'Backend'] } },
  { match: /project|interview|career|resume/i, course: { title: 'Career Placement & Interview Mastery', slug: 'career-placement-interview-mastery', skills: ['Interview Answers', 'Project Explanation', 'Communication'] } },
];
export function courseForTopic(topic: string): CourseLink {
  const hit = COURSE_MAP.find((entry) => entry.match.test(topic));
  return hit ? hit.course : {
    title: 'Career Placement & Interview Mastery',
    slug: 'career-placement-interview-mastery',
    skills: ['Interview Answers', 'Communication'],
  };
}
