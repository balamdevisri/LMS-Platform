const fs = require('fs');
const path = require('path');

const SITE_ORIGIN = 'https://www.kaizenq.in';
const DEFAULT_OG_IMAGE =
  'https://res.cloudinary.com/kggovcsf/image/upload/f_auto,q_auto/v1787058675/Kaizen_Q_Symbol_Logo1.png';

/** @type {Array<{ path: string; title: string; description: string }>} */
const PUBLIC_QUANTUM_ROUTES = [
  {
    path: '/quantum-lab',
    title: 'Quantum Computing Lab Online | KaizenQ Quantum & Electronics Lab India',
    description:
      'Interactive Quantum Technology and Electronics Engineering labs inside KaizenQ LMS — 3D Bloch spheres, circuit studio, MNA simulator, digital logic, and analysis.',
  },
  {
    path: '/quantum-lab/3d',
    title: 'KaizenQ 3D Quantum Stage | Full-Viewport Bloch & Circuit View',
    description:
      'Dedicated full-screen 3D WebGL Quantum stage for interactive Bloch spheres, phase-colored probability towers, and circuit replay.',
  },
  {
    path: '/quantum-lab/quantum',
    title: 'Quantum Technology Hub | KaizenQ Quantum Lab',
    description:
      'Explore qubits, unitary quantum gates, 3D Bloch spheres, 1–5 qubit circuits, quantum algorithms, and Born rule measurements.',
  },
  {
    path: '/quantum-lab/quantum/fundamentals',
    title: 'Quantum Computing Fundamentals for Beginners | KaizenQ India',
    description:
      'Learn superposition, relative phase, quantum interference, entanglement, and Born rule measurement with interactive simulations.',
  },
  {
    path: '/quantum-lab/quantum/qubits',
    title: 'Bloch Sphere Simulator Online | Qubits Visualizer | KaizenQ',
    description:
      'Interactive Bloch sphere state explorer with continuous theta and phi sliders, canonical states, and live Born probabilities.',
  },
  {
    path: '/quantum-lab/quantum/gates',
    title: 'Quantum Gates Explained | Gate Explorer | KaizenQ Quantum Lab',
    description:
      'Inspect exact 2x2 unitary matrices, rotation axes, and live input-to-output transformations for H, X, Y, Z, S, and T gates.',
  },
  {
    path: '/quantum-lab/quantum/circuit-studio',
    title: 'Quantum Circuit Simulator Online Free for Students | KaizenQ',
    description:
      'Build and simulate 1–5 qubit quantum circuits with drag-and-drop gates, 3D Bloch spheres, timeline scrubbing, OpenQASM 2.0 export, and noise mode.',
  },
  {
    path: '/quantum-lab/quantum/algorithms',
    title: 'Quantum Algorithms Explained | Grover & BB84 Simulator | KaizenQ',
    description:
      'Step through Deutsch–Jozsa, Grover Search, Quantum Teleportation, and an interactive BB84 Quantum Key Distribution simulator.',
  },
  {
    path: '/quantum-lab/quantum/measurement',
    title: 'Measurement & Probability Lab | KaizenQ Quantum Lab',
    description:
      'Sample 100 to 10,000 non-destructive quantum shots and compare empirical histograms against theoretical Born probabilities with TVD error.',
  },
  {
    path: '/quantum-lab/electronics',
    title: 'Electronics Lab Simulator Online | Virtual Lab for Students | KaizenQ',
    description:
      'Design and simulate analog and digital circuits inside KaizenQ — component library, 2D schematic editor, MNA solver, oscilloscope, digital logic, and PCB Studio.',
  },
  {
    path: '/quantum-lab/electronics/components',
    title: 'Electronic Component Library | KaizenQ Electronics Lab',
    description:
      'Browse categorized passive, active, source, digital logic, instrument, and microcontroller schematic components with pin geometry.',
  },
  {
    path: '/quantum-lab/electronics/circuit-designer',
    title: '2D Schematic Circuit Designer | KaizenQ Electronics Lab',
    description:
      'Snap-to-grid 2D schematic editor with drag-and-drop placement, pin-to-pin wiring, rotation, property inspector, and live netlist validation.',
  },
  {
    path: '/quantum-lab/electronics/simulator',
    title: 'DC Circuit Simulator (MNA) | KaizenQ Electronics Lab',
    description:
      'Modified Nodal Analysis DC operating point simulator calculating node voltages, branch currents, and power dissipation from your schematic.',
  },
  {
    path: '/quantum-lab/electronics/digital-logic',
    title: 'Digital Logic Designer | KaizenQ Electronics Lab',
    description:
      'Interactive logic gates, Half and Full Adders, Boolean expressions, and live highlighted truth tables.',
  },
  {
    path: '/quantum-lab/electronics/analysis',
    title: 'Oscilloscope & Bode Analysis | KaizenQ Electronics Lab',
    description:
      'Numerical Backward-Euler RC transient oscilloscope and exact complex-impedance AC Bode magnitude analysis with CSV export.',
  },
  {
    path: '/quantum-lab/electronics/pcb-studio',
    title: 'PCB Design Studio | KaizenQ Electronics Lab',
    description:
      'Educational 2D/3D PCB footprint layout preview with board dimensions, copper trace visualization, and Design Rule Checks (DRC).',
  },
  {
    path: '/quantum-lab/learning-paths',
    title: 'Quantum & Electronics Learning Paths | KaizenQ Lab',
    description:
      'Follow structured learning paths through Quantum Computing foundations and Electronics Engineering simulation.',
  },
  {
    path: '/quantum-lab/challenges',
    title: 'Quantum & Electronics Lab Challenges | KaizenQ',
    description:
      'Solve target-state quantum circuit challenges and build verified engineering skills inside the KaizenQ Lab.',
  },
  {
    path: '/course/quantum-computing',
    title: 'Quantum Computing Course in India for Beginners | KaizenQ',
    description:
      'Learn quantum computing online in India — qubits, gates, algorithms and Qiskit concepts with KaizenQ Quantum Lab practice. Quantum computing course for B.Tech students and beginners.',
  },
];

