import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const seo = require('../../scripts/prerender-quantum-seo.js');

const TEMPLATE = `<!doctype html><html><head><title>Old</title>
<meta name="description" content="old" />
<link rel="canonical" href="https://www.kaizenq.in/" />
<meta property="og:title" content="old" />
</head><body><div id="root"></div></body></html>`;

function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kq-seo-'));
  const dist = path.join(dir, 'dist');
  const courses = path.join(dir, 'courses-json');
  fs.mkdirSync(dist, { recursive: true });
  fs.mkdirSync(courses, { recursive: true });
  fs.writeFileSync(path.join(dist, 'index.html'), TEMPLATE);
  fs.writeFileSync(path.join(courses, 'generative-ai-agentic-ai.json'), JSON.stringify({
    slug: 'generative-ai-agentic-ai',
    title: 'Generative AI — From Fundamentals to Real-World Applications',
    shortDescription: 'Master Generative AI: LLMs, prompting, RAG and agents.',
    description: 'A complete practical Generative AI course.',
    price: 699, language: 'English', skills: ['RAG', 'AI Agents'],
  }));
  fs.writeFileSync(path.join(courses, 'index.json'), '{}');
  return { dist, courses };
}

test('prerenders home, courses and course pages with unique SEO', () => {
  const { dist, courses } = fixture();
  const routes = seo.prerenderQuantumSeo(dist, courses);
  const home = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  assert.match(home, /Online Courses in India/);
  assert.match(home, /FAQPage/);
  assert.match(home, /<h1>/);
  const course = fs.readFileSync(
    path.join(dist, 'course/generative-ai-agentic-ai/index.html'), 'utf8');
  assert.match(course, /<title>Generative AI Course Online in India \| KaizenQ<\/title>/);
  assert.match(course, /rel="canonical" href="https:\/\/www\.kaizenq\.in\/course\/generative-ai-agentic-ai"/);
  assert.match(course, /"@type":"Course"/);
  assert.match(course, /What you will learn/);
  const sitemap = fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8');
  assert.match(sitemap, /course\/generative-ai-agentic-ai/);
  assert.match(sitemap, /quantum-lab/);
  assert.ok(routes.length > 25);
});

test('quantum routes still prerender', () => {
  const { dist, courses } = fixture();
  seo.prerenderQuantumSeo(dist, courses);
  const lab = fs.readFileSync(path.join(dist, 'quantum-lab/index.html'), 'utf8');
  assert.match(lab, /Quantum Computing Lab Online/);
});

test('AI Interviewer public SEO page prerenders with schema and sitemap entry', () => {
  const { dist, courses } = fixture();
  seo.prerenderQuantumSeo(dist, courses);
  const page = fs.readFileSync(path.join(dist, 'ai-interviewer/index.html'), 'utf8');
  assert.match(page, /<title>AI Mock Interview Based on Your Resume \| KaizenQ AI Interviewer<\/title>/);
  assert.match(page, /rel="canonical" href="https:\/\/www\.kaizenq\.in\/ai-interviewer"/);
  assert.match(page, /name="robots" content="index, follow"/);
  assert.match(page, /property="og:title" content="AI Mock Interview/);
  assert.match(page, /name="twitter:card" content="summary_large_image"/);
  assert.match(page, /AI mock interview, resume based interview questions/);
  assert.match(page, /"@type":"SoftwareApplication"/);
  assert.match(page, /"@type":"FAQPage"/);
  assert.match(page, /achievements, experience, graduation and strengths/);
  const home = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  assert.match(home, /href="\/ai-interviewer"/);
  const sitemap = fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8');
  assert.match(sitemap, /https:\/\/www\.kaizenq\.in\/ai-interviewer<\/loc>/);
});
