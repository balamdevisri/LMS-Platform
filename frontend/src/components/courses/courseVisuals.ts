import {
  Atom, BarChart3, Blocks, BookOpen, Bot, Boxes, Brain, BriefcaseBusiness, Bug, Building2, Car,
  CircuitBoard, Cloud, CodeXml, Coffee, Container, Cpu, Database, Dna, FileCode2, FlaskConical,
  GitBranch, Glasses, Globe, HeartPulse, Infinity as InfinityIcon, Landmark, Layers, Megaphone,
  Microscope, Network, Palette, PenTool, Plane, Radio, Scale, Server, ShieldCheck, Smartphone,
  Sparkles, Table2, Terminal, TrendingUp, Truck, Users, Wrench,
  type LucideIcon,
} from 'lucide-react';
import { getOptimizedImageUrl } from '../../utils/imageOptimizer.ts';

export interface CourseLike {
  slug?: string;
  title?: string;
  category?: string;
  thumbnail?: string;
  thumbnailUrl?: string;
  coverImage?: string;
  coverImageUrl?: string;
  banner?: string;
}

/** One colour per subject area, so colour tells learners what a course is about. */
const SUBJECT_GRADIENTS: [RegExp, string][] = [
  [/\bai\b|artificial|machine learning|emerging/, 'from-violet-600 to-fuchsia-700'],
  [/devops|cloud|systems/, 'from-sky-600 to-blue-800'],
  [/front|full stack|web/, 'from-indigo-500 to-violet-700'],
  [/data|programming|backend|computer science|development tools/, 'from-blue-600 to-indigo-800'],
  [/security|network/, 'from-slate-600 to-slate-900'],
  [/design|creative/, 'from-pink-600 to-rose-800'],
  [/business|management|finance/, 'from-amber-600 to-orange-800'],
  [/life|health/, 'from-emerald-600 to-teal-800'],
  [/engineering|core tech/, 'from-cyan-700 to-slate-800'],
  [/software|tools|platforms/, 'from-teal-600 to-cyan-800'],
];

/** First match wins, so specific names sit above general ones. */
const TITLE_ICONS: [RegExp, LucideIcon][] = [
  [/generative|agentic/, Sparkles],
  [/ar\/vr|metaverse/, Glasses],
  [/quantum|nano/, Atom],
  [/blockchain|web3/, Blocks],
  [/\bgit\b|github/, GitBranch],
  [/linux/, Terminal],
  [/docker/, Container],
  [/kubernetes/, Boxes],
  [/devops/, InfinityIcon],
  [/aws|azure|cloud/, Cloud],
  [/cyber/, ShieldCheck],
  [/ccna|network/, Network],
  [/internet of things|\biot\b/, Radio],
  [/selenium|testing/, Bug],
  [/power bi|analytics|data science/, BarChart3],
  [/dbms|database|\bsql\b/, Database],
  [/excel/, Table2],
  [/robot/, Bot],
  [/machine learning|artificial|\bai\b|ai\/ml/, Brain],
  [/android/, Smartphone],
  [/react|javascript|typescript|next\.js/, CodeXml],
  [/node/, Server],
  [/python|\bc programming/, FileCode2],
  [/java\b/, Coffee],
  [/algorithm|full stack/, Layers],
  [/web/, Globe],
  [/drone/, Plane],
  [/\bcar\b|vehicle|ic engine/, Car],
  [/construction|autocad/, Building2],
  [/embedded/, Cpu],
  [/vlsi/, CircuitBoard],
  [/ui\/ux/, PenTool],
  [/graphic/, Palette],
  [/marketing/, Megaphone],
  [/supply chain/, Truck],
  [/stock/, TrendingUp],
  [/bank|finance|fico/, Landmark],
  [/human resource|successfactors|salesforce/, Users],
  [/law/, Scale],
  [/genetic|bioinformatics|molecular/, Dna],
  [/microbiology/, Microscope],
  [/food|sensory|petroleum|aspen/, FlaskConical],
  [/health|medical|clinical|pharma/, HeartPulse],
  [/catia|matlab|servicenow/, Wrench],
  [/product|business|entrepreneur|career/, BriefcaseBusiness],
];