const PUBLIC_ROUTES = [
  { path: '/', title: 'KaizenQ LMS — Online Courses in India | AI, Coding & Career Skills',
    description: 'KaizenQ is an online learning platform (LMS) in India with 83+ courses in AI, Generative AI, coding, data, cloud and engineering, AI tutor support, labs, internships and certificates.',
    heading: 'KaizenQ — Online Courses in India for AI, Coding and Career Skills',
    body: 'Learn Generative AI, Artificial Intelligence, Python, Java, React, Data Science, Cloud, Cyber Security and Quantum Computing online with KaizenQ LMS by Shaivika Groups. Courses include structured lessons, quizzes, hands-on labs, an AI tutor that answers from course material, and verifiable certificates. Students across India — including Andhra Pradesh, Hyderabad, Bangalore and Kadapa — can learn from anywhere, at their own pace.' },
  { path: '/ai-interviewer', title: 'AI Mock Interview Based on Your Resume | KaizenQ AI Interviewer',
    description: 'Practise a resume-based AI mock interview with voice questions from your skills, projects, achievements, experience, graduation and strengths. Clear scoring and course recommendations by KaizenQ.',
    keywords: 'AI mock interview, resume based interview questions, AI interviewer, mock interview online India, voice interview practice, AI interview practice for students, KaizenQ AI Interviewer',
    heading: 'AI Mock Interview Based on Your Resume — KaizenQ AI Interviewer',
    body: 'KaizenQ AI Interviewer is a resume-based AI mock interview tool for students and job seekers in India. Upload your resume and practise a realistic voice interview with questions from your skills, projects, achievements, experience, graduation and strengths. Machine learning scores every answer, reinforcement learning adapts question difficulty, and weak answers link to the exact KaizenQ course to learn next. Your resume, camera and voice stay in your browser — nothing is recorded or uploaded.' },
  { path: '/courses', title: 'Online Courses in India — AI, Coding, Data & Engineering | KaizenQ',
    description: 'Browse 83+ online courses in India on KaizenQ: Generative AI, AI & ML, Python, Java, React, Data Science, AWS, DevOps, Cyber Security, Quantum Computing and more.',
    heading: 'Online Courses in India — AI, Coding, Data and Engineering',
    body: 'Explore KaizenQ online courses for B.Tech students, freshers and working professionals in India and worldwide. Every course has structured modules, simple-English lessons with definitions and examples, quizzes, projects and certificate support.' },
  { path: '/lms', title: 'KaizenQ LMS — Learning Management System for Students in India',
    description: 'KaizenQ LMS: structured online courses, AI tutor, quizzes, labs, progress tracking and verifiable certificates for students and colleges in India.',
    heading: 'KaizenQ LMS — Learning Management System',
    body: 'KaizenQ LMS helps students learn with structured courses, an AI tutor powered by course material, interactive labs, quizzes, progress tracking and verifiable certificates.' },
  { path: '/internships', title: 'Virtual Internships in India for Students | KaizenQ',
    description: 'Virtual and hybrid internship opportunities for students in India through KaizenQ and Shaivika Groups in AI, web development, data and technology roles.',
    heading: 'Virtual Internships in India for Students',
    body: 'Explore virtual internship opportunities with KaizenQ and Shaivika Groups for students interested in AI, software development, data and technology careers.' },
  { path: '/pricing', title: 'Course Pricing | KaizenQ Online Courses India',
    description: 'See KaizenQ online course pricing in India. Affordable courses with structured lessons, AI tutor support, labs and certificates.',
    heading: 'KaizenQ Course Pricing', body: 'Affordable online courses for students in India with structured lessons, AI tutor support, interactive labs and certificates.' },
  { path: '/about', title: 'About KaizenQ — Online Learning Platform by Shaivika Groups',
    description: 'KaizenQ is the online learning platform of Shaivika Groups, building practical technology education, AI tutoring and virtual labs for students in India.',
    heading: 'About KaizenQ', body: 'KaizenQ is the learning platform of Shaivika Groups. We build practical technology education: structured online courses, an AI tutor, quantum and electronics labs, internships and certificates for students in India and worldwide.' },
  { path: '/contact', title: 'Contact KaizenQ — Online Courses & LMS Support India',
    description: 'Contact KaizenQ for online courses, LMS, internships and college collaboration enquiries in India.',
    heading: 'Contact KaizenQ', body: 'Contact the KaizenQ team for course, LMS, internship and college collaboration enquiries.' },
  { path: '/careers', title: 'Careers at KaizenQ & Shaivika Groups',
    description: 'Career and internship opportunities at KaizenQ and Shaivika Groups in AI, software, content and education technology.',
    heading: 'Careers at KaizenQ', body: 'Explore career and internship opportunities with KaizenQ and Shaivika Groups.' },
  { path: '/verify-certificate', title: 'Verify Certificate | KaizenQ LMS',
    description: 'Verify a KaizenQ course certificate online using its certificate ID.',
    heading: 'Verify Your KaizenQ Certificate', body: 'Enter a KaizenQ certificate ID to verify a course completion certificate issued by KaizenQ LMS.' },
  { path: '/privacy', title: 'Privacy Policy | KaizenQ', description: 'KaizenQ privacy policy for learners using the KaizenQ LMS and online courses.', heading: 'Privacy Policy', body: 'KaizenQ privacy policy.' },
  { path: '/terms', title: 'Terms of Use | KaizenQ', description: 'KaizenQ terms of use for the LMS and online courses.', heading: 'Terms of Use', body: 'KaizenQ terms of use.' },
  { path: '/refunds', title: 'Refund Policy | KaizenQ', description: 'KaizenQ refund policy for online courses.', heading: 'Refund Policy', body: 'KaizenQ refund policy.' },
];

