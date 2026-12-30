import test from 'node:test';
import assert from 'node:assert/strict';

const { extractResumeProfile, buildInterview, scoreAnswer, summarise, extractPdfTextFromRaw, extractPdfStreamText } =
  await import('../src/services/aiInterviewer.ts');

const RESUME = `
Sarabu Manoj Kumar
Skills: Python, React, JavaScript, Firebase, RAG, Generative AI, Git, SQL
Projects
KaizenQ LMS - AI tutor with RAG for students
CampusRAG Tutor - document question answering
Education: B.Tech CSE
`;

test('extracts skills and projects from resume', () => {
  const p = extractResumeProfile(RESUME);
  for (const s of ['Python', 'React', 'Firebase', 'RAG', 'Generative AI', 'SQL']) {
    assert.ok(p.skills.includes(s), `missing skill ${s}`);
  }
  assert.ok(p.projects.some((x) => x.includes('KaizenQ')), JSON.stringify(p.projects));
});

test('builds skill + project questions from the resume, clear and short', () => {
  const qs = buildInterview('ai-engineer', 'intermediate', extractResumeProfile(RESUME));
  assert.equal(qs.length, 8);
  // With a resume, every question is about the resume (see ananya-resume-questions).
  assert.ok(!qs.some((x) => x.source === 'role'));
  assert.ok(qs.some((x) => x.source === 'skill'));
  assert.ok(qs.some((x) => x.source === 'project'));
  for (const x of qs) {
    assert.ok(x.question.length <= 160, `question too long: ${x.question}`);
    assert.ok(x.explain.length > 10 && x.hint.length > 5);
    assert.ok(x.keyPoints.length >= 3);
  }
});

test('strong answer scores high, weak partial, off-topic and empty zero', () => {
  const [rag] = buildInterview('ai-engineer', 'beginner', { skills: [], projects: [] })
    .filter((x) => x.topic === 'RAG');
  const strong = scoreAnswer(rag,
    'RAG first searches our documents and retrieves matching chunks. Then the LLM generates the answer using that context. This reduces hallucination and wrong answers because it uses real sources.');
  assert.ok(strong.score >= 9, `strong=${strong.score}`);
  assert.equal(strong.missing.length, 0);

  const weak = scoreAnswer(rag, 'RAG searches documents.');
  assert.ok(weak.score > 0 && weak.score < 6, `weak=${weak.score}`);
  assert.ok(weak.missing.length >= 1);

  const off = scoreAnswer(rag, 'I like cricket and biryani very much every Sunday with friends.');
  assert.equal(off.score, 0);
  assert.equal(off.offTopic, true);

  assert.equal(scoreAnswer(rag, '').score, 0);
  assert.equal(scoreAnswer(rag, 'yes').score, 0);
});

test('typo tolerance: misspelled keywords still match', () => {
  const [rag] = buildInterview('ai-engineer', 'beginner', { skills: [], projects: [] })
    .filter((x) => x.topic === 'RAG');
  const s = scoreAnswer(rag,
    'It retrives documents by search, then generats answer with context, so hallucinaton and wrong answers reduce.');
  assert.ok(s.score >= 6, `typo score=${s.score} matched=${s.matched}`);
});

test('summary breakdown and weak topics', () => {
  const qs = buildInterview('python', 'beginner', { skills: [], projects: [] });
  const scores = qs.map((x, i) => scoreAnswer(x, i === 0
    ? 'List is mutable, we can change and append values using square brackets. Tuple is immutable and fixed, cannot change, uses round brackets.'
    : 'no idea about this topic at all sorry'));
  const sum = summarise(qs, scores);
  assert.equal(sum.max, qs.length * 10);
  assert.ok(sum.breakdown[0].score >= 9);
  assert.ok(sum.weakTopics.length >= 1);
});


test('PDF text extraction regex compiles and extracts sample stream', () => {
  // Regression: an extra ')' in this regex was a SyntaxError that crashed
  // the whole AI Interviewer page chunk on load.
  const sample = [
    'BT /F1 12 Tf',
    '(Sarabu Manoj Kumar) Tj',
    '(Skills: Python, React \\(frontend\\), RAG) Tj',
    '[(KaizenQ) 120 ( LMS) -80 ( Project)] TJ',
    "ET",
  ].join('\n');
  const text = extractPdfStreamText(sample);
  assert.match(text, /Sarabu Manoj Kumar/);
  assert.match(text, /Python, React \(frontend\), RAG/);
  assert.match(text, /KaizenQ/);
  assert.match(text, /Project/);
  const wrapped = `stream\n${sample}\nendstream`;
  assert.match(extractPdfTextFromRaw(wrapped), /Sarabu Manoj Kumar/);
  // Garbage input never throws — page must still load, paste fallback used.
  assert.equal(extractPdfTextFromRaw('not a pdf at all'), '');
});

