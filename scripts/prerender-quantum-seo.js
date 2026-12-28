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

function escapeAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function replaceMetaByName(html, name, content) {
  const escaped = escapeAttr(content);
  const re = new RegExp(`<meta\\s+name="${name}"\\s+content="[^"]*"\\s*\\/?>`, 'i');
  const tag = `<meta name="${name}" content="${escaped}" />`;
  return re.test(html) ? html.replace(re, tag) : html.replace('</head>', `  ${tag}\n</head>`);
}

function replaceMetaByProp(html, prop, content) {
  const escaped = escapeAttr(content);
  const re = new RegExp(`<meta\\s+property="${prop}"\\s+content="[^"]*"\\s*\\/?>`, 'i');
  const tag = `<meta property="${prop}" content="${escaped}" />`;
  return re.test(html) ? html.replace(re, tag) : html.replace('</head>', `  ${tag}\n</head>`);
}

function injectRouteSeo(templateHtml, route) {
  const canonical = `${SITE_ORIGIN}${route.path}`;
  let out = templateHtml;

  out = out.replace(/<title>[^<]*<\/title>/i, `<title>${escapeAttr(route.title)}</title>`);
  out = replaceMetaByName(out, 'description', route.description);

  const canonicalRe = /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i;
  const canonicalTag = `<link rel="canonical" href="${escapeAttr(canonical)}" />`;
  out = canonicalRe.test(out)
    ? out.replace(canonicalRe, canonicalTag)
    : out.replace('</head>', `  ${canonicalTag}\n</head>`);

  out = replaceMetaByProp(out, 'og:type', 'website');
  out = replaceMetaByProp(out, 'og:url', canonical);
  out = replaceMetaByProp(out, 'og:title', route.title);
  out = replaceMetaByProp(out, 'og:description', route.description);
  out = replaceMetaByProp(out, 'og:image', DEFAULT_OG_IMAGE);
  out = replaceMetaByProp(out, 'og:site_name', 'KaizenQ');

  out = replaceMetaByName(out, 'twitter:card', 'summary_large_image');
  out = replaceMetaByName(out, 'twitter:url', canonical);
  out = replaceMetaByName(out, 'twitter:title', route.title);
  out = replaceMetaByName(out, 'twitter:description', route.description);
  out = replaceMetaByName(out, 'twitter:image', DEFAULT_OG_IMAGE);

  return out;
}

function prerenderQuantumSeo(distDir) {
  const indexHtmlPath = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexHtmlPath)) {
    throw new Error(`index.html not found in ${distDir}. Run vite build first.`);
  }
  const templateHtml = fs.readFileSync(indexHtmlPath, 'utf8');

  for (const route of PUBLIC_QUANTUM_ROUTES) {
    const rel = route.path.replace(/^\/+/, '');
    const outDir = path.join(distDir, rel);
    fs.mkdirSync(outDir, { recursive: true });
    const html = injectRouteSeo(templateHtml, route);
    fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
  }
  console.log(
    `[SEO-PRERENDER] Generated ${PUBLIC_QUANTUM_ROUTES.length} static HTML files under ${distDir}/quantum-lab*`
  );
}

if (require.main === module) {
  const rootDir = path.resolve(__dirname, '..');
  const distDir = path.join(rootDir, 'frontend', 'dist');
  prerenderQuantumSeo(distDir);
}

module.exports = { PUBLIC_QUANTUM_ROUTES, injectRouteSeo, prerenderQuantumSeo };