const COURSE_TITLE_OVERRIDES = {
  'generative-ai-agentic-ai': 'Generative AI Course Online in India | KaizenQ',
  'artificial-intelligence': 'Artificial Intelligence Course Online in India | KaizenQ',
  'machine-learning': 'Machine Learning Course Online in India | KaizenQ',
  'data-science': 'Data Science Course Online in India | KaizenQ',
  'python-through-oops': 'Python Course Online in India for Beginners | KaizenQ',
  'java-through-oops': 'Java Course Online in India for Beginners | KaizenQ',
  'react-js-complete-course': 'React JS Course Online in India | KaizenQ',
  'aws': 'AWS Cloud Course Online in India | KaizenQ',
  'data-structures-and-algorithms': 'Data Structures and Algorithms Course | KaizenQ India',
  'cyber-security': 'Cyber Security Course Online in India | KaizenQ',
  'devops-engineering': 'DevOps Course Online in India | KaizenQ',
  'web-development': 'Web Development Course Online in India | KaizenQ',
  'digital-marketing': 'Digital Marketing Course Online in India | KaizenQ',
  'ui-ux-design': 'UI UX Design Course Online in India | KaizenQ',
  'quantum-computing': 'Quantum Computing Course in India for Beginners | KaizenQ',
};

function escapeAttr(value) {
  return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function escapeHtml(value) { return escapeAttr(value); }
function truncate(text, max) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : t.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
}
function replaceMetaByName(html, name, content) {
  const tag = `<meta name="${name}" content="${escapeAttr(content)}" />`;
  const re = new RegExp(`<meta\\s+name="${name}"\\s+content="[^"]*"\\s*\\/?>`, 'i');
  return re.test(html) ? html.replace(re, tag) : html.replace('</head>', `  ${tag}\n</head>`);
}
function replaceMetaByProp(html, prop, content) {
  const tag = `<meta property="${prop}" content="${escapeAttr(content)}" />`;
  const re = new RegExp(`<meta\\s+property="${prop}"\\s+content="[^"]*"\\s*\\/?>`, 'i');
  return re.test(html) ? html.replace(re, tag) : html.replace('</head>', `  ${tag}\n</head>`);
}