const { AdaptiveEngine, questionDifficulty } =
  await import('../src/services/aiInterviewer.ts');

test('RL bandit: strong answers learn harder, weak learn easier (seeded)', () => {
  const strong = new AdaptiveEngine({ seed: 7, epsilon: 0 });
  const sState = strong.stateFor('RAG', 9);
  for (let i = 0; i < 5; i++) {
    strong.update(sState, 'harder', strong.rewardFor(9, 300));
  }
  assert.equal(strong.chooseAction(sState), 'harder');

  const weak = new AdaptiveEngine({ seed: 7, epsilon: 0 });
  const wState = weak.stateFor('RAG', 2);
  for (let i = 0; i < 5; i++) {
    weak.update(wState, 'easier', weak.rewardFor(6, 160)); // easier question -> score improves
    weak.update(wState, 'harder', weak.rewardFor(1, 40));
  }
  assert.equal(weak.chooseAction(wState), 'easier');
});

test('RL ordering: harder picks harder remaining, easier picks easier', () => {
  const qs = buildInterview('ai-engineer', 'advanced', extractResumeProfile(RESUME));
  const engine = new AdaptiveEngine({ seed: 1, epsilon: 0 });
  const harder = engine.orderRemaining(qs, 1, 'harder');
  const easier = engine.orderRemaining(qs, 3, 'easier');
  assert.ok(questionDifficulty(harder[0]) >= questionDifficulty(easier[0]));
  assert.equal(harder.length, qs.length);
});

const { courseForTopic } = await import('../src/services/aiInterviewer.ts');
test('weak topic links to exact KaizenQ course + skills', () => {
  assert.equal(courseForTopic('RAG Project').slug, 'generative-ai-agentic-ai');
  assert.equal(courseForTopic('SQL Joins').slug, 'database-management-system');
  assert.equal(courseForTopic('React Hooks').slug, 'react-js-complete-course');
  assert.ok(courseForTopic('Python').skills.includes('Python'));
});

test('resume parser: TOP 3 PROJECTS heading, bullet details skipped', () => {
  const p = extractResumeProfile([
    'SARABU MANOJ KUMAR',
    'Skills: Generative AI, RAG, LLMs, Python, React',
    'TOP 3 PROJECTS',
    'KaizenQ LMS — Learning Platform with In-House LLM + RAG AI Tutor',
    'Live: kaizenq.in',
    '- Built own LLM + RAG engine from scratch with citations.',
    'summary, quiz and cross-course questions handled by intent logic.',
    'CampusRAG Tutor — RAG-Powered AI Tutor SaaS',
    'Kaizen Q Events — Event Platform',
    'EDUCATION',
  ].join('\n'));
  assert.deepEqual(p.projects, ['KaizenQ LMS', 'CampusRAG Tutor', 'Kaizen Q Events']);
  for (const s of ['Generative AI', 'RAG', 'LLM', 'Python', 'React']) {
    assert.ok(p.skills.includes(s), `missing ${s}`);
  }
});

test('PDF parser: compressed hex strings with ToUnicode font map', async () => {
  const { deflateSync } = await import('node:zlib');
  const { extractPdfText } = await import('../src/services/aiInterviewer.ts');
  // Custom encoding: code 01='P',02='y',03='t',04='h',05='o',06='n',07=' ',08='R',09='A',0A='G'
  const cmap = [
    '/CIDInit/ProcSet findresource begin 12 dict begin begincmap',
    '1 begincodespacerange <00> <FF> endcodespacerange',
    '10 beginbfchar',
    '<01> <0050> <02> <0079> <03> <0074> <04> <0068> <05> <006F>',
    '<06> <006E> <07> <0020> <08> <0052> <09> <0041> <0A> <0047>',
    'endbfchar endcmap end end',
  ].join('\n');
  const content = 'BT /F1 12 Tf <0102030405060708090A> Tj ET';
  const obj = (n, body) => `${n} 0 obj\n${body}\nendobj\n`;
  const streamObj = (n, text) => {
    const comp = deflateSync(Buffer.from(text, 'latin1'));
    return Buffer.concat([
      Buffer.from(`${n} 0 obj\n<</Length ${comp.length}/Filter/FlateDecode>>\nstream\n`, 'latin1'),
      comp,
      Buffer.from('\nendstream\nendobj\n', 'latin1'),
    ]);
  };
  const pdf = Buffer.concat([
    Buffer.from('%PDF-1.7\n', 'latin1'),
    streamObj(2, content),
    streamObj(5, cmap),
    Buffer.from(obj(4, '<</Type/Font/Subtype/TrueType/BaseFont/Test/ToUnicode 5 0 R>>'), 'latin1'),
    Buffer.from(obj(6, '<</F1 4 0 R>>'), 'latin1'),
  ]);
  const text = await extractPdfText(new File([pdf], 'resume.pdf', { type: 'application/pdf' }));
  assert.equal(text, 'Python RAG');
  const p = extractResumeProfile(text);
  assert.ok(p.skills.includes('Python') && p.skills.includes('RAG'));
});