export function getCourseVisual(course: CourseLike): { gradient: string; Icon: LucideIcon } {
  const title = (course.title || '').toLowerCase();
  const category = (course.category || '').toLowerCase();
  return {
    gradient:
      SUBJECT_GRADIENTS.find(([re]) => re.test(category))?.[1] ?? 'from-indigo-600 to-slate-800',
    Icon: TITLE_ICONS.find(([re]) => re.test(title))?.[1] ?? BookOpen,
  };
}

/** Pictures chosen by hand where the catalogue photo is wrong or shared by several courses. */
const LOCAL_COVERS: Record<string, string> = {
  'python-through-oops': '/assets/images/python_course_thumbnail.webp',
  'java-through-oops': '/assets/images/java_course_thumbnail.webp',
  'linux-systems-administration-mastery': '/assets/images/linux_course_thumbnail.webp',
  'database-management-system': '/assets/images/dbms_course_thumbnail.webp',
  'c-programming': '/assets/images/c_course_thumbnail.webp',
};
const PHOTO_COVERS: Record<string, string> = {
  'kubernetes-complete-course-beginner-to-advanced': '1494412574643-ff11b0a5c1c3',
  'data-structures-and-algorithms': '1516259762381-22954d7d3ad2',
  'python-full-stack-development': '1498050108023-c5249f4df085',
  'java-full-stack-development': '1587620962725-abab7fe55159',
  'selenium-testing-java': '1629904853893-c2c8981a1dc5',
  'ai-ml-engineering': '1535378917042-10a22c95931a',
  'ai-domain-fundamentals': '1620641788421-7a1c342ea42e',
  'internet-of-things-iot': '1558002038-1055907df827',
  'embedded-systems': '1558346490-a72e53ae2d4f',
  autocad: '1581092580497-e0d23cbdf1dc',
  catia: '1581092160562-40aa08e78837',
  'construction-planning-structural-analysis-revit': '1541888946425-d81bb19240f5',
  'industrial-robotics-automation': '1581091226825-a6a2a5aee158',
  'ic-engine': '1537462715879-360eeb61a0ad',
  'petroleum-engineering': '1513828583688-c52646db42da',
  'aspen-plus-process-simulation': '1513828583688-c52646db42da',
  'genetic-engineering': '1628595351029-c2bf17511435',
  microbiology: '1532187863486-abf9dbad1b69',
  'nano-technology': '1576319155264-99536e0be1ee',
  'psychology-fundamentals': '1559757148-5c350d0d3c56',
  'acca-f4-corporate-business-law': '1589829545856-d10d557cf95f',
  'business-analytics': '1518186285589-2f7649de83e0',
  'microsoft-excel-advanced': '1504868584819-f8e8b4b6d7e3',
  'salesforce-administration-crm': '1556742049-0cfed4f6a45d',
  'sap-fico-finance-controlling': '1526304640581-d334cdbbf45e',
  'advanced-product-management-masterclass': '1553877522-43269d4ea984',
};

const stockPhoto = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=640&h=360&fm=webp&q=75`;

/** An uploaded cover comes first, then the picture chosen for the course, then its catalogue photo. */
export function getCourseCover(course: CourseLike): string | null {
  const urls = [
    course.thumbnail, course.thumbnailUrl, course.coverImage, course.coverImageUrl, course.banner,
  ].filter((url): url is string => typeof url === 'string' && url !== '' && !url.includes('placeholder'));
  const isStock = (url: string) => url.includes('images.unsplash.com');

  const uploaded = urls.find((url) => /^https?:\/\//.test(url) && !isStock(url));
  if (uploaded) return getOptimizedImageUrl(uploaded, { width: 800 });

  const slug = String(course.slug || '').toLowerCase();
  if (LOCAL_COVERS[slug]) return LOCAL_COVERS[slug];
  if (PHOTO_COVERS[slug]) return stockPhoto(PHOTO_COVERS[slug]);

  const catalogue = urls.find(isStock)?.match(/photo-([\w-]+)/)?.[1];
  return catalogue ? stockPhoto(catalogue) : urls[0] ?? null;
}