function courseRoutes(coursesDir) {
  if (!coursesDir || !fs.existsSync(coursesDir)) return [];
  const routes = [];
  for (const file of fs.readdirSync(coursesDir).sort()) {
    if (!file.endsWith('.json') || file === 'index.json' || file === 'internships.json') continue;
    let c;
    try { c = JSON.parse(fs.readFileSync(path.join(coursesDir, file), 'utf8')); } catch { continue; }
    const slug = c.slug || file.replace(/\.json$/, '');
    const cleanTitle = String(c.title || slug).split('—')[0].trim();
    const title = COURSE_TITLE_OVERRIDES[slug] ||
      truncate(`${cleanTitle} Online Course in India | KaizenQ`, 70);
    const description = truncate(
      c.shortDescription || c.description || `Learn ${cleanTitle} online in India with KaizenQ structured lessons, quizzes, projects and certificate support.`, 158);
    routes.push({
      path: `/course/${slug}`, title, description,
      heading: `${c.title || cleanTitle} — Online Course in India`,
      body: truncate(c.description || c.shortDescription || '', 600),
      course: c,
    });
  }
  return routes;
}

function jsonLdFor(route) {
  const canonical = `${SITE_ORIGIN}${route.path === '/' ? '/' : route.path}`;
  const graph = [];
  if (route.path === '/') {
    graph.push({ '@type': 'WebSite', '@id': `${SITE_ORIGIN}/#website`, url: `${SITE_ORIGIN}/`, name: 'KaizenQ',
      alternateName: ['Kaizen Q', 'KaizenQ LMS'], publisher: { '@id': `${SITE_ORIGIN}/#organization` }, inLanguage: 'en-IN' });
    graph.push({ '@type': 'FAQPage', mainEntity: [
      { '@type': 'Question', name: 'What is KaizenQ?', acceptedAnswer: { '@type': 'Answer', text: 'KaizenQ is an online learning platform (LMS) by Shaivika Groups with structured courses in AI, coding, data, cloud and engineering, an AI tutor, interactive labs and verifiable certificates.' } },
      { '@type': 'Question', name: 'Can students in India learn on KaizenQ online?', acceptedAnswer: { '@type': 'Answer', text: 'Yes. KaizenQ courses are online and self-paced, so students across India, including Andhra Pradesh, Hyderabad, Bangalore and Kadapa, can learn from anywhere.' } },
      { '@type': 'Question', name: 'Does KaizenQ give certificates?', acceptedAnswer: { '@type': 'Answer', text: 'KaizenQ issues course completion certificates that can be verified online on the KaizenQ verify-certificate page.' } },
    ]});
  }
  if (route.path === '/ai-interviewer') {
    graph.push({ '@type': 'SoftwareApplication', name: 'KaizenQ AI Interviewer',
      applicationCategory: 'EducationalApplication', operatingSystem: 'Web browser',
      url: canonical, inLanguage: 'en-IN',
      description: route.description,
      publisher: { '@id': `${SITE_ORIGIN}/#organization` },
      featureList: ['Resume-based interview questions', 'Voice mock interview with camera and captions',
        'Achievement, experience, graduation and strengths questions',
        'ML answer scoring with clear rubric', 'Reinforcement-learning adaptive difficulty',
        'Course recommendations for weak answers', 'Resume and video stay in the browser'] });
    graph.push({ '@type': 'FAQPage', mainEntity: [
      { '@type': 'Question', name: 'What is the KaizenQ AI Interviewer?', acceptedAnswer: { '@type': 'Answer', text: 'KaizenQ AI Interviewer is a resume-based AI mock interview tool. It reads your resume in your browser and asks voice questions from your skills, projects, achievements, experience, graduation and strengths, then scores every answer and recommends courses for weak topics.' } },
      { '@type': 'Question', name: 'Is the AI mock interview based on my resume?', acceptedAnswer: { '@type': 'Answer', text: 'Yes. Questions come from your resume skills and projects, plus one achievement question, one experience question, one graduation question and one strengths question when your resume shows them.' } },
      { '@type': 'Question', name: 'Do I need a camera for the AI interview?', acceptedAnswer: { '@type': 'Answer', text: 'Camera and microphone make it feel like a real meeting, but a mic-only mode works on laptops without a camera. You can also answer by typing.' } },
      { '@type': 'Question', name: 'Is my resume uploaded to a server?', acceptedAnswer: { '@type': 'Answer', text: 'No. Resume parsing, camera, voice and scoring run locally in your browser. Your resume and video are not recorded or uploaded.' } },
      { '@type': 'Question', name: 'Who can use the KaizenQ AI Interviewer?', acceptedAnswer: { '@type': 'Answer', text: 'Students and job seekers preparing for AI Engineer, software, data and other technology interviews can practise after signing in to KaizenQ.' } },
    ]});
    graph.push({ '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
      { '@type': 'ListItem', position: 2, name: 'AI Interviewer', item: canonical },
    ]});
  }
  if (route.course) {
    const c = route.course;
    const course = { '@type': 'Course', name: c.title, description: truncate(c.description || c.shortDescription || '', 300),
      url: canonical, inLanguage: c.language || 'English',
      provider: { '@type': 'Organization', name: 'KaizenQ', url: `${SITE_ORIGIN}/` } };
    if (c.thumbnail) course.image = c.thumbnail;
    if (typeof c.price === 'number' && c.price > 0) {
      course.offers = { '@type': 'Offer', price: c.price, priceCurrency: 'INR', availability: 'https://schema.org/InStock', url: canonical };
    }
    graph.push(course);
    graph.push({ '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
      { '@type': 'ListItem', position: 2, name: 'Courses', item: `${SITE_ORIGIN}/courses` },
      { '@type': 'ListItem', position: 3, name: c.title, item: canonical },
    ]});
  }
  return graph.length ? { '@context': 'https://schema.org', '@graph': graph } : null;
}