const MANOJ_RESUME = `
SARABU MANOJ KUMAR
AI Engineer with 2 years of hands-on experience building production AI products at Shaivika Groups, leading a 15-member team. Final-year B.Tech CSE, graduating 2027. Mentored 250+ students.
Skills: Generative AI, RAG, LLM, Python, React, Java, SQL, Firebase
EXPERIENCE
AI Engineer & Team Lead — Shaivika Groups | 2024 – Present (2 years)
- Lead a 15-member team and ship AI products to production.
TOP 3 PROJECTS
KaizenQ LMS — Learning Platform with In-House LLM + RAG AI Tutor
CampusRAG Tutor — RAG-Powered AI Tutor SaaS
EDUCATION
B.Tech, Computer Science Engineering (AI & Data Science) — Siddharth Institute of Engineering and Technology, Puttur, Andhra Pradesh
Expected 2027 • GPA: 8.1 / 10
KEY ACHIEVEMENTS
- Finalist — UIDAI Data Science Hackathon, Nationwide (Government of India).
- Led a 15-member team and mentored 250+ students in Generative AI.
`;

test('resume parser: achievements, experience, graduation, strengths', () => {
  const p = extractResumeProfile(MANOJ_RESUME);
  assert.match(p.achievements[0], /UIDAI Data Science Hackathon/);
  assert.deepEqual(p.experience[0],
    { role: 'AI Engineer & Team Lead', company: 'Shaivika Groups', years: '2 years' });
  assert.match(p.education[0].degree, /B\.Tech/);
  assert.match(p.education[0].institution, /Siddharth Institute/);
  assert.equal(p.education[0].year, '2027');
  assert.equal(p.education[0].expected, true);
  assert.ok(p.strengths.includes('Team leadership'), JSON.stringify(p.strengths));
});

test('question plan: achievement + experience + graduation + strength + skill + project', () => {
  const p = extractResumeProfile(MANOJ_RESUME);
  for (const [level, count] of [['beginner', 6], ['intermediate', 8], ['advanced', 10]]) {
    const qs = buildInterview('ai-engineer', level, p);
    assert.equal(qs.length, count, level);
    for (const source of ['achievement', 'experience', 'education', 'strength', 'skill', 'project']) {
      assert.ok(qs.some((x) => x.source === source), `${level} missing ${source}`);
    }
    for (const x of qs) assert.ok(x.question.length <= 160, x.question);
  }
  const qs = buildInterview('ai-engineer', 'intermediate', p);
  assert.match(qs.find((x) => x.source === 'achievement').question, /UIDAI/);
  assert.match(qs.find((x) => x.source === 'experience').question, /Shaivika Groups for 2 years/);
  assert.match(qs.find((x) => x.source === 'education').question, /graduating in 2027/);
  assert.match(qs.find((x) => x.source === 'strength').question, /Team leadership/);
  // AI role asks resume AI skills first, not random order.
  assert.ok(['RAG', 'LLM', 'Generative AI'].includes(
    qs.find((x) => x.source === 'skill').topic));
});

test('explicit strengths section and no invented personal questions', () => {
  const p = extractResumeProfile('Skills: Python\nSTRENGTHS\nProblem solving, Quick learner, Teamwork\n');
  assert.deepEqual(p.strengths, ['Problem solving', 'Quick learner', 'Teamwork']);
  const empty = buildInterview('python', 'beginner', { skills: [], projects: [] });
  assert.ok(!empty.some((x) => ['achievement', 'experience', 'education', 'strength'].includes(x.source)));
});