function seoBody(route, allCourses) {
  const links = [];
  if (route.path === '/' || route.path === '/courses') {
    const top = ['generative-ai-agentic-ai','artificial-intelligence','machine-learning','data-science','python-through-oops','java-through-oops','react-js-complete-course','aws','quantum-computing','cyber-security'];
    const bySlug = new Map(allCourses.map((r) => [r.path.replace('/course/', ''), r]));
    const list = route.path === '/courses' ? allCourses : top.map((s) => bySlug.get(s)).filter(Boolean);
    links.push('<nav aria-label="KaizenQ courses"><ul>' +
      list.map((r) => `<li><a href="${r.path}">${escapeHtml(r.course.title)}</a></li>`).join('') + '</ul></nav>');
  }
  const skills = route.course && Array.isArray(route.course.skills) && route.course.skills.length
    ? `<h2>What you will learn</h2><ul>${route.course.skills.slice(0, 8).map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ul>` : '';
  return `<main><h1>${escapeHtml(route.heading || route.title)}</h1><p>${escapeHtml(route.body || route.description)}</p>${skills}` +
    `<p><a href="/courses">Browse all KaizenQ online courses</a> · <a href="/ai-interviewer">AI Mock Interview</a> · <a href="/quantum-lab">Quantum Computing Lab</a> · <a href="/internships">Virtual internships</a> · <a href="/about">About KaizenQ</a></p>${links.join('')}</main>`;
}

function injectRouteSeo(templateHtml, route, allCourses = []) {
  const canonical = `${SITE_ORIGIN}${route.path === '/' ? '/' : route.path}`;
  let out = templateHtml;
  out = out.replace(/<title>[^<]*<\/title>/i, `<title>${escapeAttr(route.title)}</title>`);
  out = replaceMetaByName(out, 'description', route.description);
  out = replaceMetaByName(out, 'robots', 'index, follow');
  if (route.keywords) out = replaceMetaByName(out, 'keywords', route.keywords);
  const canonicalTag = `<link rel="canonical" href="${escapeAttr(canonical)}" />`;
  const canonicalRe = /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i;
  out = canonicalRe.test(out) ? out.replace(canonicalRe, canonicalTag) : out.replace('</head>', `  ${canonicalTag}\n</head>`);
  out = replaceMetaByProp(out, 'og:type', route.course ? 'article' : 'website');
  out = replaceMetaByProp(out, 'og:url', canonical);
  out = replaceMetaByProp(out, 'og:title', route.title);
  out = replaceMetaByProp(out, 'og:description', route.description);
  out = replaceMetaByProp(out, 'og:image', (route.course && route.course.thumbnail) || DEFAULT_OG_IMAGE);
  out = replaceMetaByProp(out, 'og:site_name', 'KaizenQ');
  out = replaceMetaByName(out, 'twitter:card', 'summary_large_image');
  out = replaceMetaByName(out, 'twitter:url', canonical);
  out = replaceMetaByName(out, 'twitter:title', route.title);
  out = replaceMetaByName(out, 'twitter:description', route.description);
  out = replaceMetaByName(out, 'twitter:image', (route.course && route.course.thumbnail) || DEFAULT_OG_IMAGE);
  const ld = jsonLdFor(route);
  if (ld) out = out.replace('</head>', `  <script type="application/ld+json">${JSON.stringify(ld)}</script>\n</head>`);
  // Indexable prerendered content inside #root; React replaces it on load.
  out = out.replace(/<div id="root"><\/div>/, `<div id="root">${seoBody(route, allCourses)}</div>`);
  return out;
}

function buildSitemap(routes) {
  const today = new Date().toISOString().slice(0, 10);
  const urls = routes.map((r) => {
    const priority = r.path === '/' ? '1.0' : (r.path === '/courses' || r.path === '/ai-interviewer') ? '0.9' : r.course ? '0.8' : '0.7';
    return `  <url><loc>${SITE_ORIGIN}${r.path === '/' ? '/' : r.path}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>${priority}</priority></url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

function prerenderQuantumSeo(distDir, coursesDir) {
  const indexHtmlPath = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexHtmlPath)) throw new Error(`index.html not found in ${distDir}. Run vite build first.`);
  const templateHtml = fs.readFileSync(indexHtmlPath, 'utf8');
  const dir = coursesDir || path.resolve(__dirname, '..', 'frontend', 'public', 'courses-json');
  const courses = courseRoutes(dir);
  const quantum = PUBLIC_QUANTUM_ROUTES.map((r) => ({ ...r, heading: r.title.split('|')[0].trim(), body: r.description }));
  // Quantum course route is also a course route; course version wins (richer schema).
  const coursePaths = new Set(courses.map((r) => r.path));
  const routes = [...PUBLIC_ROUTES, ...quantum.filter((r) => !coursePaths.has(r.path)), ...courses];
  for (const route of routes) {
    const html = injectRouteSeo(templateHtml, route, courses);
    if (route.path === '/') { fs.writeFileSync(indexHtmlPath, html, 'utf8'); continue; }
    const outDir = path.join(distDir, route.path.replace(/^\/+/, ''));
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
  }
  fs.writeFileSync(path.join(distDir, 'sitemap.xml'), buildSitemap(routes), 'utf8');
  console.log(`[SEO-PRERENDER] Generated ${routes.length} static HTML files (${courses.length} courses) + sitemap.xml under ${distDir}`);
  return routes;
}

if (require.main === module) {
  const rootDir = path.resolve(__dirname, '..');
  prerenderQuantumSeo(path.join(rootDir, 'frontend', 'dist'));
}

module.exports = { PUBLIC_QUANTUM_ROUTES, PUBLIC_ROUTES, courseRoutes, buildSitemap, injectRouteSeo, prerenderQuantumSeo };
